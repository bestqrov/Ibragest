import "server-only";
import mongoose, { Types } from "mongoose";
import { connectDB } from "./db";
import { nextNumber } from "./counter";
import { getSettings } from "./settings";
import { applyStock, InsufficientStockError } from "./stock";
import { grossTotal, isValidQty, lineTotal, saleTotal } from "./saleCalc";
import type { CurrentUser } from "./auth";
import { Party } from "@/models/Party";
import { Product } from "@/models/Product";
import { Sale } from "@/models/Sale";

import { PAY_METHODS, type PayMethod } from "./payMethods";
import { tariffPrice } from "./priceTypes";
export { PAY_METHODS, type PayMethod };

export type PosProduct = {
  productId: string; reference: string; name: string; unitPrice: number; stockTracked: boolean; available: number;
  packQuantity: number; purchasePrice?: number;
  /** Prix par type de tarif (id du type → centimes). */
  tariffs?: Record<string, number>;
  /** Présent si l'article a une photo : version (date de modification) pour /api/products/[id]/image?v=… */
  img?: string;
};
/** productId vide = produit additionnel : il n'existe que dans la vente ou le bon en attente (ni catalogue, ni stock). */
export type CartLineInput = {
  productId: string; quantity: number; unitPrice: number; discount?: number; name?: string; unitCost?: number;
  /** Article repris au client (quantité toujours positive ici) : bon état = remis en stock, abîmé = non. Absent = article vendu. */
  ret?: "good" | "damaged";
};
export type HeldSummary = { id: string; date: string; total: number; count: number; clientName: string; by: string };
export type SaleError =
  | "empty" | "invalidLine" | "productNotFound" | "insufficientPayment" | "invalidPayment"
  | "forbidden" | "clientRequired" | "overLimit" | "clientNotFound" | "priceLocked" | "insufficientStock" | "notFound" | "alreadyCancelled" | "server";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
type ProductLean = {
  _id: Types.ObjectId; reference: string; name: string; sellingPrice: number; purchasePrice: number;
  stockManagementEnabled: boolean; quantity: number; packQuantity?: number; packBarcode?: string;
  tariffPrices?: { priceTypeId: Types.ObjectId; price: number }[];
  hasImg?: boolean; updatedAt?: Date;
};
/** La photo elle-même n'est jamais chargée ici (lourde) : seulement « a une photo ? ». */
const FIELDS = {
  reference: 1, name: 1, sellingPrice: 1, purchasePrice: 1, stockManagementEnabled: 1, quantity: 1, packQuantity: 1, packBarcode: 1, tariffPrices: 1, updatedAt: 1,
  hasImg: { $gt: [{ $strLenCP: { $ifNull: ["$image", ""] } }, 0] },
};
const toPos = (p: ProductLean): PosProduct => ({
  productId: String(p._id), reference: p.reference, name: p.name, unitPrice: p.sellingPrice,
  stockTracked: p.stockManagementEnabled, available: p.quantity, packQuantity: Math.max(1, p.packQuantity ?? 1),
  ...(p.tariffPrices?.length ? { tariffs: Object.fromEntries(p.tariffPrices.map((x) => [String(x.priceTypeId), x.price])) } : {}),
  ...(p.hasImg ? { img: String(p.updatedAt?.getTime() ?? 0) } : {}),
});

