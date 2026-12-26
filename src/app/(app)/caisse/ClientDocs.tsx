"use client";

import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { dateFmt } from "@/components/ui";
import { fmt, type Dict, type Lang } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import type { SaleRow } from "@/lib/sales";
import { clientSalesAction } from "./actions";

export const DOCS = ["ticket", "facture", "bl"] as const;
export type DocType = (typeof DOCS)[number];
export const docUrl = (d: DocType, id: string) => (d === "ticket" ? `/ticket/${id}` : d === "bl" ? `/facture/${id}?type=bl` : `/facture/${id}`);

/** Ventes validées du client : on choisit une vente pour ouvrir son ticket, sa facture ou son BL. */
export function ClientDocs({ t, lang, client, initialDoc, onClose }: {
  t: Dict; lang: Lang; client: { id: string; name: string }; initialDoc: DocType; onClose: () => void;
}) {
  const V = t.caisse.v;
  const m = (v: number) => formatMoney(v, lang);
  // Choix propre à cette liste : ne change pas le document retenu pour la vente en cours
  const [doc, onDoc] = useState(initialDoc);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ rows: SaleRow[]; page: number; pages: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    clientSalesAction(client.id, page).then((r) => { if (live) setData(r); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [client.id, page]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={V.docs[doc]} className="fixed inset-0 z-50 flex flex-col bg-slate-100 text-slate-900">
      <div className="flex flex-wrap items-center gap-3 bg-[#1c2131] px-4 py-2 text-white">
        <div role="radiogroup" aria-label={V.docTitle} className="flex gap-1">
          {DOCS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={doc === d} onClick={() => onDoc(d)}
              className={`h-10 rounded-md px-4 text-sm font-semibold ${doc === d ? "bg-blue-600" : "bg-white/10 hover:bg-white/20"}`}>{V.docs[d]}</button>
          ))}
        </div>
        <strong className="text-lg">{client.name}</strong>
        <button type="button" autoFocus onClick={onClose} className="ms-auto h-10 rounded-md bg-white/10 px-4 text-sm font-semibold hover:bg-white/20">{V.docBack}</button>
      </div>
      <div className="flex-1 overflow-auto p-4 lg:p-6">
        <div className="mx-auto max-w-5xl overflow-x-auto rounded-xl bg-white shadow">
          <table className="w-full text-sm">
            <thead className="bg-[#2b2350] text-xs text-white">
              <tr>
                <th className="px-4 py-3 text-start">{V.number}</th>
                <th className="px-4 py-3 text-start">{t.common.date}</th>
                <th className="px-4 py-3 text-end">{V.total}</th>
                <th className="px-4 py-3 text-end">{t.common.remaining}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {(failed || !data || !data.rows.length) && (
                <tr><td colSpan={5} role={failed ? "alert" : "status"} className="px-4 py-12 text-center text-slate-500">{failed ? t.common.serverError : data ? V.docNone : "…"}</td></tr>
              )}
              {!failed && data?.rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-200 hover:bg-blue-50">
                  <td className="px-4 py-2.5 font-semibold">{r.saleNumber}{r.isReturn && <span className="ms-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">{V.retour}</span>}{r.withReturn && <span className="ms-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">+ {V.retour}</span>}</td>
                  <td className="px-4 py-2.5">{dateFmt(r.date, lang)}</td>
                  <td className="px-4 py-2.5 text-end font-semibold tabular-nums">{m(r.total)}</td>
                  <td className="px-4 py-2.5 text-end tabular-nums">{r.reste ? m(r.reste) : "—"}</td>
                  <td className="px-4 py-2 text-end">
                    <a href={docUrl(doc, r.id)} target="_blank" className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700">
                      <Printer className="size-4" aria-hidden />{V.docs[doc]}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && data.pages > 1 && (
          <div className="mx-auto mt-4 flex max-w-5xl items-center justify-center gap-3 text-sm">
            <button type="button" className="btn h-9" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t.common.prev}</button>
            <span>{fmt(t.common.pageOf, { p: String(data.page), n: String(data.pages) })}</span>
            <button type="button" className="btn h-9" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>{t.common.next}</button>
          </div>
        )}
      </div>
    </div>
  );
}
