import "server-only";
import { codeVariants } from "./barcode";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { parseMoney } from "./money";
import { Family } from "@/models/Family";
import { Party } from "@/models/Party";
import { PriceType } from "@/models/PriceType";
import { Product } from "@/models/Product";

export const PAGE_SIZE = 25;

export type ProductErrors = Partial<
  Record<
    "name" | "reference" | "purchasePrice" | "sellingPrice" | "quantity" | "alertQuantity" | "barcodes" | "packBarcode" | "packQuantity" | "components" | "vatRate" | "packPrice" | "cartonQuantity" | "signalDays" | "image" | "supplierId" | "tariffPrices",
    "required" | "invalidNumber" | "duplicateBarcode" | "duplicateReference" | "componentNotFound" | "componentSelf" | "imageLost"
  >
>;

export type ProductView = {
  id: string; reference: string; name: string; family: string;
  purchasePrice: number; sellingPrice: number; stockManagementEnabled: boolean;
  quantity: number; alertQuantity: number; isFavorite: boolean; soldByWeight: boolean; location: string;
  barcodes: string[]; packBarcode: string; packQuantity: number;
  tariffPrices: Record<string, number>; supplierId: string | null; unit: string; vatRate: number; packPrice: number; cartonQuantity: number; signalDays: number; image: string;
  components: { reference: string; name: string; quantity: number }[];
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type ProductListFilter = {
  q?: string; by?: "name" | "barcode" | "reference"; fav?: boolean; stock?: "available" | "out" | "alert" | ""; family?: string; page?: number; all?: boolean; images?: boolean;
};

export async function listProducts({ q = "", by = "name", fav = false, stock = "", family = "", page = 1, all = false, images = false }: ProductListFilter) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  const term = q.trim().slice(0, 100);
  if (term) {
    const re = new RegExp(escapeRe(term), "i");
    filter.$or = by === "barcode" ? [{ barcodes: { $in: codeVariants(term) } }, { packBarcode: { $in: codeVariants(term) } }]
      : by === "reference" ? [{ reference: re }]
      : [{ name: re }, { reference: re }, { barcodes: { $in: codeVariants(term) } }, { packBarcode: { $in: codeVariants(term) } }];
  }
  if (fav) filter.isFavorite = true;
  if (stock === "available") filter.quantity = { $gt: 0 };
  if (stock === "out") filter.quantity = { $lte: 0 };
  // En alerte : stock suivi et quantité au seuil d'alerte ou en dessous (ruptures comprises).
  if (stock === "alert") { filter.stockManagementEnabled = true; filter.$expr = { $lte: ["$quantity", "$alertQuantity"] }; }
  if (family) {
    const f = await Family.findOne({ name: family }, "_id").lean();
    filter.familyId = f?._id ?? null;
  }
  const size = all ? 5000 : PAGE_SIZE;
  const total = await Product.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(1, page), pages);
  const docs = await Product.find(filter, images ? undefined : "-image")
    .sort({ name: 1 }).collation({ locale: "fr", strength: 1 })
    .skip((p - 1) * size)
    .limit(size)
    .populate<{ familyId: { name: string } | null }>("familyId", "name")
    .lean();
  // Quels articles de la page ont une photo ? (sans charger les photos : servies par /api/products/[id]/image)
  const withImg = new Map((await Product.find({ _id: { $in: docs.map((d) => d._id) }, image: { $nin: ["", null] } }, "_id updatedAt").lean())
    .map((x) => [String(x._id), String((x as { updatedAt?: Date }).updatedAt?.getTime() ?? 0)]));
  const items = docs.map((d) => ({
    id: String(d._id), reference: d.reference, name: d.name, family: d.familyId?.name ?? "",
    purchasePrice: d.purchasePrice, sellingPrice: d.sellingPrice, stockManagementEnabled: d.stockManagementEnabled,
    quantity: d.quantity, alertQuantity: d.alertQuantity, isFavorite: d.isFavorite,
    barcode: d.barcodes?.[0] ?? "", location: d.location ?? "", image: images ? d.image ?? "" : "",
    img: withImg.get(String(d._id)) ?? "",
  }));
  return { items, total, page: p, pages };
}

