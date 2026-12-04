"use client";

import { Check, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import type { Dict } from "@/i18n/dictionaries";
import { addPriceTypeAction, deletePriceTypeAction, renamePriceTypeAction } from "./priceTypeActions";

type Row = { id: string; name: string };

/** Types de tarif (TypeTarifs) : ajouter, renommer, supprimer. Les prix se saisissent dans l'onglet Tarif de chaque produit. */
export function PriceTypes({ t, initial }: { t: Dict; initial: Row[] }) {
  const p = t.settings.priceTypes;
  const [rows, setRows] = useState(initial);
  const [names, setNames] = useState<Record<string, string>>({});
  const [add, setAdd] = useState("");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const done = (r: { error: string | null; rows: Row[] }) => { setRows(r.rows); setErr(r.error ? (p.err as Record<string, string>)[r.error] ?? r.error : ""); if (!r.error) setNames({}); };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-slate-500">{p.hint}</p>
      {rows.length === 0 && <p className="text-sm text-slate-500">{p.empty}</p>}
      {rows.map((r) => (
        <div key={r.id} className="flex gap-2">
          <input value={names[r.id] ?? r.name} onChange={(e) => setNames({ ...names, [r.id]: e.target.value })} maxLength={60} aria-label={p.name} className="input min-w-0 flex-1" />
          {names[r.id] !== undefined && names[r.id] !== r.name && (
            <button type="button" disabled={pending} className="btn shrink-0" aria-label={t.common.save} onClick={() => start(async () => done(await renamePriceTypeAction(r.id, names[r.id])))}><Check className="size-4" aria-hidden /></button>
          )}
          <button type="button" disabled={pending} className="btn shrink-0 text-red-700" aria-label={t.common.remove}
            onClick={() => window.confirm(p.confirmDelete.replace("{n}", r.name)) && start(async () => done(await deletePriceTypeAction(r.id)))}><Trash2 className="size-4" aria-hidden /></button>
        </div>
      ))}
      <div className="flex gap-2 border-t border-slate-100 pt-2">
        <input value={add} onChange={(e) => setAdd(e.target.value)} maxLength={60} placeholder={p.newPh} className="input min-w-0 flex-1"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (add.trim()) start(async () => { done(await addPriceTypeAction(add)); setAdd(""); }); } }} />
        <button type="button" disabled={pending || !add.trim()} className="btn btn-primary shrink-0" onClick={() => start(async () => { done(await addPriceTypeAction(add)); setAdd(""); })}><Plus className="size-4" aria-hidden />{t.common.add}</button>
      </div>
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    </div>
  );
}
