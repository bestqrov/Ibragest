"use client";

import { useEffect, useRef, useState } from "react";
import { lookupProductsAction } from "@/app/(app)/lookup";

export type LiteProduct = Awaited<ReturnType<typeof lookupProductsAction>>[number];

/** Champ de recherche produit (nom, référence ou code-barres) avec liste de suggestions. */
export function ProductPicker({ placeholder, onPick, noResult }: { placeholder: string; onPick: (p: LiteProduct) => void; noResult: string }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<LiteProduct[]>([]);
  const [open, setOpen] = useState(false);
  const seq = useRef(0);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setList([]); return; }
    const id = ++seq.current;
    const h = setTimeout(async () => { const r = await lookupProductsAction(term); if (id === seq.current) { setList(r); setOpen(true); } }, 250);
    return () => clearTimeout(h);
  }, [q]);

  const pick = (p: LiteProduct) => { onPick(p); setQ(""); setList([]); setOpen(false); ref.current?.focus(); };
  const onEnter = async (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    seq.current++;
    const r = await lookupProductsAction(term);
    if (r.length === 1) pick(r[0]); else { setList(r); setOpen(true); }
  };

  return (
    <div className="relative">
      <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onEnter} onFocus={() => list.length && setOpen(true)}
        placeholder={placeholder} aria-label={placeholder} autoComplete="off" className="input h-12" />
      {open && q.trim().length >= 2 && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {list.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">{noResult}</li>}
          {list.map((p) => (
            <li key={p.productId}>
              <button type="button" onClick={() => pick(p)} className="flex w-full justify-between gap-3 px-4 py-2.5 text-start text-sm hover:bg-slate-50">
                <span><span className="font-medium">{p.name}</span> <span className="text-slate-500">{p.reference}</span></span>
                {p.stockTracked && <span className="text-slate-500 tabular-nums">{p.quantity}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
