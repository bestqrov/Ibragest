import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { applyStock } from "./stock";
import { isValidQty, lineTotal, saleTotal } from "./saleCalc";
import type { CurrentUser } from "./auth";
import type { PayMethod } from "./payMethods";
import { Invoice } from "@/models/Invoice";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";
import { Sale } from "@/models/Sale";

export type BonItem = { name: string; reference: string; quantity: number; unitPrice: number; discount: number; lineTotal: number };
export type BonRow = { id: string; saleNumber: string; date: string; total: number; count: number; items: BonItem[] };
export type InvoiceRow = { id: string; number: string; date: string; clientId: string; clientName: string; total: number; bons: string[] };
export type InvoiceView = InvoiceRow & {
  note: string; by: string; clientIce: string; clientAddress: string; clientPhone: string;
  items: { reference: string; name: string; quantity: number; unitPrice: number; discount: number; lineTotal: number; saleNumber: string }[];
};
export type InvoiceError = "clientRequired" | "empty" | "invalidLine" | "productNotFound" | "alreadyBilled" | "negative" | "server";

/** Bons validés du client pas encore repris dans une facture (ni facture groupée, ni facture individuelle). */
export async function unbilledSales(clientId: string): Promise<BonRow[]> {
  if (!Types.ObjectId.isValid(clientId)) return [];
  await connectDB();
  const rows = await Sale.find({ clientId, status: "completed", kind: "sale", invoiceId: null, invoiceNumber: { $exists: false } },
    "saleNumber date total items").sort({ date: 1 }).limit(500).lean();
  return rows.map((s) => ({
    id: String(s._id), saleNumber: s.saleNumber ?? "", date: s.date.toISOString(), total: s.total, count: s.items.length,
    items: s.items.map((i) => ({ name: i.name, reference: i.reference, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount ?? 0, lineTotal: i.lineTotal })),
  }));
}

export type ManualLine = { productId: string; quantity: number; unitPrice: number; discount?: number };

/**
 * Crée une facture : les bons choisis sont recopiés (stock et solde déjà comptés à la vente),
 * les lignes ajoutées à la main sortent du stock (motif « Facture N° … »), sans toucher au solde du client.
 */
