import "server-only";
import { codeVariants } from "./barcode";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { getSettings } from "./settings";
import { applyStock, InsufficientStockError } from "./stock";
import { isValidQty } from "./saleCalc";
import type { CurrentUser } from "./auth";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";

export type MoveError = "empty" | "invalidLine" | "reasonRequired" | "insufficientStock" | "notTracked";

/** Entrée ou sortie manuelle de stock (plusieurs produits, un motif commun). */
export async function manualMovement(user: CurrentUser, dir: "entry" | "exit", input: {
  reason: string; note: string; date: string; lines: { productId: string; quantity: number }[];
}): Promise<{ number: string } | { error: MoveError; products?: string[] }> {
  if (!input.lines.length || input.lines.length > 500) return { error: "empty" };
  if (input.lines.some((l) => !Types.ObjectId.isValid(l.productId) || !isValidQty(l.quantity))) return { error: "invalidLine" };
  const reason = input.reason.trim();
  if (!reason) return { error: "reasonRequired" };
  await connectDB();
  const tracked = await Product.countDocuments({ _id: { $in: input.lines.map((l) => l.productId) }, stockManagementEnabled: true });
  if (tracked !== new Set(input.lines.map((l) => l.productId)).size) return { error: "notTracked" };
  const settings = await getSettings();
  const date = input.date ? new Date(`${input.date}T12:00:00`) : new Date();
  let number = "";
  try {
    await mongoose.connection.transaction(async (session) => {
      number = await nextNumber(`stock-${dir}`, dir === "entry" ? "ES-" : "SS-", session);
      await applyStock(input.lines.map((l) => ({
        productId: new Types.ObjectId(l.productId), delta: dir === "entry" ? l.quantity : -l.quantity, type: dir,
        reason, note: input.note.trim(), docNumber: number,
      })), { session, allowNegative: dir === "entry" || settings.allowNegativeStock, userId: user.id, date: Number.isNaN(date.getTime()) ? new Date() : date });
    });
  } catch (e) {
    if (e instanceof InsufficientStockError) return { error: "insufficientStock", products: e.products };
    throw e;
  }
  return { number };
}

export async function listMovements(f: { type?: string; productId?: string; from?: string; to?: string; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (f.type && ["sale", "purchase", "entry", "exit"].includes(f.type)) filter.type = f.type;
  if (f.productId && Types.ObjectId.isValid(f.productId)) filter.productId = new Types.ObjectId(f.productId);
  const date: Record<string, Date> = {};
  if (f.from) date.$gte = new Date(`${f.from}T00:00:00`);
  if (f.to) date.$lte = new Date(`${f.to}T23:59:59.999`);
  if (Object.keys(date).length) filter.date = date;
  const size = 40;
  const total = await StockMovement.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const docs = await StockMovement.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * size).limit(size)
    .populate<{ productId: { name: string; reference: string } | null }>("productId", "name reference").lean();
  return {
    rows: docs.map((d) => ({
      id: String(d._id), date: d.date.toISOString(), type: d.type, product: d.productId?.name ?? "?", reference: d.productId?.reference ?? "",
      quantity: d.quantity, balanceAfter: d.balanceAfter ?? null, reason: d.reason, note: d.note, docNumber: d.docNumber,
    })),
    total, page, pages,
  };
}

export async function stockOverview(f: { q?: string; filter?: string; page?: number }) {
  await connectDB();
  const match: Record<string, unknown> = { stockManagementEnabled: true };
  const term = f.q?.trim();
  if (term) {
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.$or = [{ name: re }, { reference: re }, { barcodes: { $in: codeVariants(term) } }];
  }
  if (f.filter === "alert") match.$expr = { $lte: ["$quantity", "$alertQuantity"] };
  if (f.filter === "out") match.quantity = { $lte: 0 };
  const size = 40;
  const total = await Product.countDocuments(match);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, agg] = await Promise.all([
    Product.find(match, "reference name quantity alertQuantity purchasePrice sellingPrice").sort({ name: 1 }).skip((page - 1) * size).limit(size).lean(),
    Product.aggregate([
      { $match: { stockManagementEnabled: true } },
      { $group: {
        _id: null,
        cost: { $sum: { $multiply: [{ $max: ["$quantity", 0] }, "$purchasePrice"] } },
        retail: { $sum: { $multiply: [{ $max: ["$quantity", 0] }, "$sellingPrice"] } },
        alert: { $sum: { $cond: [{ $lte: ["$quantity", "$alertQuantity"] }, 1, 0] } },
        out: { $sum: { $cond: [{ $lte: ["$quantity", 0] }, 1, 0] } },
      } },
    ]),
  ]);
  return {
    rows: docs.map((d) => ({
      id: String(d._id), reference: d.reference, name: d.name, quantity: d.quantity, alertQuantity: d.alertQuantity,
      purchasePrice: d.purchasePrice, value: Math.round(Math.max(0, d.quantity) * d.purchasePrice),
    })),
    total, page, pages,
    valueCost: Math.round(agg[0]?.cost ?? 0), valueRetail: Math.round(agg[0]?.retail ?? 0), alertCount: agg[0]?.alert ?? 0, outCount: agg[0]?.out ?? 0,
  };
}

/**
 * Correction rapide depuis la caisse (clic droit sur un article) : nouveau prix de vente et/ou nouveau stock.
 * Le stock est ramené à la valeur saisie par une entrée ou une sortie tracée « Correction caisse ».
 */
export async function quickEditProduct(user: CurrentUser, id: string, input: { sellingPrice?: number; quantity?: number }):
  Promise<{ unitPrice: number; available: number } | { error: "notFound" | "invalid" | "notTracked" }> {
  if (!Types.ObjectId.isValid(id)) return { error: "notFound" };
  const { sellingPrice, quantity } = input;
  if (sellingPrice !== undefined && (!Number.isInteger(sellingPrice) || sellingPrice < 0)) return { error: "invalid" };
  if (quantity !== undefined && (!Number.isFinite(quantity) || Math.abs(quantity) > 1e6 || Math.round(quantity * 1000) !== quantity * 1000)) return { error: "invalid" };
  await connectDB();
  const p = await Product.findById(id, "sellingPrice quantity stockManagementEnabled").lean();
  if (!p) return { error: "notFound" };
  if (quantity !== undefined && !p.stockManagementEnabled) return { error: "notTracked" };
  await mongoose.connection.transaction(async (session) => {
    if (sellingPrice !== undefined && sellingPrice !== p.sellingPrice) await Product.updateOne({ _id: id }, { $set: { sellingPrice } }, { session });
    const delta = quantity === undefined ? 0 : Math.round((quantity - (p.quantity ?? 0)) * 1000) / 1000;
    if (delta) {
      const dir = delta > 0 ? "entry" : "exit";
      const number = await nextNumber(`stock-${dir}`, dir === "entry" ? "ES-" : "SS-", session);
      await applyStock([{ productId: new Types.ObjectId(id), delta, type: dir, reason: "Correction caisse", note: "", docNumber: number }],
        { session, allowNegative: true, userId: user.id });
    }
  });
  const after = await Product.findById(id, "sellingPrice quantity").lean();
  return { unitPrice: after?.sellingPrice ?? 0, available: after?.quantity ?? 0 };
}
