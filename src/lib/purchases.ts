import "server-only";
import { codeVariants } from "./barcode";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { applyStock } from "./stock";
import { isValidQty, lineTotal } from "./saleCalc";
import { isVatRate, purchaseTotals } from "./purchaseCalc";
import { asMethod } from "./payMethods";
import type { CurrentUser } from "./auth";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";
import { Purchase } from "@/models/Purchase";
import { ScanDoc } from "@/models/ScanDoc";
import { SupplierOrder } from "@/models/SupplierOrder";

export type PurchaseLineInput = { productId: string; quantity: number; unitCost: number; newSellingPrice: number | null };
export type PurchaseError = "empty" | "invalidLine" | "productNotFound" | "supplierRequired" | "supplierNotFound" | "invalidPayment" | "orderClosed";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function createPurchase(user: CurrentUser, input: {
  supplierId: string | null; supplierInvoice: string; date: string; note: string; paid: number; lines: PurchaseLineInput[]; key: string;
  vatRate: number; stamp: number; payMethod: string; orderId?: string | null;
  /** Modifier un bon existant : on annule son effet (stock, solde) puis on applique le nouveau contenu, même numéro. */
  editId?: string | null;
  /** Retour fournisseur (Achat comptoir ☐ Retour). */
  isReturn?: boolean;
}): Promise<{ id: string; number: string } | { error: PurchaseError | "notFound" }> {
  const { lines } = input;
  if (!Array.isArray(lines) || !lines.length || lines.length > 500) return { error: "empty" };
  for (const l of lines) {
    if (!Types.ObjectId.isValid(l.productId) || !isValidQty(l.quantity) || !Number.isInteger(l.unitCost) || l.unitCost < 0
      || (l.newSellingPrice !== null && (!Number.isInteger(l.newSellingPrice) || l.newSellingPrice < 0))) return { error: "invalidLine" };
  }
  if (!Number.isInteger(input.paid) || input.paid < 0) return { error: "invalidPayment" };
  if (!isVatRate(input.vatRate) || !Number.isInteger(input.stamp) || input.stamp < 0) return { error: "invalidPayment" };
  if (!/^[\w-]{8,64}$/.test(input.key)) return { error: "invalidPayment" };
  if (input.editId && !Types.ObjectId.isValid(input.editId)) return { error: "notFound" };
  await connectDB();
  if (!input.editId) {
    const dup = await Purchase.findOne({ idempotencyKey: input.key }).lean();
    if (dup) return { id: String(dup._id), number: dup.number };
  }

  let out: { id: string; number: string } | { error: PurchaseError | "notFound" } = { error: "empty" };
  try {
  await mongoose.connection.transaction(async (session) => {
    let supplier: { _id: Types.ObjectId; name: string } | null = null;
    if (input.supplierId) {
      if (!Types.ObjectId.isValid(input.supplierId)) { out = { error: "supplierNotFound" }; return; }
      supplier = await Party.findOne({ _id: input.supplierId, kind: "supplier" }, "name").session(session).lean();
      if (!supplier) { out = { error: "supplierNotFound" }; return; }
    }
    const prods = await Product.find({ _id: { $in: lines.map((l) => new Types.ObjectId(l.productId)) } }, "reference name sellingPrice").session(session).lean();
    const byId = new Map(prods.map((p) => [String(p._id), p]));
    const items = [];
    let profit = 0;
    for (const l of lines) {
      const p = byId.get(l.productId);
      if (!p) { out = { error: "productNotFound" }; return; }
      profit += Math.round(l.quantity * ((l.newSellingPrice ?? p.sellingPrice) - l.unitCost));
      items.push({ productId: p._id, reference: p.reference, name: p.name, quantity: l.quantity, unitCost: l.unitCost, lineTotal: lineTotal({ quantity: l.quantity, unitPrice: l.unitCost }) });
    }
    const tt = purchaseTotals(items.reduce((s, i) => s + i.lineTotal, 0), input.vatRate, input.stamp);
    const total = tt.total;
    const paid = Math.min(input.paid, total);
    const remaining = total - paid;
    if (remaining > 0 && !supplier) { out = { error: "supplierRequired" }; return; }
    const date = input.date ? new Date(`${input.date}T12:00:00`) : new Date();
    const fields = {
      supplierId: supplier?._id ?? null, supplierName: supplier?.name ?? "", supplierInvoice: input.supplierInvoice.trim(),
      date: Number.isNaN(date.getTime()) ? new Date() : date, items, totalHT: tt.ht, vatRate: input.vatRate, vatAmount: tt.vat, stamp: tt.stamp,
      payMethod: asMethod(input.payMethod), total, paid, remaining, note: input.note.trim(), profit: input.isReturn ? -profit : profit,
    };
    let doc: { _id: Types.ObjectId };
    let number: string;
    let isReturn = Boolean(input.isReturn);
    if (input.editId) {
      const old = await Purchase.findById(input.editId).session(session).lean();
      if (!old) { out = { error: "notFound" }; return; }
      number = old.number;
      isReturn = Boolean(old.isReturn);
      const os = isReturn ? -1 : 1;
      await applyStock(old.items.map((i) => ({ productId: i.productId, delta: -os * i.quantity, type: (os > 0 ? "exit" : "entry") as "exit" | "entry", reason: "Modification bon de réception", purchaseId: old._id, docNumber: number })),
        { session, allowNegative: true, userId: user.id });
      if (old.remaining > 0 && old.supplierId) await Party.updateOne({ _id: old.supplierId }, { $inc: { balance: -os * old.remaining } }, { session });
      await Purchase.updateOne({ _id: old._id }, { $set: { ...fields, updatedBy: new Types.ObjectId(user.id) } }, { session });
      doc = { _id: old._id };
    } else {
      number = isReturn ? await nextNumber("purchaseReturn", "RF-", session) : await nextNumber("purchase", "BR-", session);
      [doc] = await Purchase.create([{ number, ...fields, isReturn, createdBy: new Types.ObjectId(user.id), idempotencyKey: input.key }], { session });
    }
    const sign = isReturn ? -1 : 1;
    await applyStock(items.map((i) => ({ productId: i.productId, delta: sign * i.quantity, type: (isReturn ? "exit" : "purchase") as "exit" | "purchase", reason: isReturn ? "Retour fournisseur" : "", purchaseId: doc._id, docNumber: number })),
      { session, allowNegative: true, userId: user.id });
    // Dernier prix d'achat + nouveau prix de vente éventuel.
    if (!isReturn) await Product.bulkWrite(lines.map((l) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(l.productId) },
        update: { $set: { purchasePrice: l.unitCost, ...(l.newSellingPrice !== null ? { sellingPrice: l.newSellingPrice } : {}) } },
      },
    })), { session });
    if (input.orderId && !input.editId) {
      const r = Types.ObjectId.isValid(input.orderId)
        ? await SupplierOrder.updateOne({ _id: input.orderId, status: "open" }, { $set: { status: "received", purchaseId: doc._id } }, { session })
        : { modifiedCount: 0 };
      if (r.modifiedCount !== 1) throw new OrderClosed();
    }
    if (remaining > 0 && supplier) await Party.updateOne({ _id: supplier._id }, { $inc: { balance: sign * remaining } }, { session });
    out = { id: String(doc._id), number };
  });
  } catch (e) {
    if (e instanceof OrderClosed) return { error: "orderClosed" };
    throw e;
  }
  return out;
}
class OrderClosed extends Error {}

