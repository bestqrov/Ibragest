"use server";

import { requirePermission } from "@/lib/auth";
import { createPriceType, deletePriceType, listPriceTypes, renamePriceType } from "@/lib/priceTypes";

export async function addPriceTypeAction(name: string) {
  await requirePermission("admin");
  const r = await createPriceType(name);
  return { error: "error" in r ? r.error : null, rows: await listPriceTypes() };
}
export async function renamePriceTypeAction(id: string, name: string) {
  await requirePermission("admin");
  const r = await renamePriceType(id, name);
  return { error: r === "ok" ? null : r, rows: await listPriceTypes() };
}
export async function deletePriceTypeAction(id: string) {
  await requirePermission("admin");
  await deletePriceType(id);
  return { error: null, rows: await listPriceTypes() };
}