/** Liste des articles de la caisse (colonne de gauche) : recherche, famille, favoris, tri. */
export async function posCatalog(f: { q?: string; family?: string; fav?: boolean; sort?: string }, withCost: boolean): Promise<PosProduct[]> {
  await connectDB();
  const filter: Record<string, unknown> = {};
  const term = f.q?.trim().slice(0, 100);
  if (term) {
    const re = new RegExp(escapeRe(term), "i");
    filter.$or = [{ name: re }, { reference: re }, { barcodes: term }];
  }
  if (f.fav) filter.isFavorite = true;
  if (f.family) {
    const { Family } = await import("@/models/Family");
    const fam = await Family.findOne({ name: f.family }, "_id").lean();
    filter.familyId = fam?._id ?? null;
  }
  const sort: Record<string, 1 | -1> = f.sort === "reference" ? { reference: 1 } : f.sort === "price" ? { sellingPrice: 1 } : f.sort === "stock" ? { quantity: -1 } : { name: 1 };
  const docs = await Product.find(filter, FIELDS).sort(sort).collation({ locale: "fr", strength: 1 }).limit(300).lean<ProductLean[]>();
  return docs.map((p) => ({ ...toPos(p), ...(withCost ? { purchasePrice: p.purchasePrice } : {}) }));
}

/** Code-barres exact (unité ou colis) d'abord ; sinon recherche par nom / référence. */
export async function searchPos(q: string): Promise<{ exact: PosProduct | null; exactQty: number; results: PosProduct[] }> {
  await connectDB();
  const term = q.trim().slice(0, 100);
  if (!term) return { exact: null, exactQty: 1, results: [] };
  const byCode = await Product.findOne({ $or: [{ barcodes: term }, { packBarcode: term }] }, FIELDS).collation({ locale: "fr", strength: 2 }).lean<ProductLean>();
  if (byCode) {
    const qty = byCode.packBarcode?.toLowerCase() === term.toLowerCase() ? Math.max(1, byCode.packQuantity ?? 1) : 1;
    return { exact: toPos(byCode), exactQty: qty, results: [toPos(byCode)] };
  }
  const re = new RegExp(escapeRe(term), "i");
  const list = await Product.find({ $or: [{ name: re }, { reference: re }] }, FIELDS).sort({ name: 1 }).collation({ locale: "fr", strength: 1 }).limit(40).lean<ProductLean[]>();
  return { exact: null, exactQty: 1, results: list.map(toPos) };
}

/**
 * Un article commence-t-il par le texte en cours de frappe ? (nom, référence ou code-barres)
 * « Commence par » et non « contient » : avec des milliers d'articles, chaque lettre se trouve toujours quelque part.
 * Les guillemets d'un ancien export CSV au début du nom sont ignorés.
 */
export async function productExists(q: string): Promise<boolean> {
  const term = q.trim().slice(0, 100);
  if (!term) return true;
  await connectDB();
  const t = escapeRe(term), start = new RegExp(`^${t}`);
  return Boolean(await Product.exists({ $or: [{ barcodes: start }, { packBarcode: start }, { reference: new RegExp(`^${t}`, "i") }, { name: new RegExp(`^["'\\s]*${t}`, "i") }] }));
}

export async function posProduct(id: string, withCost: boolean): Promise<PosProduct | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const p = await Product.findById(id, FIELDS).lean<ProductLean>();
  return p ? { ...toPos(p), ...(withCost ? { purchasePrice: p.purchasePrice } : {}) } : null;
}

export async function favoritesPos(): Promise<PosProduct[]> {
  await connectDB();
  return (await Product.find({ isFavorite: true }, FIELDS).sort({ name: 1 }).collation({ locale: "fr", strength: 1 }).limit(80).lean<ProductLean[]>()).map(toPos);
}

/**
 * lenient = vente faite hors ligne, envoyée après coup : elle a déjà eu lieu au comptoir.
 * Les contrôles de prix ont été faits par la caisse avec les données du moment ; un article supprimé
 * entre-temps devient une ligne libre au lieu de bloquer l'envoi.
 */