/** Supprimer un bon de réception : stock, solde fournisseur et commande liée sont rétablis. */
export async function deletePurchase(user: CurrentUser, id: string): Promise<"ok" | "notFound"> {
  if (!Types.ObjectId.isValid(id)) return "notFound";
  await connectDB();
  let out: "ok" | "notFound" = "notFound";
  await mongoose.connection.transaction(async (session) => {
    const d = await Purchase.findOneAndDelete({ _id: id }, { session }).lean();
    if (!d) return;
    const ds = d.isReturn ? -1 : 1;
    await applyStock(d.items.map((i) => ({ productId: i.productId, delta: -ds * i.quantity, type: (ds > 0 ? "exit" : "entry") as "exit" | "entry", reason: "Suppression bon de réception", purchaseId: d._id, docNumber: d.number })),
      { session, allowNegative: true, userId: user.id });
    if (d.remaining > 0 && d.supplierId) await Party.updateOne({ _id: d.supplierId }, { $inc: { balance: -ds * d.remaining } }, { session });
    await ScanDoc.updateOne({ purchaseId: d._id }, { $set: { status: "pending", purchaseId: null } }, { session });
    await SupplierOrder.updateOne({ purchaseId: d._id }, { $set: { status: "open", purchaseId: null } }, { session });
    out = "ok";
  });
  return out;
}

