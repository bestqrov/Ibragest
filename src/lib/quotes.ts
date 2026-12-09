import "server-only";
import { tariffPrice } from "./priceTypes";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { isValidQty, lineTotal, saleTotal } from "./saleCalc";
import { checkout, type PayMethod, type SaleError } from "./sales";
import type { CurrentUser } from "./auth";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";
import { Quote } from "@/models/Quote";

export type QuoteKind = "devis" | "commande";
export type QuoteStatus = "open" | "ordered" | "delivered" | "cancelled";
export type QuoteLineInput = { productId: string; quantity: number; unitPrice: number; discount?: number };
export type QuoteError = "empty" | "invalidLine" | "productNotFound" | "priceLocked" | "clientRequired" | "notFound" | "locked" | "server";

const PREFIX: Record<QuoteKind, string> = { devis: "DV-", commande: "BC-" };
export const asQuoteKind = (k?: string): QuoteKind => (k === "commande" ? "commande" : "devis");

export async function listQuotes(kind: QuoteKind, f: { status?: string; q?: string; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = { kind };
  if (f.status && f.status !== "all") filter.status = f.status;
  if (f.q?.trim()) {
    const re = new RegExp(f.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ number: re }, { clientName: re }];
  }
  const size = 30;
  const total = await Quote.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, counts] = await Promise.all([
    Quote.find(filter).sort({ date: -1 }).skip((page - 1) * size).limit(size).lean(),
    Quote.aggregate([{ $match: { kind } }, { $group: { _id: "$status", n: { $sum: 1 }, v: { $sum: "$total" } } }]),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c._id, { n: c.n, v: c.v }])) as Partial<Record<QuoteStatus, { n: number; v: number }>>;
  return {
    rows: docs.map((d) => ({ id: String(d._id), number: d.number, date: d.date.toISOString(), clientName: d.clientName, total: d.total, status: d.status as QuoteStatus, count: d.items.length, saleNumber: d.saleNumber })),
    total, page, pages, byStatus,
  };
}

export async function getQuote(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Quote.findById(id).lean();
  if (!d) return null;
  return {
    id: String(d._id), kind: d.kind as QuoteKind, number: d.number, status: d.status as QuoteStatus, date: d.date.toISOString(),
    validUntil: d.validUntil ? d.validUntil.toISOString().slice(0, 10) : "", clientId: d.clientId ? String(d.clientId) : null,
    clientName: d.clientName, clientIce: d.clientIce ?? "", clientAddress: d.clientAddress ?? "", clientPhone: d.clientPhone ?? "", note: d.note, total: d.total, by: d.createdByName,
    orderId: d.orderId ? String(d.orderId) : null, sourceId: d.sourceId ? String(d.sourceId) : null,
    saleId: d.saleId ? String(d.saleId) : null, saleNumber: d.saleNumber,
    items: d.items.map((i) => ({ productId: String(i.productId), reference: i.reference, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount ?? 0, lineTotal: i.lineTotal })),
  };
}
export type QuoteView = NonNullable<Awaited<ReturnType<typeof getQuote>>>;

/** Forme attendue par SaleSheet pour imprimer un devis ou une commande. */
export function quoteAsSheet(q: QuoteView) {
  return {
    id: q.id, saleNumber: q.number, date: q.date, status: "completed" as const, isReturn: false, clientId: q.clientId, clientName: q.clientName, by: q.by,
    items: q.items.map(({ reference, name, quantity, unitPrice, discount, lineTotal }) => ({ reference, name, quantity, unitPrice, discount, lineTotal })),
    total: q.total, payment: { versement: 0, paid: 0, rendu: 0, reste: 0, method: "cash" as PayMethod },
  };
}

async function buildLines(user: CurrentUser, lines: QuoteLineInput[], priceTypeId: string | null = null) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 500) return { error: "empty" as const };
  for (const l of lines)
    if (!Types.ObjectId.isValid(l.productId) || !isValidQty(l.quantity) || !Number.isInteger(l.unitPrice) || l.unitPrice < 0 || l.unitPrice > 1e10 || !Number.isInteger(l.discount ?? 0) || (l.discount ?? 0) < 0)
      return { error: "invalidLine" as const };
  const products = await Product.find({ _id: { $in: lines.map((l) => l.productId) } }, "reference name sellingPrice tariffPrices").lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const items = [];
  for (const l of lines) {
    const p = byId.get(l.productId);
    if (!p) return { error: "productNotFound" as const };
    const discount = l.discount ?? 0;
    if ((l.unitPrice !== tariffPrice(p, priceTypeId) || discount > 0) && !user.permissions.editPrice) return { error: "priceLocked" as const };
    items.push({ productId: p._id, reference: p.reference, name: p.name, quantity: l.quantity, unitPrice: l.unitPrice, discount, lineTotal: lineTotal({ ...l, discount }) });
  }
  return { items };
}

