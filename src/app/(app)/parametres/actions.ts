"use server";

import { parseMoney } from "@/lib/money";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { saveSettings } from "@/lib/settings";
import { CITIES } from "@/lib/prayer";
import { FONT_KEYS, FONT_SIZES, cleanPrinters, type FontKey } from "@/lib/fonts";

export async function saveSettingsAction(_: { ok?: boolean; server?: boolean } | undefined, fd: FormData) {
  await requirePermission("admin");
  const logo = String(fd.get("logo") ?? "");
  if (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 600_000)) return { server: true };
  let printers: unknown = [];
  try { printers = JSON.parse(String(fd.get("printers") ?? "[]")); } catch { /* ignoré */ }
  const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 500);
  try {
    await saveSettings({
      companyName: s("companyName"), activity: s("activity"), address: s("address"), phone: s("phone"), email: s("email"),
      rc: s("rc"), ice: s("ice"), ai: s("ai"), nis: s("nis"), rib: s("rib"),
      // Ligne fiscale imprimée sur tickets et factures.
      taxIds: [["RC", s("rc")], ["ICE", s("ice")], ["AI", s("ai")], ["NIS", s("nis")], ["RIB", s("rib")]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join(" · ") || s("taxIds"),
      defaultSearch: s("defaultSearch") === "name" ? "name" : "barcode",
      ticketFooter: s("ticketFooter"), allowNegativeStock: fd.get("allowNegativeStock") === "on", autoPrintTicket: fd.get("preview") !== "on", tablePaper: fd.get("tablePaper") === "ticket" ? "ticket" : "A4",
      ticketWidth: cleanPrinters(printers).find((p) => p.role === "ticket")?.paper === "58" ? "58" : "80",
      vatRate: (() => { const v = Number(String(fd.get("vatRate") ?? "0").replace(",", ".")); return Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v * 100) / 100 : 0; })(),
      invoiceFooter: s("invoiceFooter"),
      logo, logoOnTicket: fd.get("logoOnTicket") === "on", logoOnInvoice: fd.get("logoOnInvoice") === "on",
      printers: cleanPrinters(printers),
      autoBackup: fd.get("autoBackup") === "on",
      loyaltyThreshold: Math.max(0, parseMoney(s("loyaltyThreshold") || "0") ?? 0), loyaltyBonus: Math.max(0, parseMoney(s("loyaltyBonus") || "0") ?? 0),
      prayerCity: s("prayerCity") in CITIES ? s("prayerCity") : "casablanca",
      fontFamily: (FONT_KEYS as readonly string[]).includes(s("fontFamily")) ? (s("fontFamily") as FontKey) : "inter",
      fontSize: (FONT_SIZES as readonly number[]).includes(Number(fd.get("fontSize"))) ? Number(fd.get("fontSize")) : 100,
      stockReasons: String(fd.get("stockReasons") ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 50),
    });
  } catch (e) {
    console.error("settings", e instanceof Error ? e.message : e);
    return { server: true };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
