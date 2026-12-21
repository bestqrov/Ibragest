"use client";

import { Barcode, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { lookupProductsAction } from "@/app/(app)/lookup";
import { formatMoney } from "@/lib/money";
import { CameraScan } from "./CameraScan";

export type LiteProduct = Awaited<ReturnType<typeof lookupProductsAction>>[number];

/**
 * Champ produit unique pour la douchette et la saisie au clavier :
 * - code-barres scanné (+ Entrée) : l'article est ajouté directement ;
 * - nom ou référence : suggestions dès 2 lettres, flèches ↑ ↓ puis Entrée (ou clic).
 */
export function ProductPicker({ placeholder, onPick, noResult, autoFocus }: { placeholder: string; onPick: (p: LiteProduct) => void; noResult: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<LiteProduct[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const seq = useRef(0);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setList([]); return; }
    const id = ++seq.current;
    const h = setTimeout(async () => { const r = await lookupProductsAction(term); if (id === seq.current) { setList(r); setHi(0); setOpen(true); } }, 200);
    return () => clearTimeout(h);
  }, [q]);

  const pick = (p: LiteProduct) => { onPick(p); setQ(""); setList([]); setOpen(false); setHi(0); ref.current?.focus(); };
  const onKey = async (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && list.length) { e.preventDefault(); setOpen(true); setHi((h) => Math.min(list.length - 1, h + 1)); return; }
    if (e.key === "ArrowUp" && list.length) { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); return; }
    if (e.key === "Escape") { setOpen(false); return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    // Liste déjà affichée pour ce texte : Entrée prend la ligne surlignée
    if (open && list.length && list[hi]) return pick(list[hi]);
    await find(term);
  };
  /** Code-barres exact ou référence : ajout direct ; sinon liste des suggestions. */
  const find = async (term: string) => {
    seq.current++;
    const r = await lookupProductsAction(term);
    const exact = r.find((p) => p.barcode === term || p.reference.toLowerCase() === term.toLowerCase());
    if (exact) pick(exact); else if (r.length === 1) pick(r[0]); else { setList(r); setHi(0); setOpen(true); }
  };

  return (
    <div className="flex gap-2"><CameraScan className="size-12" onCode={(c) => { setQ(c); void find(c); }} />
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
      <Barcode className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
      <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} onFocus={() => list.length && setOpen(true)} autoFocus={autoFocus}
        placeholder={placeholder} aria-label={placeholder} autoComplete="off" role="combobox" aria-expanded={open} aria-controls="product-picker-list"
        className="input h-12 px-10" />
      {open && q.trim().length >= 2 && (
        <ul id="product-picker-list" role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {list.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">{noResult}</li>}
          {list.map((p, i) => (
            <li key={p.productId} role="option" aria-selected={i === hi}>
              <button type="button" onMouseEnter={() => setHi(i)} onClick={() => pick(p)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start text-sm ${i === hi ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                <span className="min-w-0"><span className="font-medium">{p.name}</span> <span className="text-slate-500">{p.reference}</span></span>
                <span className="flex shrink-0 items-center gap-3 tabular-nums">
                  {p.stockTracked && <span className={p.quantity > 0 ? "text-slate-500" : "text-red-600"}>{p.quantity}</span>}
                  <span className="font-semibold">{formatMoney(p.sellingPrice, "fr")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
    </div>
  );
}
