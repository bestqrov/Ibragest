"use server";

import { can, requireSession } from "@/lib/auth";
import { saveProduct, type ProductErrors } from "@/lib/products";
import * as sales from "@/lib/sales";
import type { CartLineInput, CheckoutInput } from "@/lib/sales";

export async function searchAction(q: string) {
  await requireSession();
  return sales.searchPos(String(q));
}
export async function catalogAction(f: { q?: string; family?: string; fav?: boolean; sort?: string }) {
  const u = await requireSession();
  return sales.posCatalog({ q: String(f.q ?? ""), family: String(f.family ?? ""), fav: Boolean(f.fav), sort: String(f.sort ?? "name") }, can(u, "viewPurchasePrices"));
}
/** Nouvel article saisi directement dans le tableau de la vente. */
export async function quickProductAction(f: { name: string; quantity: string; purchasePrice: string; sellingPrice: string }):
  Promise<{ product: sales.PosProduct } | { errors: ProductErrors } | { error: "server" | "forbidden" }> {
  const u = await requireSession();
  if (!can(u, "manageProducts")) return { error: "forbidden" };
  const withCost = can(u, "viewPurchasePrices");
  try {
    const r = await saveProduct(null, {
      reference: "", name: String(f.name ?? ""), family: "",
      purchasePrice: withCost ? String(f.purchasePrice ?? "") : "", sellingPrice: String(f.sellingPrice ?? ""),
      stockManagementEnabled: true, quantity: String(f.quantity ?? ""), alertQuantity: "", isFavorite: false,
      weight: "", location: "", barcodes: [], packBarcode: "", packQuantity: "", components: [],
    });
    if ("errors" in r) return r;
    const product = await sales.posProduct(r.id, withCost);
    return product ? { product } : { error: "server" };
  } catch (e) {
    console.error("quickProduct", e instanceof Error ? e.message : e);
    return { error: "server" };
  }
}
export async function holdAction(lines: CartLineInput[], clientId: string | null, heldId: string | null) {
  const u = await requireSession();
  return sales.holdSale(u, lines, clientId, heldId);
}
export async function listHeldAction() {
  await requireSession();
  return sales.listHeld();
}
export async function openHeldAction(id: string) {
  await requireSession();
  return sales.openHeld(String(id));
}
export async function deleteHeldAction(id: string) {
  await requireSession();
  await sales.deleteHeld(String(id));
  return sales.listHeld();
}
export async function checkoutAction(input: Omit<CheckoutInput, "method">) {
  const u = await requireSession();
  try {
    // À la caisse, le règlement se fait uniquement en espèces.
    return await sales.checkout(u, { ...input, method: "cash" });
  } catch (e) {
    console.error("checkout", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}