/** Supprimer : refusé si le produit est composant d'un autre (les documents gardent nom et référence). */
export async function deleteProduct(id: string): Promise<"ok" | "notFound" | "usedAsComponent"> {
  if (!Types.ObjectId.isValid(id)) return "notFound";
  await connectDB();
  if (await Product.exists({ "components.productId": new Types.ObjectId(id) })) return "usedAsComponent";
  const r = await Product.deleteOne({ _id: id });
  return r.deletedCount ? "ok" : "notFound";
}

export async function listFamilies() {
  await connectDB();
  return (await Family.find().sort({ name: 1 }).lean()).map((f) => f.name);
}

export async function getProduct(id: string): Promise<ProductView | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const d = await Product.findById(id).populate<{ familyId: { name: string } | null }>("familyId", "name").lean();
  if (!d) return null;
  const compIds = d.components.map((c) => c.productId);
  const comps = compIds.length ? await Product.find({ _id: { $in: compIds } }, "reference name").lean() : [];
  const byId = new Map(comps.map((c) => [String(c._id), c]));
  return {
    id: String(d._id), reference: d.reference, name: d.name, family: d.familyId?.name ?? "",
    purchasePrice: d.purchasePrice, sellingPrice: d.sellingPrice, stockManagementEnabled: d.stockManagementEnabled,
    // 3 décimales : les ventes au poids laissent des restes comme -2.7e-17, refusés à l'enregistrement
    quantity: Math.round(d.quantity * 1000) / 1000, alertQuantity: d.alertQuantity, isFavorite: d.isFavorite, soldByWeight: d.soldByWeight ?? false,
    location: d.location, barcodes: d.barcodes, packBarcode: d.packBarcode, packQuantity: d.packQuantity ?? 1,
    tariffPrices: Object.fromEntries((d.tariffPrices ?? []).map((x) => [String(x.priceTypeId), x.price])),
    supplierId: d.supplierId ? String(d.supplierId) : null, unit: d.unit ?? "", vatRate: d.vatRate ?? 0, packPrice: d.packPrice ?? 0, cartonQuantity: d.cartonQuantity ?? 0, signalDays: d.signalDays ?? 0, image: d.image ?? "",
    components: d.components.map((c) => {
      const p = byId.get(String(c.productId));
      return { reference: p?.reference ?? "?", name: p?.name ?? "", quantity: c.quantity };
    }),
  };
}

export type ProductInput = {
  reference: string; name: string; family: string; purchasePrice: string; sellingPrice: string;
  stockManagementEnabled: boolean; quantity: string; alertQuantity: string; isFavorite: boolean;
  /** Quantité affichée à l'ouverture de la fiche : si elle n'a pas été modifiée, le stock n'est pas réécrit (ventes faites entre-temps). */
  initialQuantity?: string;
  /** Photo non touchée dans la fiche : celle de la base est gardée (une fiche ouverte avant n'efface pas une photo ajoutée depuis). */
  keepImage?: boolean;
  /** Longueur de la photo au départ du navigateur : si elle n'est pas arrivée entière, l'enregistrement est refusé. */
  imageLength?: number;
  soldByWeight: boolean; location: string; barcodes: string[]; packBarcode: string; packQuantity: string;
  tariffPrices: Record<string, string>; supplierId: string; unit: string; vatRate: string; packPrice: string; cartonQuantity: string; signalDays: string; image: string;
  components: { reference: string; quantity: string }[];
};

const parseNum = (v: string, allowEmpty: boolean): number | null | undefined => {
  const s = v.trim().replace(",", ".");
  if (s === "") return allowEmpty ? null : 0;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : undefined;
};

