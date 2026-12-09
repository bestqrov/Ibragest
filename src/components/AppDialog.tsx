"use client";

import { AlertTriangle, Info, X } from "lucide-react";
import { useEffect } from "react";

/** Boîte de dialogue au centre de l'écran, aux couleurs de l'application (remplace confirm/alert du navigateur). */
export function AppDialog({ title, message, tone = "danger", confirmLabel = "Confirmer", cancelLabel = "Annuler", busy, onConfirm, onClose }: {
  title: string; message: React.ReactNode; tone?: "danger" | "info"; confirmLabel?: string; cancelLabel?: string; busy?: boolean;
  onConfirm?: () => void; onClose: () => void;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [busy, onClose]);
  const danger = tone === "danger";
  const Icon = danger ? AlertTriangle : Info;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-[2px]" onClick={() => !busy && onClose()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="app-dialog-title" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl ring-1 ring-black/10">
        <div className="flex items-center gap-2 bg-gradient-to-r from-[#0b1324] to-[#1e2a4a] px-4 py-2.5 text-white">
          <span className="text-sm font-bold tracking-wide">IbraGest</span>
          <button type="button" onClick={onClose} disabled={busy} aria-label={cancelLabel} className="ms-auto grid size-7 place-items-center rounded-md hover:bg-white/15"><X className="size-4" aria-hidden /></button>
        </div>
        <div className="flex gap-4 p-5">
          <span className={`grid size-12 shrink-0 place-items-center rounded-full ${danger ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600"}`}><Icon className="size-6" aria-hidden /></span>
          <div className="min-w-0">
            <h2 id="app-dialog-title" className="text-lg font-bold">{title}</h2>
            <div className="mt-1 text-[0.9375rem] leading-relaxed text-slate-700">{message}</div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
          {onConfirm ? <>
            <button type="button" onClick={onClose} disabled={busy} className="btn h-10 min-w-28 font-semibold">{cancelLabel}</button>
            <button type="button" autoFocus onClick={onConfirm} disabled={busy}
              className={`btn h-10 min-w-28 font-semibold text-white ${danger ? "border-red-700 bg-red-600 hover:bg-red-700" : "border-blue-700 bg-blue-600 hover:bg-blue-700"}`}>{busy ? "…" : confirmLabel}</button>
          </> : <button type="button" autoFocus onClick={onClose} className="btn h-10 min-w-28 border-blue-700 bg-blue-600 font-semibold text-white hover:bg-blue-700">OK</button>}
        </div>
      </div>
    </div>
  );
}
