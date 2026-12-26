"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { readWithAi } from "@/lib/scanAi";
import type { ParsedScan } from "@/lib/scanParse";
import * as scans from "@/lib/scans";

const fail = (where: string, e: unknown) => { console.error(where, e instanceof Error ? e.message : e); return { error: "server" as const }; };

export async function createScanAction(pages: string[], parsed: ParsedScan) {
  const u = await requirePermission("managePurchases");
  try { return await scans.createScan(u, pages, parsed); } catch (e) { return fail("createScan", e); }
}
export async function saveScanAction(id: string, draft: scans.ScanDraft) {
  await requirePermission("managePurchases");
  try { return (await scans.saveScan(id, draft)) ? { ok: true as const } : { error: "notFound" as const }; } catch (e) { return fail("saveScan", e); }
}
export async function deleteScanAction(id: string) {
  await requirePermission("managePurchases");
  try { const ok = await scans.deleteScan(id); revalidatePath("/achats/scan"); return ok ? { ok: true as const } : { error: "notFound" as const }; } catch (e) { return fail("deleteScan", e); }
}
export async function rematchAction(supplierId: string, lines: { ref: string; text: string }[]) {
  await requirePermission("managePurchases");
  return scans.rematch(supplierId, lines);
}
export async function duplicateInvoiceAction(supplierId: string, invoice: string) {
  await requirePermission("managePurchases");
  return scans.duplicateInvoice(String(supplierId), String(invoice));
}
export async function confirmScanAction(id: string, draft: scans.ScanDraft, pay: { paid: number; method: string }) {
  const u = await requirePermission("admin");
  try {
    const r = await scans.confirmScan(u, id, draft, pay);
    if (!("error" in r)) { revalidatePath("/achats"); revalidatePath("/achats/scan"); }
    return r;
  } catch (e) { return fail("confirmScan", e); }
}
/** Lecture payante : appelée seulement après confirmation du prix dans la boîte de dialogue. */
export async function aiReadAction(id: string) {
  await requirePermission("managePurchases");
  try {
    const s = await scans.getScan(id);
    if (!s || s.status !== "pending") return { error: "notFound" as const };
    const imgs = [];
    for (let n = 0; n < s.pages; n++) { const b = await scans.scanImage(id, n); if (b) imgs.push(b); }
    if (!imgs.length) return { error: "notFound" as const };
    const r = await readWithAi(imgs);
    if ("failed" in r) return { error: r.failed };
    await scans.applyAi(id, r.parsed, r.cost ?? 0);
    if (r.error) return { error: r.error, cost: r.cost };
    return { scan: await scans.getScan(id), cost: r.cost, missing: r.missing };
  } catch (e) { return fail("aiRead", e); }
}
