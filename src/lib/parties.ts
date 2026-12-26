import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { parseMoney } from "./money";
import { asMethod } from "./payMethods";
import type { CurrentUser } from "./auth";
import { Party } from "@/models/Party";
import { PriceType } from "@/models/PriceType";
import { Payment } from "@/models/Payment";
import { Purchase } from "@/models/Purchase";
import { Sale } from "@/models/Sale";

export type PartyKind = "client" | "supplier";
export type PartyRow = { id: string; code: string; name: string; activity: string; phone: string; balance: number; active: boolean; address: string; createdBy: string; updatedBy: string };
export type PartyView = PartyRow & { email: string; address: string; taxIds: string; notes: string; openingBalance: number; rc: string; ice: string; fiscalId: string; nis: string; rib: string; creditLimit: number; termDays: number; priceTypeId: string | null; loyalty: boolean; loyaltyProgress: number; loyaltyAvailable: number };
export type PartyErrors = Partial<Record<"name" | "code" | "openingBalance" | "creditLimit", "required" | "duplicate" | "invalidNumber">>;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PREFIX: Record<PartyKind, string> = { client: "C-", supplier: "F-" };

export async function listActivities(kind: PartyKind) {
  await connectDB();
  return ((await Party.distinct("activity", { kind })) as string[]).filter(Boolean).sort();
}

export async function listParties(kind: PartyKind, f: { q?: string; debt?: boolean; activity?: string; page?: number } = {}) {
  await connectDB();
  const filter: Record<string, unknown> = { kind };
  const term = f.q?.trim();
  if (term) {
    const re = new RegExp(escapeRe(term), "i");
    filter.$or = [{ name: re }, { code: re }, { phone: re }];
  }
  if (f.debt) filter.balance = { $gt: 0 };
  if (f.activity) filter.activity = f.activity;
  const size = 30;
  const total = await Party.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, sum, all] = await Promise.all([
    Party.find(filter).sort({ name: 1 }).skip((page - 1) * size).limit(size).lean(),
    Party.aggregate([{ $match: { kind, balance: { $gt: 0 } } }, { $group: { _id: null, s: { $sum: "$balance" }, n: { $sum: 1 } } }]),
    Party.countDocuments({ kind }),
  ]);
  const rows: PartyRow[] = docs.map((d) => ({
    id: String(d._id), code: d.code, name: d.name, activity: d.activity, phone: d.phone, balance: d.balance, active: d.active,
    address: d.address ?? "", createdBy: d.createdByName ?? "", updatedBy: d.updatedByName ?? "",
  }));
  const sumAll = await Party.aggregate([{ $match: filter }, { $group: { _id: null, s: { $sum: "$balance" } } }]);
  return { sumBalance: sumAll[0]?.s ?? 0, rows, total, page, pages, totalDebt: sum[0]?.s ?? 0, debtCount: sum[0]?.n ?? 0, allCount: all };
}

/** Pour les listes déroulantes (caisse, achats, versements). */
export async function partyOptions(kind: PartyKind) {
  await connectDB();
  return (await Party.find({ kind, active: true }, "name code balance priceTypeId").sort({ name: 1 }).limit(2000).lean())
    .map((d) => ({ id: String(d._id), name: d.name, code: d.code, balance: d.balance, priceTypeId: d.priceTypeId ? String(d.priceTypeId) : null }));
}

export async function getParty(kind: PartyKind, id: string): Promise<PartyView | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Party.findOne({ _id: id, kind }).lean();
  if (!d) return null;
  return {
    id: String(d._id), code: d.code, name: d.name, activity: d.activity, phone: d.phone, balance: d.balance, active: d.active,
    address: d.address ?? "", createdBy: d.createdByName ?? "", updatedBy: d.updatedByName ?? "",
    priceTypeId: d.priceTypeId ? String(d.priceTypeId) : null, loyalty: d.loyalty ?? false, loyaltyProgress: d.loyaltyProgress ?? 0, loyaltyAvailable: d.loyaltyAvailable ?? 0,
    email: d.email, taxIds: d.taxIds, notes: d.notes, openingBalance: d.openingBalance,
    rc: d.rc ?? "", ice: d.ice ?? "", fiscalId: d.fiscalId ?? "", nis: d.nis ?? "", rib: d.rib ?? "", creditLimit: d.creditLimit ?? 0, termDays: d.termDays ?? 30,
  };
}

export type PartyInput = {
  code: string; name: string; activity: string; phone: string; email: string; address: string; taxIds: string;
  notes: string; openingBalance: string; active: boolean;
  rc: string; ice: string; fiscalId: string; nis: string; rib: string; creditLimit: string; termDays: string;
  priceTypeId: string; loyalty: boolean;
};

