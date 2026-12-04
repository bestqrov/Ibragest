import "server-only";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { Party } from "@/models/Party";
import { PriceType } from "@/models/PriceType";
import { Product } from "@/models/Product";

export async function listPriceTypes() {
  await connectDB();
  return (await PriceType.find().sort({ name: 1 }).lean()).map((d) => ({ id: String(d._id), name: d.name }));
}

export async function createPriceType(name: string): Promise<{ id: string; name: string } | { error: "required" | "duplicate" }> {
  const n = name.trim().slice(0, 60);
  if (!n) return { error: "required" };
  await connectDB();
  if (await PriceType.exists({ name: n })) return { error: "duplicate" };
  const d = await PriceType.create({ name: n });
  return { id: String(d._id), name: d.name };
}

export async function renamePriceType(id: string, name: string): Promise<"ok" | "required" | "duplicate" | "notFound"> {
  const n = name.trim().slice(0, 60);
  if (!n) return "required";
  if (!Types.ObjectId.isValid(id)) return "notFound";
  await connectDB();
  if (await PriceType.exists({ name: n, _id: { $ne: id } })) return "duplicate";
  return (await PriceType.updateOne({ _id: id }, { $set: { name: n } })).matchedCount ? "ok" : "notFound";
}

/** Supprime le type, ses prix dans les produits et le détache des tiers. */
export async function deletePriceType(id: string) {
  if (!Types.ObjectId.isValid(id)) return false;
  await connectDB();
  const oid = new Types.ObjectId(id);
  await Promise.all([
    Product.updateMany({ "tariffPrices.priceTypeId": oid }, { $pull: { tariffPrices: { priceTypeId: oid } } }),
    Party.updateMany({ priceTypeId: oid }, { $set: { priceTypeId: null } }),
  ]);
  return (await PriceType.deleteOne({ _id: oid })).deletedCount === 1;
}

/** Prix d'un produit pour un type de tarif ; à défaut, le prix de vente. */
export function tariffPrice(p: { sellingPrice: number; tariffPrices?: { priceTypeId: unknown; price: number }[] | null }, priceTypeId: string | null | undefined) {
  if (!priceTypeId) return p.sellingPrice;
  return p.tariffPrices?.find((t) => String(t.priceTypeId) === priceTypeId)?.price ?? p.sellingPrice;
}
