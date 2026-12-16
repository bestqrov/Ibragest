import { NextResponse } from "next/server";
import type { Types } from "mongoose";
import { can, getCurrentUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { getSettings, printerFor } from "@/lib/settings";
import type { Snapshot, SnapProduct } from "@/lib/offlineTypes";
import { Family } from "@/models/Family";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";

export const dynamic = "force-dynamic";

type P = {
  _id: Types.ObjectId; reference: string; name: string; sellingPrice: number; purchasePrice: number; stockManagementEnabled: boolean;
  quantity: number; packQuantity?: number; packBarcode?: string; barcodes?: string[]; isFavorite?: boolean; familyId?: Types.ObjectId | null;
  tariffPrices?: { priceTypeId: Types.ObjectId; price: number }[];
};

/** Copie des articles, clients et réglages de la caisse, gardée par le navigateur pour vendre sans internet. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (!can(user, "accessCaisse")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  await connectDB();
  const withCost = can(user, "viewPurchasePrices");
  const [products, families, clients, settings] = await Promise.all([
    Product.find({}, "reference name sellingPrice purchasePrice stockManagementEnabled quantity packQuantity packBarcode barcodes isFavorite familyId tariffPrices").lean<P[]>(),
    Family.find({}, "name").lean(),
    Party.find({ kind: "client", active: true }, "name code balance creditLimit priceTypeId").sort({ name: 1 }).limit(5000).lean(),
    getSettings(),
  ]);
  const fam = new Map(families.map((f) => [String(f._id), f.name]));
  const pr = printerFor(settings, "ticket");
  const out: Snapshot = {
    at: new Date().toISOString(),
    products: products.map((p): SnapProduct => ({
      productId: String(p._id), reference: p.reference, name: p.name, unitPrice: p.sellingPrice,
      stockTracked: p.stockManagementEnabled, available: p.quantity, packQuantity: Math.max(1, p.packQuantity ?? 1),
      ...(p.tariffPrices?.length ? { tariffs: Object.fromEntries(p.tariffPrices.map((x) => [String(x.priceTypeId), x.price])) } : {}),
      ...(withCost ? { purchasePrice: p.purchasePrice } : {}),
      barcodes: p.barcodes ?? [], packBarcode: p.packBarcode ?? "", fav: Boolean(p.isFavorite), family: p.familyId ? fam.get(String(p.familyId)) ?? "" : "",
    })),
    clients: clients.map((c) => ({
      id: String(c._id), name: c.name, code: c.code, balance: c.balance ?? 0, creditLimit: c.creditLimit ?? 0, priceTypeId: c.priceTypeId ? String(c.priceTypeId) : null,
    })),
    settings,
    paper: pr.paper,
    copies: pr.copies,
  };
  return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
}