async function buildItems(user: CurrentUser, lines: CartLineInput[], heldId: string | null, session?: mongoose.ClientSession, priceTypeId?: string | null, lenient = false) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 500) return { error: "empty" as const };
  for (const l of lines) {
    if ((l.productId !== "" && !Types.ObjectId.isValid(l.productId)) || !isValidQty(l.quantity) || !Number.isInteger(l.unitPrice) || l.unitPrice < 0 || l.unitPrice > 1e10)
      return { error: "invalidLine" as const };
    if (l.ret !== undefined && l.ret !== "good" && l.ret !== "damaged") return { error: "invalidLine" as const };
    const d = l.discount ?? 0;
    if (!Number.isInteger(d) || d < 0 || d > grossTotal(l)) return { error: "invalidLine" as const };
    if (!l.productId) {
      const cost = l.unitCost ?? 0;
      if (typeof l.name !== "string" || !l.name.trim() || l.name.length > 200 || !Number.isInteger(cost) || cost < 0 || cost > 1e10) return { error: "invalidLine" as const };
    }
  }
  const ids = [...new Set(lines.filter((l) => l.productId).map((l) => l.productId))].map((id) => new Types.ObjectId(id));
  const products = await Product.find({ _id: { $in: ids } }, FIELDS).session(session ?? null).lean<ProductLean[]>();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  // Sans la permission « articles », seuls les produits additionnels déjà présents dans le bon en attente sont acceptés.
  const heldDoc = !user.permissions.manageProducts && lines.some((l) => !l.productId) && heldId && Types.ObjectId.isValid(heldId)
    ? await Sale.findOne({ _id: heldId, status: "held" }, "items").session(session ?? null).lean() : null;
  const items: SaleItem[] = [];
  // Retour : quantité et montant négatifs (les statistiques et le stock se corrigent naturellement).
  const push = (l: CartLineInput, i: Omit<SaleItem, "condition">) => items.push(l.ret ? { ...i, quantity: -i.quantity, lineTotal: -i.lineTotal, condition: l.ret } : { ...i, condition: "" });
  for (const l of lines) {
    const p = l.productId ? byId.get(l.productId) : undefined;
    if (!l.productId || (lenient && !p)) {
      const name = (l.name ?? "").trim().slice(0, 200) || "Article supprimé", discount = l.discount ?? 0;
      const known = heldDoc?.items.find((i) => !i.productId && i.name === name && i.unitPrice === l.unitPrice);
      if (!lenient && ((!user.permissions.manageProducts && !known) || (discount > 0 && !user.permissions.giveDiscount))) return { error: "priceLocked" as const };
      const cost = l.productId ? 0 : l.unitCost ?? 0;
      push(l, {
        productId: null, reference: "", name, quantity: l.quantity, unitPrice: l.unitPrice, discount,
        unitCost: known ? known.unitCost ?? 0 : cost, lineTotal: lineTotal({ ...l, discount }),
      });
      continue;
    }
    if (!p) return { error: "productNotFound" as const };
    const discount = l.discount ?? 0;
    // Désignation modifiée sur la ligne (droit « modifier le prix »).
    const name = typeof l.name === "string" && l.name.trim() ? l.name.trim().slice(0, 200) : p.name;
    if (!lenient && name !== p.name && !user.permissions.editPrice) return { error: "priceLocked" as const };
    // Prix autorisé sans permission : prix du type de tarif du client, sinon prix de vente.
    if (!lenient && ((l.unitPrice !== tariffPrice(p, priceTypeId) && !user.permissions.editPrice) || (discount > 0 && !user.permissions.giveDiscount))) return { error: "priceLocked" as const };
    push(l, {
      productId: p._id, reference: p.reference, name, quantity: l.quantity,
      unitPrice: l.unitPrice, discount, unitCost: p.purchasePrice ?? 0, lineTotal: lineTotal({ ...l, discount }),
    });
  }
  return { items };
}

type SaleItem = {
  productId: Types.ObjectId | null; reference: string; name: string; quantity: number; unitPrice: number; discount: number;
  unitCost: number; lineTotal: number; condition: "" | "good" | "damaged";
};

