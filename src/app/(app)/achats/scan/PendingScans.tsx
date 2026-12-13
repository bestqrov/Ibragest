"use client";

import { Clock, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { AppDialog } from "@/components/AppDialog";
import { dateFmt } from "@/components/ui";
import { fmt, type Dict, type Lang } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import type { listPendingScans } from "@/lib/scans";
import { deleteScanAction } from "./actions";

export function PendingScans({ t, lang, rows }: { t: Dict; lang: Lang; rows: Awaited<ReturnType<typeof listPendingScans>> }) {
  const s = t.purchases.scan;
  const [del, setDel] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <section className="card flex max-h-[34rem] min-w-0 flex-col overflow-hidden">
      <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 font-bold"><Clock className="size-5 text-amber-600" aria-hidden />{s.pending} <span className="ms-auto rounded-full bg-amber-100 px-2.5 py-0.5 text-sm text-amber-900">{rows.length}</span></h2>
      {rows.length === 0 ? <p className="px-4 py-10 text-center text-sm text-slate-500">{s.nonePending}</p> : (
        <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50">
              <Link href={`/achats/scan/${r.id}`} className="min-w-0 flex-1 rounded-lg px-2 py-1.5">
                <span className="flex items-center justify-between gap-2"><span className={`truncate font-semibold ${r.supplier ? "" : "text-slate-500"}`}>{r.supplier || s.noSupplier}</span>{typeof r.total === "number" && <span className="shrink-0 font-bold tabular-nums">{formatMoney(r.total, lang)}</span>}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  {r.invoice && <span dir="ltr">{r.invoice}</span>}<span>{dateFmt(r.at, lang)}</span><span>{fmt(s.by, { u: r.by })}</span>
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${r.todo || !r.lines ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-800"}`}>{r.todo || !r.lines ? fmt(s.toCheck, { n: String(r.todo) }) : s.ready}</span>
                </span>
              </Link>
              <button type="button" onClick={() => setDel(r.id)} aria-label={s.del} title={s.del} className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {del && <AppDialog title={s.del} message={s.confirmDelete} confirmLabel={s.del} cancelLabel={t.common.cancel} busy={busy} onClose={() => setDel(null)}
        onConfirm={() => start(async () => { await deleteScanAction(del); setDel(null); })} />}
    </section>
  );
}
