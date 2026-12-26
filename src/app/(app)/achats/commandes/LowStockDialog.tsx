"use client";

import { ListChecks, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { LiteProduct } from "@/components/ProductPicker";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { lowStockAction } from "./actions";

type Data = Awaited<ReturnType<typeof lowStockAction>>;

/** Articles en rupture ou en alerte à cocher pour les ajouter à la commande. La sélection est gardée d'une recherche à l'autre. */
export function LowStockDialog({ t, supplierId, exceptId, already, onAdd, onClose }: {
  t: Dict; supplierId: string; exceptId: string; already: string[]; onAdd: (l: { p: LiteProduct; quantity: number }[]) => void; onClose: () => void;
}) {
  const a = t.purchases.low;
  const [only, setOnly] = useState(Boolean(supplierId));
  const [q, setQ] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<Map<string, { p: LiteProduct; quantity: number }>>(new Map());
  const have = new Set(already);

  useEffect(() => {
    let live = true;
    const h = setTimeout(async () => {
      try {
        const r = await lowStockAction({ supplierId: only ? supplierId : "", q, exceptId });
        if (live) { setData(r); setFailed(false); }
      } catch { if (live) setFailed(true); }
    }, q ? 250 : 0);
    return () => { live = false; clearTimeout(h); };
  }, [only, q, supplierId, exceptId]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const rows = data?.rows ?? [];
  const free = rows.filter((r) => !have.has(r.p.productId) && !r.covered);
  const allOn = free.length > 0 && free.every((r) => sel.has(r.p.productId));
  const toggle = (list: typeof rows, on: boolean) => setSel((s) => {
    const n = new Map(s);
    for (const r of list) if (on) n.set(r.p.productId, { p: r.p, quantity: r.suggested }); else n.delete(r.p.productId);
    return n;
  });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={a.title} onClick={(e) => e.stopPropagation()} className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-200 p-4">
          <ListChecks className="mt-0.5 size-5 text-amber-600" aria-hidden />
          <div className="min-w-0 flex-1"><h2 className="font-bold">{a.title}</h2><p className="text-xs text-slate-500">{a.sub}</p></div>
          <button type="button" onClick={onClose} aria-label={t.common.close} className="btn h-9 px-2"><X className="size-4" aria-hidden /></button>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 text-sm">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.purchases.addPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
          </div>
          {supplierId && <label className="flex items-center gap-2"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} className="size-4" />{a.onlySupplier}</label>}
          <button type="button" className="btn h-9" disabled={!free.length} onClick={() => toggle(free, !allOn)}>{allOn ? a.noneSel : a.all}</button>
        </div>
        <div className="min-h-40 flex-1 overflow-auto">
          {failed ? <p role="alert" className="p-6 text-center text-red-700">{t.common.serverError}</p>
            : !data ? <p className="p-6 text-center text-slate-500">…</p>
            : !rows.length ? <p className="p-6 text-center text-slate-500">{a.empty}</p> : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr><th className="w-10" /><th className="px-3 py-2 text-start">{t.common.product}</th><th className="px-3 py-2 text-end">{a.stock}</th><th className="px-3 py-2 text-end">{a.alert}</th><th className="px-3 py-2 text-end">{a.onOrder}</th><th className="px-3 py-2 text-end">{a.suggested}</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const inList = have.has(r.p.productId), on = inList || sel.has(r.p.productId), cid = `low-${r.p.productId}`;
                  return (
                    <tr key={r.p.productId} className={`border-t border-slate-100 ${inList ? "opacity-60" : on ? "bg-violet-50" : ""}`}>
                      <td className="ps-4"><input id={cid} type="checkbox" checked={on} disabled={inList} onChange={(e) => toggle([r], e.target.checked)} className="size-4" /></td>
                      <td className="px-3 py-2"><label htmlFor={cid} className="block cursor-pointer"><span className="font-medium">{r.p.name}</span><span className="block text-xs text-slate-500">{r.p.reference}{inList && ` · ${a.inList}`}</span></label></td>
                      <td className={`px-3 py-2 text-end tabular-nums ${r.p.quantity <= 0 ? "font-semibold text-red-700" : "text-amber-700"}`} dir="ltr">{r.p.quantity}</td>
                      <td className="px-3 py-2 text-end tabular-nums">{r.alert}</td>
                      <td className="px-3 py-2 text-end tabular-nums">{r.onOrder || "—"}</td>
                      <td className="px-3 py-2 text-end font-semibold tabular-nums">{r.suggested}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {data && data.total > rows.length && <p className="p-3 text-center text-xs text-amber-800">{fmt(a.more, { n: String(data.total), m: String(rows.length) })}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
          <button type="button" onClick={onClose} className="btn h-11">{t.common.cancel}</button>
          <button type="button" disabled={!sel.size} onClick={() => { onAdd([...sel.values()]); onClose(); }} className="btn btn-primary h-11">{fmt(a.add, { n: String(sel.size) })}</button>
        </div>
      </div>
    </div>
  );
}
