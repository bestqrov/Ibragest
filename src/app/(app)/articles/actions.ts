"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { deleteProduct, saveProduct, type ProductErrors } from "@/lib/products";

export type ProductFormState = { errors?: ProductErrors; server?: boolean } | undefined;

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
      quantity: s("quantity"), alertQuantity: s("alertQuantity"),
      isFavorite: fd.get("isFavorite") === "on",
      soldByWeight: fd.get("soldByWeight") === "on", location: s("location"),
      barcodes: fd.getAll("barcodes").map(String), packBarcode: s("packBarcode"), packQuantity: s("packQuantity"),
      supplierId: s("supplierId"), unit: s("unit"), vatRate: s("vatRate"), packPrice: s("packPrice"), cartonQuantity: s("cartonQuantity"), signalDays: s("signalDays"), image: s("image"),
      components: compRefs.map((reference, i) => ({ reference, quantity: compQty[i] ?? "" })),
    });
  } catch (e) {
    console.error("saveProduct", e instanceof Error ? e.message : e);
    return { server: true };
  }
  if ("errors" in result) return { errors: result.errors };
  redirect(`/articles/${result.id}?saved=1`);
}

export async function deleteProductAction(id: string) {
  await requirePermission("manageProducts");
  const r = await deleteProduct(id);
  revalidatePath("/articles");
  return r;
}