export async function saveParty(kind: PartyKind, id: string | null, input: PartyInput, by = ""): Promise<{ id: string } | { errors: PartyErrors }> {
  await connectDB();
  const errors: PartyErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = "required";
  const neg = input.openingBalance.trim().startsWith("-");
  const ob = parseMoney(input.openingBalance.trim().replace(/^-/, ""));
  if (ob === null) errors.openingBalance = "invalidNumber";
  const opening = (ob ?? 0) * (neg ? -1 : 1);
  const limit = input.creditLimit.trim() ? parseMoney(input.creditLimit.trim()) : 0;
  if (limit === null) errors.creditLimit = "invalidNumber";
  const selfId = id && Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null;
  let code = input.code.trim();
  if (code && (await Party.exists({ kind, code, _id: { $ne: selfId } }))) errors.code = "duplicate";
  let priceTypeId: Types.ObjectId | null = null;
  if (input.priceTypeId && Types.ObjectId.isValid(input.priceTypeId)) priceTypeId = (await PriceType.findById(input.priceTypeId, "_id").lean())?._id ?? null;
  if (Object.keys(errors).length) return { errors };
  if (!code) code = await nextNumber(`party-${kind}`, PREFIX[kind], undefined, 5);

  const data = {
    kind, code, name, activity: input.activity.trim(), phone: input.phone.trim(), email: input.email.trim(),
    address: input.address.trim(), taxIds: input.taxIds.trim(), notes: input.notes.trim(), active: input.active,
    rc: input.rc.trim(), ice: input.ice.trim(), fiscalId: input.fiscalId.trim(), nis: input.nis.trim(), rib: input.rib.trim(), creditLimit: limit ?? 0, termDays: Math.min(3650, Math.max(0, Math.round(Number(input.termDays) || 0))),
    priceTypeId, loyalty: input.loyalty, updatedByName: by,
  };
  if (selfId) {
    const prev = await Party.findOne({ _id: selfId, kind }).lean();
    if (!prev) return { errors: { name: "required" } };
    await Party.updateOne({ _id: selfId }, { $set: { ...data, openingBalance: opening }, $inc: { balance: opening - prev.openingBalance } });
    return { id: String(selfId) };
  }
  const doc = await Party.create({ ...data, updatedByName: "", createdByName: by, openingBalance: opening, balance: opening });
  return { id: String(doc._id) };
}

export type LedgerRow = { date: string; type: "opening" | "sale" | "purchase" | "payment" | "cancel"; number: string; id?: string; debit: number; credit: number; balance: number; note: string };

/** Relevé : débit = augmente ce qu'il doit (client) / ce que nous devons (fournisseur). */
export async function partyLedger(kind: PartyKind, id: string): Promise<LedgerRow[]> {
  await connectDB();
  const pid = new Types.ObjectId(id);
  const party = await Party.findById(pid).lean();
  if (!party) return [];
  const events: Omit<LedgerRow, "balance">[] = [];
  if (party.openingBalance) events.push({
    date: party.createdAt.toISOString(), type: "opening", number: "", debit: Math.max(0, party.openingBalance), credit: Math.max(0, -party.openingBalance), note: "",
  });
  if (kind === "client") {
    const sales = await Sale.find({ clientId: pid, status: { $in: ["completed", "cancelled"] } }).sort({ date: 1 }).lean();
    for (const s of sales) {
      const reste = s.payment?.reste ?? 0, paid = s.payment?.paid ?? 0;
      events.push({ date: s.date.toISOString(), type: "sale", number: s.saleNumber ?? "", id: String(s._id), note: "",
        // Total négatif (retour) : au crédit du client, pour qu'il solde aussi les échéances.
        debit: Math.max(0, s.total) + Math.max(0, -paid), credit: Math.max(0, paid) + Math.max(0, -s.total) });
      if (s.status === "cancelled" && s.cancelledAt && reste !== 0)
        events.push({ date: s.cancelledAt.toISOString(), type: "cancel", number: s.saleNumber ?? "", id: String(s._id), debit: Math.max(0, -reste), credit: Math.max(0, reste), note: "" });
    }
  } else {
    const purchases = await Purchase.find({ supplierId: pid }).sort({ date: 1 }).lean();
    for (const p of purchases) events.push({ date: p.date.toISOString(), type: "purchase", number: p.number, id: String(p._id), debit: p.isReturn ? p.paid : p.total, credit: p.isReturn ? p.total : p.paid, note: p.isReturn ? "Retour" : p.supplierInvoice });
  }
  const pays = await Payment.find({ partyId: pid }).sort({ date: 1 }).lean();
  for (const p of pays) events.push({ date: p.date.toISOString(), type: "payment", number: p.number, debit: 0, credit: p.amount, note: [p.method, p.reference, p.note].filter(Boolean).join(" · ") });
  events.sort((a, b) => a.date.localeCompare(b.date));
  let bal = 0;
  return events.map((e) => ({ ...e, balance: (bal += e.debit - e.credit) }));
}

export type PaymentErrors = Partial<Record<"partyId" | "amount" | "date", "required" | "invalidNumber">>;

