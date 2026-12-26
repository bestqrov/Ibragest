"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createPriceType } from "@/lib/priceTypes";
import { deleteProduct, saveProduct, type ProductErrors } from "@/lib/products";

export type ProductFormState = { errors?: ProductErrors; server?: boolean; savedId?: string } | undefined;

export async function saveProductAction(_: ProductFormState, fd: FormData): Promise<ProductFormState> {
  await requirePermission("manageProducts");
  const id = String(fd.get("id") ?? "") || null;
  const s = (k: string) => String(fd.get(k) ?? "");
  const compRefs = fd.getAll("componentRef").map(String);
  const compQty = fd.getAll("componentQty").map(String);
  let result;
  try {
    result = await saveProduct(id, {
      reference: s("reference"), name: s("name"), family: s("family"),
      purchasePrice: s("purchasePrice"), sellingPrice: s("sellingPrice"),
      stockManagementEnabled: fd.get("stockManagementEnabled") === "on",
      quantity: s("quantity"), initialQuantity: s("initialQuantity"), alertQuantity: s("alertQuantity"),
      isFavorite: fd.get("isFavorite") === "on",
      soldByWeight: fd.get("soldByWeight") === "on", location: s("location"),
      barcodes: fd.getAll("barcodes").map(String), packBarcode: s("packBarcode"), packQuantity: s("packQuantity"),
      tariffPrices: Object.fromEntries([...fd.keys()].filter((k) => k.startsWith("tariff_")).map((k) => [k.slice(7), s(k)])),
      supplierId: s("supplierId"), unit: s("unit"), vatRate: s("vatRate"), packPrice: s("packPrice"), cartonQuantity: s("cartonQuantity"), signalDays: s("signalDays"), image: s("image"), keepImage: s("imageKeep") === "1", imageLength: fd.has("imageLength") ? Number(s("imageLength")) : undefined,
      components: compRefs.map((reference, i) => ({ reference, quantity: compQty[i] ?? "" })),
    });
  } catch (e) {
    console.error("saveProduct", e instanceof Error ? e.message : e);
    return { server: true };
  }
  if ("errors" in result) return { errors: result.errors };
  // Fiche ouverte dans la caisse : pas de redirection
  if (fd.get("inline") === "1") return { savedId: result.id };
  redirect(`/articles/${result.id}?saved=1`);
}

export async function deleteProductAction(id: string) {
  await requirePermission("manageProducts");
  const r = await deleteProduct(id);
  revalidatePath("/articles");
  return r;
}

export async function createPriceTypeAction(name: string) {
  await requirePermission("manageProducts");
  return createPriceType(name);
}
