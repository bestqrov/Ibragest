import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { isValidQty, lineTotal } from "./saleCalc";
import { isVatRate, purchaseTotals } from "./purchaseCalc";
import type { CurrentUser } from "./auth";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";
import { SupplierOrder } from "@/models/SupplierOrder";

export type OrderLineInput = { productId: string; quantity: number; unitCost: number };
export type OrderStatus = "open" | "received" | "cancelled";
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Crée une commande, ou modifie une commande encore en cours (`editId`, même numéro). */
export async function saveSupplierOrder(user: CurrentUser, input: {
  supplierId: string; date: string; note: string; vatRate: number; lines: OrderLineInput[]; key: string; editId?: string | null;
}): Promise<{ id: string; number: string } | { error: string }> {
  const { lines } = input;
  if (!Array.isArray(lines) || !lines.length || lines.length > 500) return { error: "empty" };
  for (const l of lines) if (!Types.ObjectId.isValid(l.productId) || !isValidQty(l.quantity) || !Number.isInteger(l.unitCost) || l.unitCost < 0) return { error: "invalidLine" };
  if (!isVatRate(input.vatRate) || !/^[\w-]{8,64}$/.test(input.key)) return { error: "invalidPayment" };
  if (!input.supplierId || !Types.ObjectId.isValid(input.supplierId)) return { error: "supplierRequired" };
  const editId = input.editId || null;
  if (editId && !Types.ObjectId.isValid(editId)) return { error: "orderClosed" };
  await connectDB();
  const dup = editId ? null : await SupplierOrder.findOne({ idempotencyKey: input.key }).lean();
  if (dup) return { id: String(dup._id), number: dup.number };
  let out: { id: string; number: string } | { error: string } = { error: "empty" };
  await mongoose.connection.transaction(async (session) => {
    const supplier = await Party.findOne({ _id: input.supplierId, kind: "supplier" }, "name").session(session).lean();
    if (!supplier) { out = { error: "supplierNotFound" }; return; }
    const prods = await Product.find({ _id: { $in: lines.map((l) => new Types.ObjectId(l.productId)) } }, "reference name").session(session).lean();
    const byId = new Map(prods.map((p) => [String(p._id), p]));
    const items = [];
    for (const l of lines) {
      const p = byId.get(l.productId);
      if (!p) { out = { error: "productNotFound" }; return; }
      items.push({ productId: p._id, reference: p.reference, name: p.name, quantity: l.quantity, unitCost: l.unitCost, lineTotal: lineTotal({ quantity: l.quantity, unitPrice: l.unitCost }) });
    }
    const tt = purchaseTotals(items.reduce((s, i) => s + i.lineTotal, 0), input.vatRate, 0);
    const date = input.date ? new Date(`${input.date}T12:00:00`) : new Date();
    const fields = {
      supplierId: supplier._id, supplierName: supplier.name, date: Number.isNaN(date.getTime()) ? new Date() : date, items,
      totalHT: tt.ht, vatRate: input.vatRate, vatAmount: tt.vat, total: tt.ttc, note: input.note.trim(),
    };
    if (editId) {
      // Seulement si elle est toujours en cours : réceptionnée ou annulée entre-temps, elle ne change plus.
      const d = await SupplierOrder.findOneAndUpdate({ _id: editId, status: "open" }, { $set: fields }, { session, returnDocument: "after" }).lean();
      out = d ? { id: String(d._id), number: d.number } : { error: "orderClosed" };
      return;
    }
    const number = await nextNumber("supplierOrder", "BCF-", session);
    const [doc] = await SupplierOrder.create([{ number, ...fields, createdBy: new Types.ObjectId(user.id), idempotencyKey: input.key }], { session });
    out = { id: String(doc._id), number };
  });
  return out;
}

export async function listSupplierOrders(f: { q?: string; status?: string; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (f.status && ["open", "received", "cancelled"].includes(f.status)) filter.status = f.status;
  const term = f.q?.trim();
  if (term) { const re = new RegExp(escapeRe(term), "i"); filter.$or = [{ number: re }, { supplierName: re }, { "items.name": re }]; }
  const size = 30;
  const total = await SupplierOrder.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, open] = await Promise.all([
    SupplierOrder.find(filter).sort({ date: -1 }).skip((page - 1) * size).limit(size).lean(),
    SupplierOrder.aggregate([{ $match: { status: "open" } }, { $group: { _id: null, n: { $sum: 1 }, t: { $sum: "$total" } } }]),
  ]);
  return {
    rows: docs.map((d) => ({ id: String(d._id), number: d.number, date: d.date.toISOString(), supplierName: d.supplierName, total: d.total, status: d.status as OrderStatus, count: d.items.length })),
    total, page, pages, openCount: open[0]?.n ?? 0, openTotal: open[0]?.t ?? 0,
  };
}

