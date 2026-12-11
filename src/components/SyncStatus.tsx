"use client";

import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { Lang } from "@/i18n/dictionaries";

type S = { enabled: boolean; alive?: boolean; online?: boolean; pending?: number; lastSyncAt?: string | null; lastError?: string | null };

const L = {
  fr: { ok: "Synchronisé", wait: "en attente", off: "Hors ligne", dead: "Synchro arrêtée", now: "Synchroniser maintenant", last: "Dernière synchro" },
  ar: { ok: "متزامن", wait: "في الانتظار", off: "بدون اتصال", dead: "المزامنة متوقفة", now: "مزامنة الآن", last: "آخر مزامنة" },
};

/** Pastille d'état de la synchronisation local → cloud (visible uniquement en mode hors ligne). */
export function SyncStatus({ lang }: { lang: Lang }) {
  const [s, setS] = useState<S | null>(null);
  const [spin, setSpin] = useState(false);
  const load = useCallback(async () => {
    try { setS(await (await fetch("/api/sync", { cache: "no-store" })).json()); } catch { /* serveur local injoignable */ }
  }, []);
  useEffect(() => {
    load();
    const h = setInterval(load, 10_000);
    return () => clearInterval(h);
  }, [load]);
  if (!s?.enabled) return null;

  const l = L[lang];
  const pending = s.pending ?? 0;
  const [dot, text] = !s.alive ? ["bg-red-500", l.dead]
    : !s.online ? ["bg-red-500", pending ? `${l.off} · ${pending} ${l.wait}` : l.off]
    : pending ? ["bg-amber-400", `${pending} ${l.wait}`]
    : ["bg-emerald-400", l.ok];
  const title = `${s.lastSyncAt ? `${l.last}: ${new Date(s.lastSyncAt).toLocaleString(lang === "ar" ? "ar-MA" : "fr-MA", { numberingSystem: "latn" })}` : ""}${s.lastError ? `\n${s.lastError}` : ""}`;

  async function now() {
    setSpin(true);
    await fetch("/api/sync", { method: "POST" }).catch(() => {});
    setTimeout(async () => { await load(); setSpin(false); }, 2500);
  }

  return (
    <button type="button" onClick={now} title={`${title}\n${l.now}`.trim()} aria-label={l.now}
      className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs hover:bg-white/20">
      <span className={`size-2 rounded-full ${dot}`} aria-hidden />
      <span>{text}</span>
      <RefreshCw className={`size-3.5 text-slate-300 ${spin ? "animate-spin" : ""}`} aria-hidden />
    </button>
  );
}
