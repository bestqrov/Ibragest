"use server";

import { can, requireSession } from "@/lib/auth";
import * as sales from "@/lib/sales";
import type { CartLineInput, CheckoutInput } from "@/lib/sales";
import { quickEditProduct } from "@/lib/stockOps";

export async function searchAction(q: string) {
  await requireSession();
  return sales.searchPos(String(q));
}
export async function catalogAction(f: { q?: string; family?: string; fav?: boolean; sort?: string }) {
  const u = await requireSession();
  return sales.posCatalog({ q: String(f.q ?? ""), family: String(f.family ?? ""), fav: Boolean(f.fav), sort: String(f.sort ?? "name") }, can(u, "viewPurchasePrices"));
}
export async function holdAction(lines: CartLineInput[], clientId: string | null, heldId: string | null) {
  const u = await requireSession();
  return sales.holdSale(u, lines, clientId, heldId);
}
/** Ventes validées d'un client (mêmes droits que la page Ventes). */
export async function clientSalesAction(clientId: string, page: number) {
  await requireSession();
  if (!/^[a-f\d]{24}$/i.test(String(clientId))) return { rows: [], page: 1, pages: 1 };
  const r = await sales.listSales({ clientId: String(clientId), page: Number(page) || 1 });
  return { rows: r.rows, page: r.page, pages: r.pages };
}
export async function listHeldAction() {
  await requireSession();
  return sales.listHeld();
}
export async function openHeldAction(id: string) {
  const u = await requireSession();
  return sales.openHeld(String(id), can(u, "viewPurchasePrices"));
}
export async function openSaleAction(id: string) {
  const u = await requireSession();
  if (!u.permissions.cancelSales) return null;
  return sales.openSaleForEdit(String(id), can(u, "viewPurchasePrices"));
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
/** Clic droit sur un article : nouveau prix (droit « Créer / modifier les articles ») ou nouveau stock (droit « Entrées / sorties »). */
export async function quickEditAction(id: string, input: { sellingPrice?: number; quantity?: number }) {
  const u = await requireSession();
  if (input.sellingPrice !== undefined && !can(u, "manageProducts")) return { error: "forbidden" as const };
  if (input.quantity !== undefined && !can(u, "manageStock")) return { error: "forbidden" as const };
  return quickEditProduct(u, String(id), {
    sellingPrice: input.sellingPrice === undefined ? undefined : Number(input.sellingPrice),
    quantity: input.quantity === undefined ? undefined : Number(input.quantity),
  });
}