/** Mouvements inverses d'un bon (modification, annulation). Un retour abîmé n'était pas entré en stock : rien à reprendre. */
const undoStock = (s: { _id: Types.ObjectId; saleNumber?: string | null; items: { productId?: Types.ObjectId | null; quantity: number; condition?: string | null }[] }, reason: string) =>
  s.items.flatMap((i) => i.productId && i.condition !== "damaged"
    ? [{ productId: i.productId, delta: i.quantity, type: "entry" as const, reason, saleId: s._id, docNumber: s.saleNumber ?? "" }] : []);

async function resolveClient(clientId: string | null | undefined, session?: mongoose.ClientSession) {
  if (!clientId) return null;
  if (!Types.ObjectId.isValid(clientId)) return undefined;
  const c = await Party.findOne({ _id: clientId, kind: "client" }, "name balance creditLimit priceTypeId loyalty loyaltyProgress").session(session ?? null).lean();
  return c ?? undefined;
}

/** Enregistre (ou met à jour) un bon en attente. Le stock n'est pas touché. */
export async function holdSale(user: CurrentUser, lines: CartLineInput[], clientId: string | null, heldId: string | null) {
  await connectDB();
  const client = await resolveClient(clientId);
  if (client === undefined) return { error: "clientNotFound" as const };
  const built = await buildItems(user, lines, heldId, undefined, client?.priceTypeId ? String(client.priceTypeId) : null);
  if ("error" in built) return { error: built.error! };
  const data = {
    status: "held" as const, items: built.items, total: saleTotal(built.items), date: new Date(),
    clientId: client?._id ?? null, clientName: client?.name ?? "",
    createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username,
  };
  if (heldId && Types.ObjectId.isValid(heldId)) {
    const r = await Sale.findOneAndUpdate({ _id: heldId, status: "held" }, data);
    if (r) return { id: heldId };
  }
  const doc = await Sale.create(data);
  return { id: String(doc._id) };
}

export async function listHeld(): Promise<HeldSummary[]> {
  await connectDB();
  const docs = await Sale.find({ status: "held" }).sort({ date: -1 }).limit(100).lean();
  return docs.map((d) => ({
    id: String(d._id), date: d.date.toISOString(), total: d.total, count: d.items.length, clientName: d.clientName ?? "", by: d.createdByName ?? "",
  }));
}

/** Ouvre un bon en attente. Il reste dans la liste jusqu'à la validation de la vente (pas de perte si la page est fermée). */
export async function openHeld(id: string, withCost: boolean) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Sale.findOne({ _id: id, status: "held" }).lean();
  if (!d) return null;
  return { id, ...(await toCartLines(d, withCost)) };
}

/**
 * Bon validé retrouvé par son numéro, comme tapé au pavé de la caisse : « T-000018 » ou seulement « 18 ».
 * Chiffres seuls : le bon de la caisse (T-) d'abord, sinon celui repris de Gesfots (G-).
 */
export async function findSaleIdByNumber(q: string): Promise<string | null> {
  const term = q.trim().slice(0, 30);
  if (!term) return null;
  await connectDB();
  const base = { status: "completed" as const, kind: "sale" as const };
  const exact = await Sale.findOne({ ...base, saleNumber: new RegExp(`^${escapeRe(term)}$`, "i") }, { _id: 1 }).lean();
  if (exact) return String(exact._id);
  if (!/^\d+$/.test(term)) return null;
  const n = term.replace(/^0+/, "") || "0";
  const found = await Sale.find({ ...base, saleNumber: new RegExp(`^[A-Za-z]*-?0*${n}$`) }, { saleNumber: 1 }).limit(10).lean();
  const best = found.find((d) => d.saleNumber?.startsWith("T-")) ?? found.find((d) => d.saleNumber?.startsWith("G-")) ?? found[0];
  return best ? String(best._id) : null;
}

/**
 * Boutons « et » de la caisse : bon validé avant / après celui affiché (dans l'ordre de validation).
 * Sans bon affiché, « prev » donne le dernier bon passé. null = plus rien dans ce sens.
 */