export async function recordPayment(user: CurrentUser, kind: PartyKind, input: {
  partyId: string; amount: string; method: string; reference: string; note: string; date: string;
}): Promise<{ number: string } | { errors: PaymentErrors }> {
  const errors: PaymentErrors = {};
  if (!Types.ObjectId.isValid(input.partyId)) errors.partyId = "required";
  const amount = parseMoney(input.amount);
  if (!amount) errors.amount = amount === null ? "invalidNumber" : "required";
  const date = input.date ? new Date(`${input.date}T12:00:00`) : new Date();
  if (Number.isNaN(date.getTime())) errors.date = "invalidNumber";
  const method = asMethod(input.method);
  if (Object.keys(errors).length) return { errors };
  await connectDB();
  let number = "";
  await mongoose.connection.transaction(async (session) => {
    const p = await Party.findOneAndUpdate({ _id: input.partyId, kind }, { $inc: { balance: -amount! } }, { session });
    if (!p) { errors.partyId = "required"; return; }
    number = await nextNumber(`payment-${kind}`, kind === "client" ? "VC-" : "VF-", session);
    await Payment.create([{
      number, partyId: p._id, kind, amount: amount!, method, reference: input.reference.trim(), note: input.note.trim(), date,
      createdBy: new Types.ObjectId(user.id),
    }], { session });
  });
  if (Object.keys(errors).length) return { errors };
  return { number };
}

/** Utiliser le bonus fidélité : il devient un avoir sur le compte du client (versement « Fidélité », hors caisse). */
export async function redeemLoyalty(user: CurrentUser, partyId: string): Promise<{ number: string; amount: number } | null> {
  if (!Types.ObjectId.isValid(partyId)) return null;
  await connectDB();
  let out: { number: string; amount: number } | null = null;
  await mongoose.connection.transaction(async (session) => {
    const p = await Party.findOne({ _id: partyId, kind: "client", loyaltyAvailable: { $gt: 0 } }, "loyaltyAvailable").session(session).lean();
    if (!p) return;
    const amount = p.loyaltyAvailable!;
    await Party.updateOne({ _id: p._id }, { $set: { loyaltyAvailable: 0 }, $inc: { balance: -amount } }, { session });
    const number = await nextNumber("payment-client", "VC-", session);
    await Payment.create([{ number, partyId: p._id, kind: "client", amount, method: "loyalty", note: "Bonus fidélité", date: new Date(), createdBy: new Types.ObjectId(user.id) }], { session });
    out = { number, amount };
  });
  return out;
}

export type DueRow = { partyId: string; name: string; phone: string; kind: PartyKind; number: string; docId?: string; date: string; due: string; amount: number; days: number };

/** Échéances : les versements soldent d'abord les plus anciens documents (FIFO) ; le reste est dû à date + délai du tiers. */
export async function listDues(kind: PartyKind): Promise<DueRow[]> {
  await connectDB();
  const parties = await Party.find({ kind, balance: { $gt: 0 } }, "name phone termDays").lean();
  const out: DueRow[] = [];
  const now = Date.now();
  for (const p of parties) {
    const ledger = await partyLedger(kind, String(p._id));
    const open: { row: LedgerRow; left: number }[] = [];
    let credit = 0;
    for (const r of ledger) {
      if (r.debit > 0) open.push({ row: r, left: r.debit });
      credit += r.credit;
    }
    for (const o of open) { const used = Math.min(o.left, credit); o.left -= used; credit -= used; }
    for (const o of open.filter((x) => x.left > 0)) {
      const due = new Date(new Date(o.row.date).getTime() + (p.termDays ?? 30) * 86400000);
      out.push({ partyId: String(p._id), name: p.name, phone: p.phone, kind, number: o.row.number, docId: o.row.id, date: o.row.date, due: due.toISOString(), amount: o.left, days: Math.ceil((due.getTime() - now) / 86400000) });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

/** Supprimer un client ou fournisseur : seulement s'il n'a aucun document ni versement (sinon l'historique serait faussé). */
export async function deleteParty(kind: PartyKind, id: string): Promise<"ok" | "notFound" | "used"> {
  if (!Types.ObjectId.isValid(id)) return "notFound";
  await connectDB();
  const pid = new Types.ObjectId(id);
  const p = await Party.findOne({ _id: pid, kind }, "balance openingBalance").lean();
  if (!p) return "notFound";
  const used = (await Payment.exists({ partyId: pid })) || (kind === "client" ? await Sale.exists({ clientId: pid }) : await Purchase.exists({ supplierId: pid }))
    || (await mongoose.connection.db!.collection("invoices").findOne({ clientId: pid }, { projection: { _id: 1 } }))
    || (await mongoose.connection.db!.collection("quotes").findOne({ clientId: pid }, { projection: { _id: 1 } }));
  if (used || p.balance || p.openingBalance) return "used";
  await Party.deleteOne({ _id: pid });
  return "ok";
}
