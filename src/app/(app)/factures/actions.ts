"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createInvoice, unbilledSales, type ManualLine } from "@/lib/invoices";

export async function unbilledAction(clientId: string) {
  await requirePermission("viewSales");
  return unbilledSales(String(clientId));
}

export async function createInvoiceAction(input: { clientId: string; date: string; saleIds: string[]; lines: ManualLine[]; note: string }) {
  const u = await requirePermission("viewSales");
  try {
    const r = await createInvoice(u, {
      clientId: String(input.clientId), date: String(input.date ?? ""), note: String(input.note ?? ""),
      saleIds: (input.saleIds ?? []).map(String),
      lines: (input.lines ?? []).map((l) => ({ productId: String(l.productId), quantity: Number(l.quantity), unitPrice: Number(l.unitPrice), discount: Number(l.discount ?? 0) })),
    });
    if ("id" in r) revalidatePath("/factures");
    return r;
  } catch (e) {
    console.error("createInvoice", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}