async function nextReference() {
  const last = await Product.find({ reference: /^P-\d+$/ }, "reference").sort({ reference: -1 }).limit(1).lean();
  const n = last.length ? Number(last[0].reference.slice(2)) + 1 : 1;
  return `P-${String(n).padStart(5, "0")}`;
}

export async function saveProduct(id: string | null, input: ProductInput): Promise<{ id: string } | { errors: ProductErrors }> {
  await connectDB();
  const errors: ProductErrors = {};
  const selfId = id && Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null;

  const name = input.name.trim();
  if (!name) errors.name = "required";
  const purchasePrice = parseMoney(input.purchasePrice);
  const sellingPrice = parseMoney(input.sellingPrice);
  if (purchasePrice === null) errors.purchasePrice = "invalidNumber";
  if (sellingPrice === null) errors.sellingPrice = "invalidNumber";
  const quantity = parseNum(input.quantity, false);
  const alertQuantity = parseNum(input.alertQuantity, false);
  if (quantity === undefined) errors.quantity = "invalidNumber";
  if (alertQuantity === undefined || (alertQuantity ?? 0) < 0) errors.alertQuantity = "invalidNumber";

  const packQty = parseNum(input.packQuantity, false);
  if (packQty === undefined || !Number.isInteger(packQty) || (packQty ?? 0) < 1) {
    if (input.packQuantity.trim() !== "") errors.packQuantity = "invalidNumber";
  }
  const vatRate = parseNum(input.vatRate, false);
  if (vatRate === undefined || (vatRate ?? 0) < 0 || (vatRate ?? 0) > 100) errors.vatRate = "invalidNumber";
  const packPrice = input.packPrice.trim() ? parseMoney(input.packPrice) : 0;
  if (packPrice === null) errors.packPrice = "invalidNumber";
  const cartonQuantity = parseNum(input.cartonQuantity, false);
  if (cartonQuantity === undefined || (cartonQuantity ?? 0) < 0) errors.cartonQuantity = "invalidNumber";
  const signalDays = parseNum(input.signalDays, false);
  if (signalDays === undefined || !Number.isInteger(signalDays) || (signalDays ?? 0) < 0) errors.signalDays = "invalidNumber";
  const image = input.image, keepImage = Boolean(selfId && input.keepImage);
  if (!keepImage && input.imageLength !== undefined && input.imageLength !== image.length) {
    console.error("saveProduct: photo incomplète", input.imageLength, "→", image.length);
    errors.image = "imageLost";
  } else if (image && (image.length > 400_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image))) errors.image = "invalidNumber";
  const tariffPrices: { priceTypeId: Types.ObjectId; price: number }[] = [];
  const typeIds = Object.keys(input.tariffPrices).filter((k) => input.tariffPrices[k].trim() && Types.ObjectId.isValid(k));
  const known = new Set((await PriceType.find({ _id: { $in: typeIds } }, "_id").lean()).map((x) => String(x._id)));
  for (const k of typeIds) {
    if (!known.has(k)) continue;
    const v = parseMoney(input.tariffPrices[k]);
    if (v === null) { errors.tariffPrices = "invalidNumber"; break; }
    tariffPrices.push({ priceTypeId: new Types.ObjectId(k), price: v });
  }
  let supplierId: Types.ObjectId | null = null;
  if (input.supplierId) {
    const sup = Types.ObjectId.isValid(input.supplierId) ? await Party.findOne({ _id: input.supplierId, kind: "supplier" }, "_id").lean() : null;
    if (!sup) errors.supplierId = "required"; else supplierId = sup._id;
  }
  const barcodes = [...new Set(input.barcodes.map((b) => b.trim()).filter(Boolean))];
  const packBarcode = input.packBarcode.trim();
  const all = packBarcode ? [...barcodes, packBarcode] : barcodes;
  // Codes déjà sur la fiche : les articles repris de Gesfots peuvent partager un code-barres. Ils ne bloquent pas
  // l'enregistrement (photo, prix…) ; seul un code ajouté est contrôlé.
  const before = selfId ? await Product.findById(selfId, "barcodes packBarcode").lean() : null;
  const had = new Set([...(before?.barcodes ?? []), before?.packBarcode ?? ""]);
  const added = all.filter((x) => !had.has(x));
  const packTwice = Boolean(packBarcode) && barcodes.includes(packBarcode) && !(before?.packBarcode === packBarcode && before.barcodes.includes(packBarcode));
  if (packTwice) errors.barcodes = "duplicateBarcode";
  if (added.length) {
    const clash = await Product.exists({
      _id: { $ne: selfId },
      $or: [{ barcodes: { $in: added } }, { packBarcode: { $in: added } }],
    });
    if (clash) errors.barcodes = "duplicateBarcode";
  }

  let reference = input.reference.trim();
  if (reference) {
    if (await Product.exists({ _id: { $ne: selfId }, reference })) errors.reference = "duplicateReference";
  }

  const components: { productId: Types.ObjectId; quantity: number }[] = [];
  for (const c of input.components) {
    const ref = c.reference.trim();
    if (!ref) continue;
    const q = parseNum(c.quantity, false);
    if (q === undefined || (q ?? 0) <= 0) { errors.components = "invalidNumber"; break; }
    const p = await Product.findOne({ reference: ref }, "_id").lean();
    if (!p) { errors.components = "componentNotFound"; break; }
    if (selfId && p._id.equals(selfId)) { errors.components = "componentSelf"; break; }
    components.push({ productId: p._id, quantity: q as number });
  }

  if (Object.keys(errors).length) return { errors };

  let familyId: Types.ObjectId | null = null;
  const family = input.family.trim();
  if (family) {
    const f = await Family.findOneAndUpdate({ name: family }, { $setOnInsert: { name: family } }, {
      upsert: true, returnDocument: "after", collation: { locale: "fr", strength: 2 },
    });
    familyId = f._id;
  }

  if (!reference) reference = await nextReference();
  const data = {
    reference, name, familyId,
    purchasePrice: purchasePrice as number, sellingPrice: sellingPrice as number,
    stockManagementEnabled: input.stockManagementEnabled,
    quantity: input.stockManagementEnabled ? (quantity as number) : 0,
    alertQuantity: alertQuantity as number, isFavorite: input.isFavorite,
    soldByWeight: input.soldByWeight, location: input.location.trim(),
    barcodes, packBarcode, packQuantity: Number.isInteger(packQty) && (packQty as number) >= 1 ? (packQty as number) : 1, components,
    tariffPrices, supplierId, unit: input.unit.trim().slice(0, 30), vatRate: vatRate as number, packPrice: packPrice as number,
    cartonQuantity: cartonQuantity as number, signalDays: signalDays as number, image,
  };

  try {
    if (selfId) {
      const { quantity: newQty, image: newImage, ...base } = data;
      const rest = keepImage ? base : { ...base, image: newImage };
      const untouched = input.stockManagementEnabled && Boolean(input.initialQuantity) && parseNum(input.initialQuantity!, false) === newQty;
      const r = await Product.findByIdAndUpdate(selfId, untouched ? rest : { ...rest, quantity: newQty }, { runValidators: true });
      if (!r) return { errors: { name: "required" } };
      // « Enregistré » n'est affiché que si la photo est vraiment dans la base
      if (!keepImage && newImage && !(await Product.exists({ _id: selfId, image: newImage }))) {
        console.error("saveProduct: photo absente après écriture", String(selfId));
        return { errors: { image: "imageLost" } };
      }
      return { id: String(selfId) };
    }
    const created = await Product.create(data);
    return { id: String(created._id) };
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && e.code === 11000) return { errors: { reference: "duplicateReference" } };
    throw e;
  }
}
