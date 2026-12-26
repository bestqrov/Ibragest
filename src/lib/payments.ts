import "server-only";
import { connectDB } from "./db";
import type { PartyKind } from "./parties";
import { Payment } from "@/models/Payment";
import { Sale } from "@/models/Sale";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Table des versements (table_versement de Gesfots) : totaux Standard / Retour / Total. */
export async function listPayments(f: { kind: PartyKind; q?: string; from?: string; to?: string; page?: number }) {
  await connectDB();
  const date: Record<string, Date> = {};
  if (f.from) date.$gte = new Date(`${f.from}T00:00:00`);
  if (f.to) date.$lte = new Date(`${f.to}T23:59:59.999`);
  const byDate = Object.keys(date).length ? { date } : {};
  const all = await Payment.find({ kind: f.kind, ...byDate }).sort({ date: -1 })
    .populate<{ partyId: { _id: unknown; name: string } | null }>("partyId", "name")
    .populate<{ createdBy: { fullName?: string; username: string } | null }>("createdBy", "fullName username").lean();
  const term = f.q?.trim();
  const re = term ? new RegExp(escapeRe(term), "i") : null;
  const rows = all
    .map((p) => ({
      id: String(p._id), number: p.number, partyId: String(p.partyId?._id ?? ""), name: p.partyId?.name ?? "—", date: p.date.toISOString(),
      amount: p.amount, method: p.method, by: p.createdBy?.fullName || p.createdBy?.username || "",
      updatedAt: p.updatedAt && p.createdAt && p.updatedAt.getTime() - p.createdAt.getTime() > 1000 ? p.updatedAt.toISOString() : "",
    }))
    .filter((r) => !re || re.test(r.name) || re.test(r.number));
  // Retour : montants rendus aux clients sur la période (bons « Retour », ou bons dont les retours dépassent la vente).
  const ret = f.kind === "client"
    ? await Sale.aggregate([{ $match: { status: "completed", "payment.paid": { $lt: 0 }, ...byDate } }, { $group: { _id: null, s: { $sum: { $abs: "$payment.paid" } } } }])
    : [];
  const standard = rows.reduce((s, r) => s + r.amount, 0);
  const retour = ret[0]?.s ?? 0;
  const size = 50;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  return { rows: rows.slice((page - 1) * size, page * size), total: rows.length, page, pages, standard, retour, net: standard - retour };
}