export async function neighborSaleId(currentId: string | null, dir: "prev" | "next"): Promise<string | null> {
  await connectDB();
  const base = { status: "completed" as const, kind: "sale" as const };
  const cur = currentId && Types.ObjectId.isValid(currentId) ? await Sale.findById(currentId, { date: 1 }).lean() : null;
  if (!cur && dir === "next") return null;
  const filter = !cur ? base : dir === "prev"
    ? { ...base, $or: [{ date: { $lt: cur.date } }, { date: cur.date, _id: { $lt: cur._id } }] }
    : { ...base, $or: [{ date: { $gt: cur.date } }, { date: cur.date, _id: { $gt: cur._id } }] };
  const s = dir === "prev" ? -1 : 1;
  const d = await Sale.findOne(filter, { _id: 1 }).sort({ date: s, _id: s }).lean();
  return d ? String(d._id) : null;
}

/** Charge un bon validé (vente) dans la caisse pour le modifier. */
export async function openSaleForEdit(id: string, withCost: boolean) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Sale.findOne({ _id: id, status: "completed", kind: "sale" }).lean();
  if (!d) return null;
  return { id, saleNumber: d.saleNumber ?? "", versement: d.payment?.versement ?? 0, ...(await toCartLines(d, withCost)) };
}

type SaleLean = { items: { productId?: Types.ObjectId | null; name: string; quantity: number; unitPrice: number; discount?: number | null; unitCost?: number | null; condition?: string | null }[]; clientId?: Types.ObjectId | null; clientName?: string | null };
async function toCartLines(d: SaleLean, withCost: boolean) {
  const prods = await Product.find({ _id: { $in: d.items.flatMap((i) => i.productId ?? []) } }, FIELDS).lean<ProductLean[]>();
  const byId = new Map(prods.map((p) => [String(p._id), p]));
  const lines = d.items
    .filter((i) => !i.productId || byId.has(String(i.productId)))
    .map((i) => ({
      ...(i.productId ? toPos(byId.get(String(i.productId))!) : {
        productId: "", reference: "", name: i.name, stockTracked: false, available: 0, packQuantity: 1,
        ...(withCost ? { purchasePrice: i.unitCost ?? 0 } : {}),
      }),
      name: i.name, quantity: Math.abs(i.quantity), unitPrice: i.unitPrice, discount: i.discount ?? 0,
      ...(i.quantity < 0 ? { ret: true, damaged: i.condition === "damaged" } : {}),
    }));
  return { lines, client: d.clientId ? { id: String(d.clientId), name: d.clientName ?? "" } : null };
}

export async function deleteHeld(id: string) {
  if (!Types.ObjectId.isValid(id)) return;
  await connectDB();
  await Sale.deleteOne({ _id: id, status: "held" });
}

export type CheckoutInput = {
  lines: CartLineInput[]; versement: number; method: PayMethod; clientId: string | null; heldId: string | null; key: string;
  mode?: "sale" | "return";
  editId?: string | null; // bon validé à modifier : même numéro, stock et solde recalculés
};
export type CheckoutResult = { id: string; saleNumber: string; total: number; rendu: number; reste: number } | { error: SaleError; products?: string[] };

/** Vente faite hors ligne : date réelle de la vente et numéro provisoire imprimé sur le ticket (gardé dans la note). */
export type OfflineSale = { date: Date; no: string };

