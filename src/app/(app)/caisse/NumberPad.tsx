"use client";

import { Check, Delete, X } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Pavé tactile du champ « N° » de la caisse, comme dans Gesfots : grand affichage, touches jaunes,
 * ✓ vert pour valider, ✗ rouge pour fermer. Le clavier du PC marche aussi (chiffres, Retour arrière, Entrée, Échap).
 */
export function NumberPad({ title, busy, error, onSubmit, onClose }: {
  title: string; busy?: boolean; error?: string; onSubmit: (v: string) => void; onClose: () => void;
}) {
  const [v, setV] = useState("");
  const add = (k: string) => setV((x) => (x + k).slice(0, 20));
  const back = () => setV((x) => x.slice(0, -1));
  const ok = () => { if (v.trim() && !busy) onSubmit(v.trim()); };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (busy) return;
      if (/^[0-9a-zA-Z-]$/.test(e.key)) { e.preventDefault(); add(e.key.toUpperCase()); }
      else if (e.key === "Backspace") { e.preventDefault(); back(); }
      else if (e.key === "Delete") setV("");
      else if (e.key === "Enter") { e.preventDefault(); ok(); }
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const key = "grid h-16 place-items-center rounded-md text-3xl font-bold shadow active:translate-y-px disabled:opacity-60";
  const yellow = `${key} bg-gradient-to-b from-amber-300 to-amber-500 text-slate-900 hover:from-amber-200`;
  const grey = `${key} bg-slate-200 text-slate-700 hover:bg-white`;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/50 p-4" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-lg bg-[#5b2a9e] p-3 shadow-2xl ring-1 ring-black/30">
        <div className="mb-1 text-xs font-semibold text-violet-200">{title}</div>
        <output dir="ltr" aria-live="polite" className="mb-3 block h-16 truncate text-end text-5xl font-bold tabular-nums text-white">{v || " "}</output>
        {error && <p role="alert" className="mb-2 rounded bg-red-600/90 px-2 py-1 text-sm font-semibold text-white">{error}</p>}
        <div className="grid grid-cols-4 gap-1.5" dir="ltr">
          {["7", "8", "9"].map((k) => <button key={k} type="button" disabled={busy} className={yellow} onClick={() => add(k)}>{k}</button>)}
          <button type="button" disabled={busy} className={`${key} bg-blue-600 text-2xl text-white hover:bg-blue-500`} onClick={() => setV("")}>CE</button>
          {["4", "5", "6"].map((k) => <button key={k} type="button" disabled={busy} className={yellow} onClick={() => add(k)}>{k}</button>)}
          <button type="button" disabled={busy} className={grey} onClick={back} aria-label="Retour arrière"><Delete className="size-7" aria-hidden /></button>
          {["1", "2", "3"].map((k) => <button key={k} type="button" disabled={busy} className={yellow} onClick={() => add(k)}>{k}</button>)}
          <button type="button" disabled={busy} className={grey} onClick={() => add("-")}>-</button>
          <button type="button" disabled={busy} className={`${yellow} col-span-3`} onClick={() => add("0")}>0</button>
          <button type="button" disabled={busy} className={grey} onClick={() => add("T-")}>T-</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy || !v.trim()} onClick={ok} aria-label="Valider"
            className="grid h-14 place-items-center rounded-md bg-green-600 text-white shadow hover:bg-green-500 disabled:opacity-60">
            {busy ? <span className="text-xl font-bold">…</span> : <Check className="size-8" aria-hidden />}
          </button>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Fermer"
            className="grid h-14 place-items-center rounded-md bg-red-600 text-white shadow hover:bg-red-500 disabled:opacity-60"><X className="size-8" aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}
