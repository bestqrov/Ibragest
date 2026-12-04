"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createPurchase, type PurchaseLineInput } from "@/lib/purchases";

export async function createPurchaseAction(input: {
  supplierId: string | null; supplierInvoice: string; date: string; note: string; paid: number; lines: PurchaseLineInput[]; key: string;
  vatRate: number; stamp: number; payMethod: string;
}) {
  const u = await requirePermission("managePurchases");
  try {
    const r = await createPurchase(u, input);
    revalidatePath("/achats");
    return r;
  } catch (e) {
    console.error("purchase", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}
