"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { ProductForm } from "../articles/ProductForm";
import type { Dict } from "@/i18n/dictionaries";
import type { PosProduct } from "@/lib/sales";
import { posProductAction, productSheetAction } from "./actions";

type Sheet = Exclude<Awaited<ReturnType<typeof productSheetAction>>, null>;

/** « Fiche Produit » complète (Informations, Tarif, Code Barre, Composants) ouverte par-dessus la caisse. */
export function ProductSheet({ t, id, onSaved, onClose }: { t: Dict; id: string; onSaved: (p: PosProduct) => void; onClose: () => void }) {
  const [data, setData] = useState<Sheet | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    productSheetAction(id).then((r) => { if (live) { if (r) setData(r); else setFailed(true); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [id]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-2 sm:p-3">
      <div role="dialog" aria-modal="true" aria-label={t.articles.editProduct} className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-slate-100 text-slate-900 shadow-2xl">
        <div className="relative shrink-0 bg-gradient-to-b from-green-600 to-green-950 px-12 py-2 text-center text-xl font-bold text-white">
          {t.articles.editProduct}
          <button type="button" onClick={onClose} aria-label={t.caisse.close} className="absolute end-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md hover:bg-white/20"><X className="size-5" aria-hidden /></button>
        </div>
        <div className="overflow-y-auto p-3">
          {data
            ? <ProductForm t={t} product={data.product} families={data.families} suppliers={data.suppliers} priceTypes={data.priceTypes} saved={false}
                onCancel={onClose} onSaved={() => { posProductAction(id).then((p) => { if (p) onSaved(p); else onClose(); }).catch(onClose); }} />
            : <p role={failed ? "alert" : "status"} className="py-16 text-center text-slate-500">{failed ? t.common.serverError : "…"}</p>}
        </div>
      </div>
    </div>
  );
}