export type FreeClient = { name: string; ice: string; address: string; phone: string };
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export async function createInvoice(user: CurrentUser, input: { clientId: string; free?: FreeClient; date: string; saleIds: string[]; lines: ManualLine[]; note: string }):
  Promise<{ id: string; number: string } | { error: InvoiceError }> {
  const freeMode = !input.clientId;
  if (!freeMode && !Types.ObjectId.isValid(input.clientId)) return { error: "clientRequired" };
  const saleIds = freeMode ? [] : [...new Set(input.saleIds)].filter((x) => Types.ObjectId.isValid(x));
  const lines = Array.isArray(input.lines) ? input.lines : [];
  if (!saleIds.length && !lines.length) return { error: "empty" };
  if (saleIds.length > 500 || lines.length > 500) return { error: "invalidLine" };
  for (const l of lines)
    if (!Types.ObjectId.isValid(l.productId) || !isValidQty(l.quantity) || !Number.isInteger(l.unitPrice) || l.unitPrice < 0 || !Number.isInteger(l.discount ?? 0) || (l.discount ?? 0) < 0)
      return { error: "invalidLine" };
  await connectDB();
  const client = freeMode ? null : await Party.findOne({ _id: input.clientId, kind: "client" }, "name").lean();
  if (!freeMode && !client) return { error: "clientRequired" };
  const clientName = client?.name ?? clip(input.free?.name, 150);
  const products = await Product.find({ _id: { $in: lines.map((l) => l.productId) } }, "reference name").lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  if (lines.some((l) => !byId.has(l.productId))) return { error: "productNotFound" };
  const date = input.date ? new Date(`${input.date}T12:00:00`) : new Date();

  let out: { id: string; number: string } | { error: InvoiceError } = { error: "server" };
  await mongoose.connection.transaction(async (session) => {
    const sales = freeMode ? [] : await Sale.find({ _id: { $in: saleIds }, clientId: input.clientId, status: "completed", kind: "sale", invoiceId: null, invoiceNumber: { $exists: false } })
      .sort({ date: 1 }).session(session).lean();
    if (sales.length !== saleIds.length) { out = { error: "alreadyBilled" }; return; }
    if (sales.reduce((n, s) => n + s.total, 0) + saleTotal(lines) < 0) { out = { error: "negative" }; return; }
    const year = (Number.isNaN(date.getTime()) ? new Date() : date).getFullYear();
    const number = await nextNumber(`invoice-${year}`, `F${year}-`, session, 4);
    const items = [
      ...sales.flatMap((s) => s.items.map((i) => ({
        productId: i.productId, reference: i.reference, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice,
        discount: i.discount ?? 0, lineTotal: i.lineTotal, saleNumber: s.saleNumber ?? "",
      }))),
      ...lines.map((l) => {
        const p = byId.get(l.productId)!;
        return { productId: p._id, reference: p.reference, name: p.name, quantity: l.quantity, unitPrice: l.unitPrice, discount: l.discount ?? 0, lineTotal: lineTotal(l), saleNumber: "" };
      }),
    ];
    const [inv] = await Invoice.create([{
      number, date: Number.isNaN(date.getTime()) ? new Date() : date, clientId: client?._id ?? null, clientName,
      clientIce: client ? "" : clip(input.free?.ice, 30), clientAddress: client ? "" : clip(input.free?.address, 300), clientPhone: client ? "" : clip(input.free?.phone, 40),
      saleIds: sales.map((s) => s._id), saleNumbers: sales.map((s) => s.saleNumber ?? ""), items, total: saleTotal(items),
      note: input.note.trim().slice(0, 500), createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username,
    }], { session });
    if (sales.length) await Sale.updateMany({ _id: { $in: sales.map((s) => s._id) } }, { $set: { invoiceId: inv._id } }, { session });
    if (lines.length) await applyStock(lines.map((l) => ({
      productId: new Types.ObjectId(l.productId), delta: -l.quantity, type: "exit" as const, reason: `Facture ${number}`, note: clientName, docNumber: number,
    })), { session, allowNegative: true, userId: user.id });
    out = { id: String(inv._id), number };
  });
  return out;
}

export async function listInvoices(f: { clientId?: string; page?: number } = {}) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (f.clientId && Types.ObjectId.isValid(f.clientId)) filter.clientId = new Types.ObjectId(f.clientId);
  const size = 30, total = await Invoice.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size)), page = Math.min(Math.max(1, f.page ?? 1), pages);
  const rows = await Invoice.find(filter, "number date clientId clientName total saleNumbers").sort({ date: -1, _id: -1 }).skip((page - 1) * size).limit(size).lean();
  return {
    page, pages, total,
    rows: rows.map((r): InvoiceRow => ({ id: String(r._id), number: r.number, date: r.date.toISOString(), clientId: r.clientId ? String(r.clientId) : "", clientName: r.clientName, total: r.total, bons: r.saleNumbers })),
  };
}

export async function getInvoice(id: string): Promise<InvoiceView | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const r = await Invoice.findById(id).lean();
  if (!r) return null;
  return {
    id: String(r._id), number: r.number, date: r.date.toISOString(), clientId: r.clientId ? String(r.clientId) : "", clientName: r.clientName, total: r.total,
    bons: r.saleNumbers, note: r.note, by: r.createdByName, clientIce: r.clientIce ?? "", clientAddress: r.clientAddress ?? "", clientPhone: r.clientPhone ?? "",
    items: r.items.map((i) => ({ reference: i.reference, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount ?? 0, lineTotal: i.lineTotal, saleNumber: i.saleNumber })),
  };
}

/** Forme attendue par SaleSheet (même mise en page que les autres documents A4). */
export function invoiceAsSheet(v: InvoiceView) {
  return {
    id: v.id, saleNumber: v.number, date: v.date, status: "completed" as const, isReturn: false, clientId: v.clientId, clientName: v.clientName, by: v.by,
    items: v.items, total: v.total, payment: { versement: 0, paid: 0, rendu: 0, reste: 0, method: "cash" as PayMethod },
  };
}
