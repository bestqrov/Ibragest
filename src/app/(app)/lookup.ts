"use server";

import { requireSession } from "@/lib/auth";
import { searchProductsLite } from "@/lib/purchases";

export async function lookupProductsAction(q: string) {
  await requireSession();
  return searchProductsLite(String(q));
}
