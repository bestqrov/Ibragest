"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { cancelSupplierOrder, createSupplierOrder, type OrderLineInput } from "@/lib/supplierOrders";

export async function createSupplierOrderAction(input: { supplierId: string; date: string; note: string; vatRate: number; lines: OrderLineInput[]; key: string }) {
  const u = await requirePermission("managePurchases");
  try {
    const r = await createSupplierOrder(u, input);
    revalidatePath("/achats/commandes");
    return r;
  } catch (e) {
    console.error("supplierOrder", e instanceof Error ? e.message : e);
    return { error: "server" };
  }
}

export async function cancelSupplierOrderAction(id: string) {
  await requirePermission("managePurchases");
  const ok = await cancelSupplierOrder(id);
  revalidatePath(`/achats/commandes/${id}`);
  revalidatePath("/achats/commandes");
  return ok;
}
