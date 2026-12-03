"use server";

import { can, requireSession } from "@/lib/auth";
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
export async function holdAction(lines: CartLineInput[], clientId: string | null, heldId: string | null) {
  const u = await requireSession();
  return sales.holdSale(u, lines, clientId, heldId);
}
export async function listHeldAction() {
  await requireSession();
  return sales.listHeld();
}
export async function openHeldAction(id: string) {
  const u = await requireSession();
  return sales.openHeld(String(id), can(u, "viewPurchasePrices"));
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
