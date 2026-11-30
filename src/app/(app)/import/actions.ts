"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { importParties, importProducts, type ImportRow } from "@/lib/importer";

export async function importAction(type: "products" | "clients" | "suppliers", rows: ImportRow[], opts: { firstLine: number; update: boolean; updateStock: boolean }) {
  await requirePermission(type === "products" ? "manageProducts" : type === "suppliers" ? "managePurchases" : "admin");
  if (!Array.isArray(rows) || rows.length > 1000) return { created: 0, updated: 0, skipped: 0, errors: [{ line: 0, reason: "batch too large" }] };
  try {
    const r = type === "products"
      ? await importProducts(rows, opts)
      : await importParties(type === "clients" ? "client" : "supplier", rows, opts);
    revalidatePath(type === "products" ? "/articles" : type === "clients" ? "/clients" : "/fournisseurs");
    return r;
  } catch (e) {
    console.error("import", e instanceof Error ? e.message : e);
    return { created: 0, updated: 0, skipped: 0, errors: [{ line: opts.firstLine, reason: "server" }] };
  }
}