export async function listPurchases(f: { q?: string; from?: string; to?: string; page?: number; supplierId?: string; retour?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  const date: Record<string, Date> = {};
  if (f.from) date.$gte = new Date(`${f.from}T00:00:00`);
  if (f.to) date.$lte = new Date(`${f.to}T23:59:59.999`);
  if (Object.keys(date).length) filter.date = date;
  if (f.supplierId && Types.ObjectId.isValid(f.supplierId)) filter.supplierId = new Types.ObjectId(f.supplierId);
  if (f.retour === "1") filter.isReturn = true;
  if (f.retour === "0") filter.isReturn = { $ne: true };
  const term = f.q?.trim();
  if (term) {
    const re = new RegExp(escapeRe(term), "i");
    filter.$or = [{ number: re }, { supplierName: re }, { supplierInvoice: re }, { "items.name": re }];
  }
  const size = 30;
  const total = await Purchase.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, sums] = await Promise.all([
    Purchase.find(filter).sort({ date: -1 }).skip((page - 1) * size).limit(size).lean(),
    Purchase.aggregate([{ $match: filter }, { $group: { _id: null, p: { $sum: { $ifNull: ["$profit", 0] } }, v: { $sum: { $cond: ["$isReturn", { $multiply: ["$paid", -1] }, "$paid"] } }, t: { $sum: { $cond: ["$isReturn", { $multiply: ["$total", -1] }, "$total"] } }, r: { $sum: { $cond: ["$isReturn", { $multiply: ["$remaining", -1] }, "$remaining"] } } } }]),
  ]);
  return {
    rows: docs.map((d) => ({
      id: String(d._id), number: d.number, date: d.date.toISOString(), supplierName: d.supplierName, supplierInvoice: d.supplierInvoice,
      total: d.total, paid: d.paid, remaining: d.remaining, count: d.items.length, isReturn: Boolean(d.isReturn), profit: d.profit ?? null,
    })),
    total, page, pages, sumTotal: sums[0]?.t ?? 0, sumPaid: sums[0]?.v ?? 0, sumProfit: sums[0]?.p ?? 0, sumRemaining: sums[0]?.r ?? 0,
  };
}

export async function getPurchase(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Purchase.findById(id).lean();
  if (!d) return null;
  return {
    id: String(d._id), number: d.number, date: d.date.toISOString(), supplierId: d.supplierId ? String(d.supplierId) : null,
    supplierName: d.supplierName, supplierInvoice: d.supplierInvoice, note: d.note, total: d.total,
    totalHT: d.totalHT ?? d.total - (d.stamp ?? 0) - (d.vatAmount ?? 0), vatRate: d.vatRate ?? 0, vatAmount: d.vatAmount ?? 0, stamp: d.stamp ?? 0,
    payMethod: asMethod(d.payMethod), isReturn: Boolean(d.isReturn),
    paid: d.paid, remaining: d.remaining,
    items: d.items.map((i) => ({ productId: String(i.productId), reference: i.reference ?? "", name: i.name ?? "", quantity: i.quantity, unitCost: i.unitCost, lineTotal: i.lineTotal })),
  };
}

/** Bon existant au format du formulaire (prix de vente et stock actuels des produits). */
export async function purchaseForEdit(id: string) {
  const p = await getPurchase(id);
  if (!p) return null;
  const prods = await Product.find({ _id: { $in: p.items.map((i) => new Types.ObjectId(i.productId)) } }, "sellingPrice quantity stockManagementEnabled barcodes").lean();
  const byId = new Map(prods.map((x) => [String(x._id), x]));
  return {
    ...p,
    lines: p.items.filter((i) => byId.has(i.productId)).map((i) => {
      const x = byId.get(i.productId)!;
      return { p: { productId: i.productId, reference: i.reference, name: i.name, purchasePrice: i.unitCost, sellingPrice: x.sellingPrice, quantity: x.quantity, stockTracked: x.stockManagementEnabled, barcode: x.barcodes?.[0] ?? "" }, quantity: i.quantity };
    }),
  };
}

/** Recherche produit pour les formulaires d'achat et de mouvement de stock. */
export async function searchProductsLite(q: string) {
  await connectDB();
  const term = q.trim().slice(0, 100);
  if (!term) return [];
  const byCode = await Product.findOne({ $or: [{ barcodes: { $in: codeVariants(term) } }, { packBarcode: { $in: codeVariants(term) } }] }, "reference name purchasePrice sellingPrice quantity stockManagementEnabled barcodes").lean();
  const docs = byCode ? [byCode] : await Product.find({ $or: [{ name: new RegExp(escapeRe(term), "i") }, { reference: new RegExp(escapeRe(term), "i") }] },
    "reference name purchasePrice sellingPrice quantity stockManagementEnabled barcodes").sort({ name: 1 }).limit(20).lean();
  return docs.map((d) => ({
    productId: String(d._id), reference: d.reference, name: d.name, purchasePrice: d.purchasePrice, sellingPrice: d.sellingPrice,
    quantity: d.quantity, stockTracked: d.stockManagementEnabled, barcode: d.barcodes?.[0] ?? "",
  }));
}