export async function checkout(user: CurrentUser, input: CheckoutInput, offline?: OfflineSale): Promise<CheckoutResult> {
  const { versement, method, clientId, heldId, key } = input;
  if (!Array.isArray(input.lines)) return { error: "empty" };
  // Bon entièrement en retour : chaque ligne est un retour, en bon état sauf choix contraire.
  const lines = input.mode === "return" ? input.lines.map((l) => ({ ...l, ret: l.ret ?? ("good" as const) })) : input.lines;
  if (!Number.isInteger(versement) || versement < 0 || versement > 1e11) return { error: "invalidPayment" };
  if (!PAY_METHODS.includes(method)) return { error: "invalidPayment" };
  if (!/^[\w-]{8,64}$/.test(key)) return { error: "invalidPayment" };
  await connectDB();

  const existing = await Sale.findOne({ idempotencyKey: key }).lean();
  if (existing) return {
    id: String(existing._id), saleNumber: existing.saleNumber!, total: existing.total,
    rendu: existing.payment?.rendu ?? 0, reste: existing.payment?.reste ?? 0,
  };

  if (!user.permissions.accessCaisse || (lines.some((l) => l.ret) && !user.permissions.makeReturn)) return { error: "forbidden" };
  const editId = input.editId && Types.ObjectId.isValid(input.editId) ? input.editId : null;
  if (input.editId && (!editId || input.mode === "return" || !user.permissions.cancelSales)) return { error: "forbidden" };
  const settings = await getSettings();
  let result: CheckoutResult = { error: "server" };
  try {
    await mongoose.connection.transaction(async (session) => {
      // Modification : on annule d'abord les effets de l'ancien bon (stock + solde client).
      let orig: { _id: Types.ObjectId; saleNumber?: string | null; date: Date } | null = null;
      if (editId) {
        const o = await Sale.findOne({ _id: editId, status: "completed", kind: "sale" }).session(session).lean();
        if (!o) { result = { error: "notFound" }; return; }
        orig = o;
        await applyStock(undoStock(o, "Modification vente"), { session, allowNegative: true, userId: user.id });
        const r0 = o.payment?.reste ?? 0;
        if (r0 !== 0 && o.clientId) await Party.updateOne({ _id: o.clientId }, { $inc: { balance: -r0 } }, { session });
      }
      let client = await resolveClient(clientId, session);
      // Hors ligne : client supprimé entre-temps = vente comptoir (refusée plus bas s'il reste un crédit).
      if (client === undefined && offline) client = null;
      if (client === undefined) { result = { error: "clientNotFound" }; return; }
      const built = await buildItems(user, lines, offline ? null : heldId, session, client?.priceTypeId ? String(client.priceTypeId) : null, Boolean(offline));
      if ("error" in built) { result = { error: built.error! }; return; }

      const isReturn = input.mode === "return";
      // Retour abîmé : la marchandise est perdue, son coût ne revient donc pas dans le bénéfice.
      const items = built.items.map((i) => (i.condition === "damaged" ? { ...i, unitCost: 0 } : i));
      const total = saleTotal(items);
      let paid: number, rendu: number, reste: number, versed: number;
      if (isReturn || total < 0) {
        // Retours plus grands que la vente. Avec client : le montant est déduit de son compte. Sans client : remboursement en caisse.
        versed = 0; rendu = isReturn || client ? 0 : -total;
        paid = client ? 0 : total;
        reste = client ? total : 0;
      } else {
        versed = versement;
        paid = Math.min(versement, total);
        rendu = Math.max(0, versement - total);
        reste = total - paid;
        if (reste > 0 && !client) { result = { error: "clientRequired" }; return; }
        // Hors ligne, la limite a été vérifiée par la caisse avec le solde connu : la vente est déjà faite.
        if (!offline && reste > 0 && client?.creditLimit && (client.balance ?? 0) + reste > client.creditLimit) { result = { error: "overLimit" }; return; }
      }

      const saleNumber = orig ? orig.saleNumber! : await nextNumber(isReturn ? "return" : "sale", isReturn ? "R-" : "T-", session);
      const data = {
        status: "completed" as const, kind: (isReturn ? "return" : "sale") as "return" | "sale", saleNumber, items, total,
        clientId: client?._id ?? null, clientName: client?.name ?? "",
        payment: { versement: versed, paid, rendu, reste, method }, idempotencyKey: key,
        ...(offline ? { note: `Vente hors ligne ${offline.no}` } : {}),
      };
      const date = offline?.date ?? new Date();
      const sale = orig
        ? (await Sale.findOneAndUpdate({ _id: orig._id }, { $set: data }, { session, new: true }))!
        : (await Sale.create([{ ...data, date, createdBy: new Types.ObjectId(user.id), createdByName: user.fullName || user.username }], { session }))[0];

      const move = (i: SaleItem, type: "entry" | "sale", reason: string) =>
        (i.productId ? [{ productId: i.productId, delta: -i.quantity, type, reason, saleId: sale._id, docNumber: saleNumber }] : []);
      // Les retours d'abord (deux mouvements distincts dans l'historique) : un article repris en bon état peut repartir dans le même bon.
      await applyStock(items.filter((i) => i.quantity < 0 && i.condition !== "damaged").flatMap((i) => move(i, "entry", "Retour client")), { session, allowNegative: true, userId: user.id, date });
      // Hors ligne, la marchandise est déjà sortie : le stock peut passer en négatif.
      await applyStock(items.filter((i) => i.quantity > 0).flatMap((i) => move(i, "sale", "")), { session, allowNegative: settings.allowNegativeStock || Boolean(offline), userId: user.id, date });
      if (reste !== 0 && client) await Party.updateOne({ _id: client._id }, { $inc: { balance: reste } }, { session });
      if (!orig && client?.loyalty && !isReturn && total > 0 && settings.loyaltyThreshold > 0 && settings.loyaltyBonus > 0) {
        const cumul = (client.loyaltyProgress ?? 0) + total;
        const n = Math.floor(cumul / settings.loyaltyThreshold);
        await Party.updateOne({ _id: client._id }, { $set: { loyaltyProgress: cumul % settings.loyaltyThreshold }, $inc: { loyaltyAvailable: n * settings.loyaltyBonus } }, { session });
      }
      if (heldId && Types.ObjectId.isValid(heldId)) await Sale.deleteOne({ _id: heldId, status: "held" }, { session });
      result = { id: String(sale._id), saleNumber, total, rendu, reste };
    });
  } catch (e) {
    if (e instanceof InsufficientStockError) return { error: "insufficientStock", products: e.products };
    throw e;
  }
  return result;
}

