import "server-only";
import { Types, type ClientSession } from "mongoose";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";

export class InsufficientStockError extends Error {
  constructor(public products: string[]) { super("insufficient stock"); }
}

export type StockChange = {
  productId: Types.ObjectId; delta: number; type: "sale" | "purchase" | "entry" | "exit";
  reason?: string; note?: string; saleId?: Types.ObjectId; purchaseId?: Types.ObjectId; docNumber?: string;
};

/**
 * Applique des variations de stock (uniquement pour les produits avec gestion de stock) et trace chaque mouvement.
 * Si allowNegative=false, refuse toute sortie qui rendrait le stock négatif (vérification atomique).
 * Lève InsufficientStockError (ce qui annule la transaction) si un produit n'a pas assez de stock.
 */
export async function applyStock(
  changes: StockChange[], opts: { session: ClientSession; allowNegative: boolean; userId: string; date?: Date },
): Promise<void> {
  const merged = new Map<string, StockChange>();
  for (const c of changes) {
    const k = String(c.productId);
    const prev = merged.get(k);
    merged.set(k, prev ? { ...prev, delta: prev.delta + c.delta } : { ...c });
  }
  const insufficient: string[] = [];
  const moves = [];
  for (const c of merged.values()) {
    if (c.delta === 0) continue;
    const filter: Record<string, unknown> = { _id: c.productId, stockManagementEnabled: true };
    if (!opts.allowNegative && c.delta < 0) filter.quantity = { $gte: -c.delta };
    const p = await Product.findOneAndUpdate(filter, { $inc: { quantity: c.delta } }, { session: opts.session, returnDocument: "after", projection: "name quantity" });
    if (!p) {
      const exists = await Product.findById(c.productId, "name stockManagementEnabled").session(opts.session).lean();
      if (exists?.stockManagementEnabled) insufficient.push(exists.name);
      continue; // produit sans gestion de stock : rien à faire
    }
    moves.push({
      productId: c.productId, type: c.type, quantity: c.delta, balanceAfter: p.quantity, reason: c.reason ?? "", note: c.note ?? "",
      saleId: c.saleId, purchaseId: c.purchaseId, docNumber: c.docNumber ?? "", date: opts.date ?? new Date(),
      createdBy: new Types.ObjectId(opts.userId),
    });
  }
  if (insufficient.length) throw new InsufficientStockError(insufficient);
  if (moves.length) await StockMovement.insertMany(moves, { session: opts.session });
}
