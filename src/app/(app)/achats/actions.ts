"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createPurchase, deletePurchase, type PurchaseLineInput } from "@/lib/purchases";

export async function createPurchaseAction(input: {
  supplierId: string | null; supplierInvoice: string; date: string; note: string; paid: number; lines: PurchaseLineInput[]; key: string;
  vatRate: number; stamp: number; payMethod: string; orderId?: string | null; editId?: string | null; isReturn?: boolean;
}) {
  const u = await requirePermission("managePurchases");
  try {
    const r = await createPurchase(u, input);
    revalidatePath("/achats");
    if (input.orderId) revalidatePath("/achats/commandes");
    if (input.editId) revalidatePath(`/achats/${input.editId}`);
    return r;
  } catch (e) {
    console.error("purchase", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}

export async function deletePurchaseAction(id: string) {
  const u = await requirePermission("admin");
  const r = await deletePurchase(u, id);
  revalidatePath("/achats");
  revalidatePath("/achats/commandes");
  return r;
}