/** Annulation (admin) : la vente reste dans l'historique, le stock et le solde client sont rétablis. */
export async function cancelSale(user: CurrentUser, id: string): Promise<{ ok: true } | { error: SaleError }> {
  if (!Types.ObjectId.isValid(id)) return { error: "notFound" };
  await connectDB();
  let out: { ok: true } | { error: SaleError } = { error: "notFound" };
  await mongoose.connection.transaction(async (session) => {
    const s = await Sale.findOneAndUpdate(
      { _id: id, status: "completed" },
      { $set: { status: "cancelled", cancelledAt: new Date(), cancelledBy: new Types.ObjectId(user.id) } },
      { session },
    ).lean();
    if (!s) {
      const exists = await Sale.exists({ _id: id, status: "cancelled" }).session(session);
      out = { error: exists ? "alreadyCancelled" : "notFound" };
      return;
    }
    await applyStock(undoStock(s, "Annulation vente"), { session, allowNegative: true, userId: user.id });
    const reste = s.payment?.reste ?? 0;
    if (reste !== 0 && s.clientId) await Party.updateOne({ _id: s.clientId }, { $inc: { balance: -reste } }, { session });
    out = { ok: true };
  });
  return out;
}

export type SaleRow = {
  id: string; saleNumber: string; date: string; clientName: string; total: number; paid: number; reste: number;
  method: string; status: string; by: string; count: number; isReturn: boolean;
  /** Bon de vente contenant aussi des articles repris. */
  withReturn: boolean;
};

