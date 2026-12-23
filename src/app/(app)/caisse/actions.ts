"use server";

import { can, requireSession } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listPriceTypes } from "@/lib/priceTypes";
import { deleteProduct, getProduct, listFamilies, saveProduct } from "@/lib/products";
import * as sales from "@/lib/sales";
import type { CartLineInput, CheckoutInput } from "@/lib/sales";
import type { NewProductInput } from "./NewProduct";
import { quickEditProduct } from "@/lib/stockOps";

export async function searchAction(q: string) {
  await requireSession();
  return sales.searchPos(String(q));
}
export async function productExistsAction(q: string) {
  await requireSession();
  return sales.productExists(String(q));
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
/** Boutons « / » : bon validé précédent / suivant chargé dans la caisse ; end = plus de bon dans ce sens. */
export async function neighborSaleAction(currentId: string | null, dir: "prev" | "next") {
  const u = await requireSession();
  if (!u.permissions.cancelSales) return { error: "forbidden" as const };
  const id = await sales.neighborSaleId(currentId ? String(currentId) : null, dir === "next" ? "next" : "prev");
  const d = id ? await sales.openSaleForEdit(id, can(u, "viewPurchasePrices")) : null;
  return d ?? { error: "end" as const };
}

/** Pavé « N° » de la caisse : bon retrouvé par son numéro et chargé dans la caisse. */
export async function openSaleByNumberAction(q: string) {
  const u = await requireSession();
  if (!u.permissions.cancelSales) return { error: "forbidden" as const };
  const id = await sales.findSaleIdByNumber(String(q));
  const d = id ? await sales.openSaleForEdit(id, can(u, "viewPurchasePrices")) : null;
  return d ?? { error: "notFound" as const };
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
/** Code inconnu à la caisse : crée l'article avec son code-barres (droit « Créer / modifier les articles »). */
export async function createProductAction(input: NewProductInput & { moreBarcodes?: string[] }) {
  const u = await requireSession();
  if (!can(u, "manageProducts")) return { error: "forbidden" as const };
  const withCost = can(u, "viewPurchasePrices");
  const s = (v: unknown) => String(v ?? "").slice(0, 200);
  try {
    const r = await saveProduct(null, {
      reference: s(input.reference), name: s(input.name), family: s(input.family), purchasePrice: withCost ? s(input.purchasePrice) : "", sellingPrice: s(input.sellingPrice),
      stockManagementEnabled: true, quantity: s(input.quantity), alertQuantity: s(input.alertQuantity), isFavorite: false, soldByWeight: false, location: s(input.location),
      barcodes: [s(input.barcode), ...(Array.isArray(input.moreBarcodes) ? input.moreBarcodes.slice(0, 50).map(s) : [])], packBarcode: s(input.packBarcode), packQuantity: s(input.packQuantity), tariffPrices: {}, supplierId: s(input.supplierId), unit: "", vatRate: s(input.vatRate),
      packPrice: s(input.packPrice), cartonQuantity: "", signalDays: "", image: typeof input.image === "string" ? input.image : "", components: [],
    });
    if ("errors" in r) return { errors: r.errors };
    const product = await sales.posProduct(r.id, withCost);
    return product ? { product } : { error: "server" as const };
  } catch (e) {
    console.error("createProduct", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}
/** Données de la « Fiche Produit » ouverte depuis la caisse. */
export async function productSheetAction(id: string) {
  const u = await requireSession();
  if (!can(u, "manageProducts")) return null;
  const [product, families, suppliers, priceTypes] = await Promise.all([getProduct(String(id)), listFamilies(), partyOptions("supplier"), listPriceTypes()]);
  return product && { product, families, suppliers: suppliers.map(({ id, name }) => ({ id, name })), priceTypes };
}
export async function posProductAction(id: string) {
  const u = await requireSession();
  return sales.posProduct(String(id), can(u, "viewPurchasePrices"));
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

/** Clic droit sur un article de la caisse : « Supprimer » (après confirmation), droit « Créer / modifier les articles ». */
export async function deleteProductAction(id: string) {
  const u = await requireSession();
  if (!can(u, "manageProducts")) return "forbidden" as const;
  return deleteProduct(String(id));
}
