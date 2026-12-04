"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { deleteInventory, saveInventory, validateInventory, type InvLineInput } from "@/lib/inventory";

export async function saveInventoryAction(id: string | null, input: { note: string; lines: InvLineInput[] }) {
  const u = await requirePermission("manageStock");
  try { return await saveInventory(u, id, input); } catch (e) {
    console.error("saveInventory", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}

export async function validateInventoryAction(id: string) {
  const u = await requirePermission("manageStock");
  const r = await validateInventory(u, id);
  revalidatePath("/stock");
  revalidatePath("/inventaire");
  redirect(`/inventaire/${id}${"error" in r ? `?err=${r.error}` : ""}`);
}

export async function deleteInventoryAction(id: string) {
  await requirePermission("manageStock");
  await deleteInventory(id);
  redirect("/inventaire");
}