export async function getSupplierOrder(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await SupplierOrder.findById(id).lean();
  if (!d) return null;
  return {
    id: String(d._id), number: d.number, date: d.date.toISOString(), supplierId: String(d.supplierId), supplierName: d.supplierName,
    note: d.note, totalHT: d.totalHT, vatRate: d.vatRate, vatAmount: d.vatAmount, total: d.total, status: d.status as OrderStatus,
    purchaseId: d.purchaseId ? String(d.purchaseId) : null,
    items: d.items.map((i) => ({ productId: String(i.productId), reference: i.reference ?? "", name: i.name ?? "", quantity: i.quantity, unitCost: i.unitCost, lineTotal: i.lineTotal })),
  };
}

/** Commande ouverte, au format du formulaire de réception ou de modification (prix de vente et stock actuels). */
export async function orderForReception(id: string) {
  const o = await getSupplierOrder(id);
  if (!o || o.status !== "open") return null;
  const prods = await Product.find({ _id: { $in: o.items.map((i) => new Types.ObjectId(i.productId)) } }, "sellingPrice quantity stockManagementEnabled barcodes").lean();
  const byId = new Map(prods.map((p) => [String(p._id), p]));
  return {
    id: o.id, number: o.number, supplierId: o.supplierId, vatRate: o.vatRate, date: o.date, note: o.note,
    lines: o.items.filter((i) => byId.has(i.productId)).map((i) => {
      const p = byId.get(i.productId)!;
      return { p: { productId: i.productId, reference: i.reference, name: i.name, purchasePrice: i.unitCost, sellingPrice: p.sellingPrice, quantity: p.quantity, stockTracked: p.stockManagementEnabled, barcode: p.barcodes?.[0] ?? "" }, quantity: i.quantity };
    }),
  };
}

export type LowStockRow = {
  p: { productId: string; reference: string; name: string; purchasePrice: number; sellingPrice: number; quantity: number; stockTracked: boolean; barcode: string };
  alert: number; onOrder: number; suggested: number;
  /** Les commandes en cours suffisent déjà : « Tout cocher » ne le reprend pas. */
  covered: boolean;
};
const LOW_LIMIT = 200;

/**
 * Articles en rupture ou au seuil d'alerte, à commander. Quantité proposée : de quoi remonter à deux fois le seuil,
 * moins ce qui est déjà en commande, arrondie au colis. `exceptId` : commande en cours de modification, non comptée.
 */
export async function lowStockForOrder(f: { supplierId?: string; q?: string; exceptId?: string }): Promise<{ rows: LowStockRow[]; total: number }> {
  await connectDB();
  const filter: Record<string, unknown> = { stockManagementEnabled: true, $expr: { $lte: ["$quantity", "$alertQuantity"] } };
  if (f.supplierId && Types.ObjectId.isValid(f.supplierId)) filter.supplierId = new Types.ObjectId(f.supplierId);
  const term = f.q?.trim();
  if (term) { const re = new RegExp(escapeRe(term), "i"); filter.$or = [{ name: re }, { reference: re }, { barcodes: re }]; }
  const [docs, total] = await Promise.all([
    // Seuil d'alerte renseigné d'abord : ce sont les articles réellement suivis.
    Product.aggregate<{ _id: Types.ObjectId; reference: string; name: string; purchasePrice?: number; sellingPrice?: number; quantity: number; alertQuantity?: number; packQuantity?: number; barcodes?: string[] }>([
      { $match: filter }, { $addFields: { _w: { $cond: [{ $gt: ["$alertQuantity", 0] }, 0, 1] } } }, { $sort: { _w: 1, quantity: 1, name: 1 } }, { $limit: LOW_LIMIT },
      { $project: { reference: 1, name: 1, purchasePrice: 1, sellingPrice: 1, quantity: 1, alertQuantity: 1, packQuantity: 1, barcodes: 1 } },
    ]),
    Product.countDocuments(filter),
  ]);
  const open = await SupplierOrder.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: { status: "open", ...(f.exceptId && Types.ObjectId.isValid(f.exceptId) ? { _id: { $ne: new Types.ObjectId(f.exceptId) } } : {}) } },
    { $unwind: "$items" }, { $match: { "items.productId": { $in: docs.map((d) => d._id) } } }, { $group: { _id: "$items.productId", n: { $sum: "$items.quantity" } } },
  ]);
  const ordered = new Map(open.map((x) => [String(x._id), x.n]));
  return {
    total,
    rows: docs.map((d) => {
      const alert = d.alertQuantity ?? 0, pack = Math.max(1, d.packQuantity ?? 1), onOrder = ordered.get(String(d._id)) ?? 0;
      const need = Math.max(1, Math.ceil(2 * alert - Math.max(0, d.quantity) - onOrder));
      return {
        p: { productId: String(d._id), reference: d.reference, name: d.name, purchasePrice: d.purchasePrice ?? 0, sellingPrice: d.sellingPrice ?? 0, quantity: d.quantity, stockTracked: true, barcode: d.barcodes?.[0] ?? "" },
        alert, onOrder, suggested: Math.ceil(need / pack) * pack, covered: onOrder > 0 && Math.max(0, d.quantity) + onOrder > alert,
      };
    }),
  };
}

export async function cancelSupplierOrder(id: string) {
  if (!Types.ObjectId.isValid(id)) return false;
  await connectDB();
  const r = await SupplierOrder.updateOne({ _id: id, status: "open" }, { $set: { status: "cancelled" } });
  return r.modifiedCount === 1;
}
