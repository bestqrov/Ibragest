import "server-only";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { parseMoney } from "./money";
import { Family } from "@/models/Family";
import { Product } from "@/models/Product";

export const PAGE_SIZE = 25;

export type ProductErrors = Partial<
  Record<
    "name" | "reference" | "purchasePrice" | "sellingPrice" | "quantity" | "alertQuantity" | "weight" | "barcodes" | "packBarcode" | "packQuantity" | "components" | "vatRate" | "packPrice" | "cartonQuantity" | "signalDays" | "image",
    "required" | "invalidNumber" | "duplicateBarcode" | "duplicateReference" | "componentNotFound" | "componentSelf"
  >
>;

export type ProductView = {
  id: string; reference: string; name: string; family: string;
  purchasePrice: number; sellingPrice: number; stockManagementEnabled: boolean;
  quantity: number; alertQuantity: number; isFavorite: boolean; weight: number | null; location: string;
  barcodes: string[]; packBarcode: string; packQuantity: number;
  unit: string; vatRate: number; packPrice: number; cartonQuantity: number; signalDays: number; image: string;
  components: { reference: string; name: string; quantity: number }[];
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listProducts({ q = "", fav = false, page = 1 }: { q?: string; fav?: boolean; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  const term = q.trim().slice(0, 100);
  if (term) {
    const re = new RegExp(escapeRe(term), "i");
    filter.$or = [{ name: re }, { reference: re }, { barcodes: term }, { packBarcode: term }];
  }
  if (fav) filter.isFavorite = true;
  const total = await Product.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const p = Math.min(Math.max(1, page), pages);
  const docs = await Product.find(filter)
    .sort({ name: 1 })
    .skip((p - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .populate<{ familyId: { name: string } | null }>("familyId", "name")
    .lean();
  const items = docs.map((d) => ({
    id: String(d._id), reference: d.reference, name: d.name, family: d.familyId?.name ?? "",
    sellingPrice: d.sellingPrice, stockManagementEnabled: d.stockManagementEnabled,
    quantity: d.quantity, alertQuantity: d.alertQuantity, isFavorite: d.isFavorite,
  }));
  return { items, total, page: p, pages };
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
    quantity: d.quantity, alertQuantity: d.alertQuantity, isFavorite: d.isFavorite, weight: d.weight ?? null,
    location: d.location, barcodes: d.barcodes, packBarcode: d.packBarcode, packQuantity: d.packQuantity ?? 1,
    unit: d.unit ?? "", vatRate: d.vatRate ?? 0, packPrice: d.packPrice ?? 0, cartonQuantity: d.cartonQuantity ?? 0, signalDays: d.signalDays ?? 0, image: d.image ?? "",
    components: d.components.map((c) => {
      const p = byId.get(String(c.productId));
      return { reference: p?.reference ?? "?", name: p?.name ?? "", quantity: c.quantity };
    }),
  };
}

export type ProductInput = {
  reference: string; name: string; family: string; purchasePrice: string; sellingPrice: string;
  stockManagementEnabled: boolean; quantity: string; alertQuantity: string; isFavorite: boolean;
  weight: string; location: string; barcodes: string[]; packBarcode: string; packQuantity: string;
  unit: string; vatRate: string; packPrice: string; cartonQuantity: string; signalDays: string; image: string;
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
  const weight = parseNum(input.weight, true);
  if (quantity === undefined) errors.quantity = "invalidNumber";
  if (alertQuantity === undefined || (alertQuantity ?? 0) < 0) errors.alertQuantity = "invalidNumber";
  if (weight === undefined || (weight ?? 0) < 0) errors.weight = "invalidNumber";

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
  const image = input.image;
  if (image && (image.length > 400_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image))) errors.image = "invalidNumber";
  const barcodes = [...new Set(input.barcodes.map((b) => b.trim()).filter(Boolean))];
  const packBarcode = input.packBarcode.trim();
  const all = packBarcode ? [...barcodes, packBarcode] : barcodes;
  if (new Set(all).size !== all.length) errors.barcodes = "duplicateBarcode";
  if (all.length) {
    const clash = await Product.exists({
      _id: { $ne: selfId },
      $or: [{ barcodes: { $in: all } }, { packBarcode: { $in: all } }],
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
    weight: weight as number | null, location: input.location.trim(),
    barcodes, packBarcode, packQuantity: Number.isInteger(packQty) && (packQty as number) >= 1 ? (packQty as number) : 1, components,
    unit: input.unit.trim().slice(0, 30), vatRate: vatRate as number, packPrice: packPrice as number,
    cartonQuantity: cartonQuantity as number, signalDays: signalDays as number, image,
  };

  try {
    if (selfId) {
      const r = await Product.findByIdAndUpdate(selfId, data, { runValidators: true });
      if (!r) return { errors: { name: "required" } };
      return { id: String(selfId) };
    }
    const created = await Product.create(data);
    return { id: String(created._id) };
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && e.code === 11000) return { errors: { reference: "duplicateReference" } };
    throw e;
  }
}
