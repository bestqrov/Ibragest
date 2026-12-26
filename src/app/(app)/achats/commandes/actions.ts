"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { cancelSupplierOrder, lowStockForOrder, saveSupplierOrder, type OrderLineInput } from "@/lib/supplierOrders";

export async function saveSupplierOrderAction(input: { supplierId: string; date: string; note: string; vatRate: number; lines: OrderLineInput[]; key: string; editId?: string | null }) {
  const u = await requirePermission("managePurchases");
  try {
    const r = await saveSupplierOrder(u, input);
    if ("error" in r) return r; // sans rafraîchir : la page garde la saisie et affiche l'erreur
    if (input.editId) revalidatePath(`/achats/commandes/${input.editId}`);
    revalidatePath("/achats/commandes");
    return r;
  } catch (e) {
    console.error("supplierOrder", e instanceof Error ? e.message : e);
    return { error: "server" };
  }
}

export async function lowStockAction(f: { supplierId?: string; q?: string; exceptId?: string }) {
  await requirePermission("managePurchases");
  return lowStockForOrder({ supplierId: String(f.supplierId ?? ""), q: String(f.q ?? "").slice(0, 100), exceptId: String(f.exceptId ?? "") });
}

export async function cancelSupplierOrderAction(id: string) {
  await requirePermission("managePurchases");
  const ok = await cancelSupplierOrder(id);
  revalidatePath(`/achats/commandes/${id}`);
  revalidatePath("/achats/commandes");
  return ok;
}
