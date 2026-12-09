"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { cancelSale } from "@/lib/sales";

export async function cancelSaleAction(id: string) {
  const u = await requirePermission("cancelSales");
  const r = await cancelSale(u, id);
  revalidatePath("/ventes", "layout");
  redirect(`/ventes/${id}?${"error" in r ? `err=${r.error}` : "cancelled=1"}`);
}
