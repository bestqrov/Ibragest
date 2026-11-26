"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { saveSettings } from "@/lib/settings";

export async function saveSettingsAction(_: { ok?: boolean; server?: boolean } | undefined, fd: FormData) {
  await requirePermission("admin");
  const s = (k: string) => String(fd.get(k) ?? "").trim().slice(0, 500);
  try {
    await saveSettings({
      companyName: s("companyName"), activity: s("activity"), address: s("address"), phone: s("phone"), taxIds: s("taxIds"),
      ticketFooter: s("ticketFooter"), allowNegativeStock: fd.get("allowNegativeStock") === "on", autoPrintTicket: fd.get("autoPrintTicket") === "on",
      ticketWidth: fd.get("ticketWidth") === "58" ? "58" : "80",
      stockReasons: String(fd.get("stockReasons") ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 50),
    });
  } catch (e) {
    console.error("settings", e instanceof Error ? e.message : e);
    return { server: true };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