export type FreeClient = { name: string; ice: string; address: string; phone: string };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
export async function saveQuote(user: CurrentUser, kind: QuoteKind, id: string | null, input: { clientId: string | null; free?: FreeClient; date: string; validUntil: string; note: string; lines: QuoteLineInput[] }): Promise<{ id: string } | { error: QuoteError }> {
  await connectDB();
  const pt = input.clientId && Types.ObjectId.isValid(input.clientId)
    ? (await Party.findOne({ _id: input.clientId, kind: "client" }, "priceTypeId").lean())?.priceTypeId : null;
  const built = await buildLines(user, input.lines, pt ? String(pt) : null);
  if ("error" in built) return { error: built.error! };
  let client = null;
  if (input.clientId) {
    if (!Types.ObjectId.isValid(input.clientId)) return { error: "notFound" };
    client = await Party.findOne({ _id: input.clientId, kind: "client" }, "name").lean();
    if (!client) return { error: "notFound" };
  }
  if (kind === "commande" && !client) return { error: "clientRequired" };
  const date = input.date ? new Date(`${input.date}T12:00:00`) : new Date();
  const validUntil = input.validUntil ? new Date(`${input.validUntil}T23:59:59`) : null;
  const data = {
    clientId: client?._id ?? null, clientName: client?.name ?? clip(input.free?.name, 150),
    clientIce: client ? "" : clip(input.free?.ice, 30), clientAddress: client ? "" : clip(input.free?.address, 300), clientPhone: client ? "" : clip(input.free?.phone, 40),
    items: built.items, total: saleTotal(built.items),
    date: Number.isNaN(date.getTime()) ? new Date() : date, validUntil: validUntil && !Number.isNaN(validUntil.getTime()) ? validUntil : null, note: input.note.trim().slice(0, 500),
  };
  if (id) {
    const r = await Quote.updateOne({ _id: id, kind, status: "open" }, { $set: data });
    return r.matchedCount ? { id } : { error: "locked" };
  }
  const number = await nextNumber(`quote-${kind}`, PREFIX[kind]);
  const doc = await Quote.create({ ...data, kind, number, status: "open", createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username });
  return { id: String(doc._id) };
}

/** Devis accepté → commande client (copie des lignes). */
export async function quoteToOrder(user: CurrentUser, id: string): Promise<{ id: string } | { error: QuoteError }> {
  await connectDB();
  const q = await Quote.findOne({ _id: id, kind: "devis", status: "open" }).lean();
  if (!q) return { error: "locked" };
  if (!q.clientId) return { error: "clientRequired" };
  const number = await nextNumber("quote-commande", PREFIX.commande);
  const doc = await Quote.create({
    kind: "commande", number, status: "open", clientId: q.clientId, clientName: q.clientName, items: q.items, total: q.total, note: q.note,
    sourceId: q._id, createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username,
  });
  await Quote.updateOne({ _id: q._id }, { $set: { status: "ordered", orderId: doc._id } });
  return { id: String(doc._id) };
}

/** Livraison : crée la vente (stock + solde client), qui s'imprime en bon de livraison ou en facture. */
export async function deliverQuote(user: CurrentUser, id: string, versement: number, method: PayMethod): Promise<{ saleId: string } | { error: QuoteError | SaleError; products?: string[] }> {
  await connectDB();
  const q = await Quote.findOne({ _id: id, status: "open" }).lean();
  if (!q) return { error: "locked" };
  const r = await checkout(user, {
    lines: q.items.map((i) => ({ productId: String(i.productId), quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount ?? 0 })),
    versement, method, clientId: q.clientId ? String(q.clientId) : null, heldId: null, key: `quote-${id}`,
  });
  if ("error" in r) return r;
  await Quote.updateOne({ _id: id }, { $set: { status: "delivered", saleId: new Types.ObjectId(r.id), saleNumber: r.saleNumber } });
  if (q.sourceId) await Quote.updateOne({ _id: q.sourceId }, { $set: { status: "delivered", saleId: new Types.ObjectId(r.id), saleNumber: r.saleNumber } });
  return { saleId: r.id };
}

export async function cancelQuote(id: string) {
  await connectDB();
  const r = await Quote.updateOne({ _id: id, status: "open" }, { $set: { status: "cancelled" } });
  return r.modifiedCount > 0;
}
