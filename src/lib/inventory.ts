import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { applyStock } from "./stock";
import type { CurrentUser } from "./auth";
import { Inventory } from "@/models/Inventory";
import { Product } from "@/models/Product";

export type InvLineInput = { productId: string; countedQty: number };
export type InvError = "empty" | "invalidLine" | "notFound" | "locked";

export async function listInventories(page = 1) {
  await connectDB();
  const size = 30;
  const total = await Inventory.countDocuments();
  const pages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(1, page), pages);
  const docs = await Inventory.find({}, "number date status lines note createdByName").sort({ date: -1 }).skip((p - 1) * size).limit(size).lean();
  return {
    rows: docs.map((d) => {
      const diff = d.lines.reduce((s, l) => s + (l.countedQty - l.systemQty), 0);
      const value = d.lines.reduce((s, l) => s + Math.round((l.countedQty - l.systemQty) * (l.unitCost ?? 0)), 0);
      return { id: String(d._id), number: d.number, date: d.date.toISOString(), status: d.status as "draft" | "validated", count: d.lines.length, diff, value, note: d.note, by: d.createdByName };
    }),
    total, page: p, pages,
  };
}

export async function getInventory(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Inventory.findById(id).lean();
  if (!d) return null;
  // Brouillon : le stock « système » affiché est celui du moment, pour un écart à jour.
  const live = d.status === "draft"
    ? new Map((await Product.find({ _id: { $in: d.lines.map((l) => l.productId) } }, "quantity purchasePrice").lean()).map((p) => [String(p._id), p]))
    : null;
  return {
    id: String(d._id), number: d.number, date: d.date.toISOString(), status: d.status as "draft" | "validated", note: d.note, by: d.createdByName,
    lines: d.lines.map((l) => {
      const p = live?.get(String(l.productId));
      return { productId: String(l.productId), reference: l.reference, name: l.name, systemQty: p ? p.quantity : l.systemQty, countedQty: l.countedQty, unitCost: p ? p.purchasePrice : l.unitCost ?? 0 };
    }),
  };
}
export type InventoryView = NonNullable<Awaited<ReturnType<typeof getInventory>>>;

export async function saveInventory(user: CurrentUser, id: string | null, input: { note: string; lines: InvLineInput[] }): Promise<{ id: string } | { error: InvError }> {
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 5000) return { error: "empty" };
  if (input.lines.some((l) => !Types.ObjectId.isValid(l.productId) || !Number.isFinite(l.countedQty) || l.countedQty < 0 || l.countedQty > 1e6)) return { error: "invalidLine" };
  await connectDB();
  const prods = await Product.find({ _id: { $in: input.lines.map((l) => l.productId) }, stockManagementEnabled: true }, "reference name quantity purchasePrice").lean();
  const byId = new Map(prods.map((p) => [String(p._id), p]));
  const seen = new Set<string>();
  const lines = [];
  for (const l of input.lines) {
    const p = byId.get(l.productId);
    if (!p || seen.has(l.productId)) continue;
    seen.add(l.productId);
    lines.push({ productId: p._id, reference: p.reference, name: p.name, systemQty: p.quantity, countedQty: l.countedQty, unitCost: p.purchasePrice });
  }
  if (!lines.length) return { error: "empty" };
  if (id) {
    const r = await Inventory.updateOne({ _id: id, status: "draft" }, { $set: { lines, note: input.note.trim() } });
    return r.matchedCount ? { id } : { error: "locked" };
  }
  const number = await nextNumber("inventory", "INV-", undefined, 5);
  const doc = await Inventory.create({ number, lines, note: input.note.trim(), createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username });
  return { id: String(doc._id) };
}

/** Validation : écart appliqué au stock (entrée si positif, sortie si négatif), motif « Inventaire ». */
export async function validateInventory(user: CurrentUser, id: string): Promise<{ ok: true } | { error: InvError }> {
  if (!Types.ObjectId.isValid(id)) return { error: "notFound" };
  await connectDB();
  let res: { ok: true } | { error: InvError } = { error: "locked" };
  await mongoose.connection.transaction(async (session) => {
    const inv = await Inventory.findOne({ _id: id, status: "draft" }).session(session);
    if (!inv) return;
    const prods = await Product.find({ _id: { $in: inv.lines.map((l) => l.productId) } }, "quantity purchasePrice").session(session).lean();
    const byId = new Map(prods.map((p) => [String(p._id), p]));
    const changes = [];
    for (const l of inv.lines) {
      const p = byId.get(String(l.productId));
      if (!p) continue;
      l.systemQty = p.quantity; l.unitCost = p.purchasePrice;
      const delta = Math.round((l.countedQty - p.quantity) * 1000) / 1000;
      if (delta) changes.push({ productId: l.productId, delta, type: (delta > 0 ? "entry" : "exit") as "entry" | "exit", reason: "Inventaire", docNumber: inv.number });
    }
    await applyStock(changes, { session, allowNegative: true, userId: user.id });
    inv.status = "validated"; inv.validatedAt = new Date();
    await inv.save({ session });
    res = { ok: true };
  });
  return res;
}

export async function deleteInventory(id: string) {
  await connectDB();
  await Inventory.deleteOne({ _id: id, status: "draft" });
}
