import "server-only";
import { connectDB } from "./db";
import { Expense } from "@/models/Expense";
import { Payment } from "@/models/Payment";
import { Purchase } from "@/models/Purchase";
import { Sale } from "@/models/Sale";

export type JournalType = "sale" | "return" | "clientPayment" | "supplierPayment" | "purchase" | "expense";
export type JournalRow = { date: string; type: JournalType; description: string; amount: number; href?: string };

const range = (from?: Date, to?: Date) => (from || to ? { date: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : {});

/** Total des encaissements moins les décaissements (ventes, versements, achats payés, dépenses). */
async function sumAll(from?: Date, to?: Date) {
  const r = range(from, to);
  const [s, pc, ps, pu, ex] = await Promise.all([
    Sale.aggregate([{ $match: { status: "completed", ...r } }, { $group: { _id: null, v: { $sum: "$payment.paid" } } }]),
    Payment.aggregate([{ $match: { kind: "client", method: { $ne: "loyalty" }, ...r } }, { $group: { _id: null, v: { $sum: "$amount" } } }]),
    Payment.aggregate([{ $match: { kind: "supplier", ...r } }, { $group: { _id: null, v: { $sum: "$amount" } } }]),
    Purchase.aggregate([{ $match: r }, { $group: { _id: null, v: { $sum: { $cond: ["$isReturn", { $multiply: ["$paid", -1] }, "$paid"] } } } }]),
    Expense.aggregate([{ $match: r }, { $group: { _id: null, v: { $sum: "$amount" } } }]),
  ]);
  const v = (x: { v: number }[]) => x[0]?.v ?? 0;
  return v(s) + v(pc) - v(ps) - v(pu) - v(ex);
}

export async function cashJournal(fromStr: string, toStr: string) {
  await connectDB();
  const from = new Date(`${fromStr}T00:00:00`), to = new Date(`${toStr}T23:59:59.999`);
  const r = range(from, to);
  const [sales, pays, purchases, expenses, cashTotal, periodTotal] = await Promise.all([
    Sale.find({ status: "completed", ...r }, "saleNumber kind date clientName payment.paid").lean(),
    Payment.find({ ...r, method: { $ne: "loyalty" } }, "number kind date amount partyId").populate<{ partyId: { name: string } | null }>("partyId", "name").lean(),
    Purchase.find(r, "number date supplierName paid isReturn").lean(),
    Expense.find(r, "date category label amount").lean(),
    sumAll(), sumAll(from, to),
  ]);
  const rows: JournalRow[] = [];
  for (const s of sales) if (s.payment?.paid) rows.push({ date: s.date.toISOString(), type: s.kind === "return" || s.payment.paid < 0 ? "return" : "sale", description: [s.saleNumber, s.clientName].filter(Boolean).join(" · "), amount: s.payment.paid, href: `/ventes/${s._id}` });
  for (const p of pays) rows.push({ date: p.date.toISOString(), type: p.kind === "client" ? "clientPayment" : "supplierPayment", description: [p.number, p.partyId?.name].filter(Boolean).join(" · "), amount: p.kind === "client" ? p.amount : -p.amount });
  for (const p of purchases) if (p.paid) rows.push({ date: p.date.toISOString(), type: "purchase", description: [p.number, p.supplierName].filter(Boolean).join(" · "), amount: p.isReturn ? p.paid : -p.paid, href: `/achats/${p._id}` });
  for (const e of expenses) rows.push({ date: e.date.toISOString(), type: "expense", description: [e.category, e.label].filter(Boolean).join(" · "), amount: -e.amount });
  rows.sort((a, b) => b.date.localeCompare(a.date));
  const byType = {} as Record<JournalType, number>;
  for (const x of rows) byType[x.type] = (byType[x.type] ?? 0) + x.amount;
  return { rows, cashTotal, periodTotal, byType, inSum: rows.filter((x) => x.amount > 0).reduce((a, x) => a + x.amount, 0), outSum: rows.filter((x) => x.amount < 0).reduce((a, x) => a - x.amount, 0) };
}
