import "server-only";
import { cache } from "react";
import { connectDB } from "./db";
import { DEFAULT_SETTINGS, Settings, type SettingsData } from "@/models/Settings";

export const getSettings = cache(async (): Promise<SettingsData> => {
  await connectDB();
  const s = await Settings.findById("app").lean();
  const merged = { ...DEFAULT_SETTINGS };
  if (s) for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof SettingsData)[]) {
    if (s[k] !== undefined && s[k] !== null) (merged as Record<string, unknown>)[k] = s[k];
  }
  return merged;
});

export async function saveSettings(data: Partial<SettingsData>) {
  await connectDB();
  await Settings.updateOne({ _id: "app" }, { $set: data }, { upsert: true });
}

/** Imprimante déclarée pour un document (la première du rôle), sinon les valeurs par défaut. */
export function printerFor(s: SettingsData, role: "ticket" | "facture" | "etiquette") {
  const p = s.printers.find((x) => x.role === role);
  const fallback = role === "ticket" ? s.ticketWidth : "A4";
  return { name: p?.name ?? "", paper: p?.paper ?? fallback, copies: p?.copies ?? 1 };
}