export async function listSales(f: { q?: string; from?: string; to?: string; status?: string; clientId?: string; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = { status: f.status === "cancelled" ? "cancelled" : f.status === "all" ? { $in: ["completed", "cancelled"] } : "completed" };
  const date: Record<string, Date> = {};
  if (f.from) date.$gte = new Date(`${f.from}T00:00:00`);
  if (f.to) date.$lte = new Date(`${f.to}T23:59:59.999`);
  if (Object.keys(date).length) filter.date = date;
  if (f.clientId && Types.ObjectId.isValid(f.clientId)) filter.clientId = new Types.ObjectId(f.clientId);
  const term = f.q?.trim();
  if (term) {
    const re = new RegExp(escapeRe(term), "i");
    // La note contient le numéro provisoire (HL-…) des ventes faites hors ligne.
    filter.$or = [{ saleNumber: re }, { clientName: re }, { "items.name": re }, { note: re }];
  }
  const size = 30;
  const total = await Sale.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);
  const [docs, sums] = await Promise.all([
    Sale.find(filter).sort({ date: -1 }).skip((page - 1) * size).limit(size).lean(),
    Sale.aggregate([{ $match: filter }, { $group: { _id: null, total: { $sum: "$total" }, reste: { $sum: "$payment.reste" } } }]),
  ]);
  const rows: SaleRow[] = docs.map((d) => ({
    id: String(d._id), saleNumber: d.saleNumber ?? "", date: d.date.toISOString(), clientName: d.clientName ?? "",
    total: d.total, paid: d.payment?.paid ?? 0, reste: d.payment?.reste ?? 0, method: d.payment?.method ?? "cash",
    status: d.status, by: d.createdByName ?? "", count: d.items.length, isReturn: d.kind === "return",
    withReturn: d.kind !== "return" && d.items.some((i) => i.quantity < 0),
  }));
  return { rows, total, page, pages, sumTotal: sums[0]?.total ?? 0, sumReste: sums[0]?.reste ?? 0 };
}

/** Numéro de facture séquentiel par année (F2026-0001), attribué une seule fois à la première impression. */
export async function ensureInvoiceNumber(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const s = await Sale.findOne({ _id: id, status: "completed" }, "invoiceNumber date kind total").lean();
  if (!s) return null;
  if (s.invoiceNumber) return s.invoiceNumber;
  const year = s.date.getFullYear();
  const isReturn = s.kind === "return" || s.total < 0; // en faveur du client : facture d'avoir
  const num = await nextNumber(`${isReturn ? "avoir" : "invoice"}-${year}`, `${isReturn ? "AV" : "F"}${year}-`, undefined, 4);
  const r = await Sale.findOneAndUpdate({ _id: id, invoiceNumber: { $exists: false } }, { $set: { invoiceNumber: num } }, { returnDocument: "after" }).lean();
  return r?.invoiceNumber ?? (await Sale.findById(id, "invoiceNumber").lean())?.invoiceNumber ?? null;
}

/** Ligne imprimée. quantity < 0 = article repris ; condition = son état (bon état / abîmé). */
export type DocItem = { reference: string; name: string; quantity: number; unitPrice: number; discount: number; lineTotal: number; condition?: string };

export async function getSale(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Sale.findOne({ _id: id, status: { $in: ["completed", "cancelled"] } }).lean();
  if (!d) return null;
  return {
    id: String(d._id), saleNumber: d.saleNumber ?? "", date: d.date.toISOString(), status: d.status, isReturn: d.kind === "return",
    clientId: d.clientId ? String(d.clientId) : null, clientName: d.clientName ?? "", by: d.createdByName ?? "",
    items: d.items.map((i): DocItem => ({ reference: i.reference, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount ?? 0, lineTotal: i.lineTotal, condition: i.condition ?? "" })),
    total: d.total, payment: {
      versement: d.payment?.versement ?? 0, paid: d.payment?.paid ?? 0, rendu: d.payment?.rendu ?? 0,
      reste: d.payment?.reste ?? 0, method: d.payment?.method ?? "cash",
    },
  };
}
