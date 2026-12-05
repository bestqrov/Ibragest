import { ClipboardList, FileText, Plus, Search } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { asQuoteKind, listQuotes } from "@/lib/quotes";
import { STATUS_COLORS } from "./status";

type SP = { kind?: string; status?: string; q?: string; page?: string };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireSession();
  const sp = await searchParams;
  const kind = asQuoteKind(sp.kind);
  const { lang, t } = await getDict();
  const Q = t.quotes;
  const status = sp.status ?? "open";
  const r = await listQuotes(kind, { status, q: sp.q, page: Number(sp.page) || 1 });
  const m = (v: number) => formatMoney(v, lang);
  const link = (o: Partial<SP>) => `?${new URLSearchParams(Object.entries({ kind, status, q: sp.q, ...o }).filter(([, v]) => v) as [string, string][])}`;
  const Icon = kind === "devis" ? FileText : ClipboardList;

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Icon} grad="from-emerald-500 to-green-700" title={Q[kind]} sub={Q.sub}>
        <MainButton href={`/ventes/documents/new?kind=${kind}`} grad="from-emerald-500 to-green-700" icon={Plus}>{kind === "devis" ? Q.newDevis : Q.newCommande}</MainButton>
      </PageHead>

      <nav className="flex flex-wrap gap-2">
        {(["devis", "commande"] as const).map((k) => <Pill key={k} href={`?kind=${k}`} on={kind === k} active="border-emerald-700 bg-emerald-700 text-white">{Q[k]}</Pill>)}
        <Link href="/ventes" className="ms-auto text-sm font-semibold text-emerald-700 hover:underline">{t.modules.ventes} →</Link>
      </nav>

      <div className="grid gap-3 sm:grid-cols-4">
        {(["open", "ordered", "delivered", "cancelled"] as const).filter((k) => kind === "devis" || k !== "ordered").map((k) => (
          <ColorTile key={k} icon={Icon} href={link({ status: k, page: "" })} grad={k === "open" ? "from-sky-500 to-blue-700" : k === "ordered" ? "from-indigo-500 to-violet-700" : k === "delivered" ? "from-emerald-500 to-green-700" : "from-slate-500 to-slate-700"}
            label={`${Q.status[k]} · ${r.byStatus[k]?.n ?? 0}`} value={m(r.byStatus[k]?.v ?? 0)} />
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
          {(["open", "ordered", "delivered", "cancelled", "all"] as const).filter((k) => kind === "devis" || k !== "ordered").map((k) => (
            <Pill key={k} href={link({ status: k, page: "" })} on={status === k} active="border-slate-800 bg-slate-800 text-white">{Q.status[k]}</Pill>
          ))}
          <form className="relative ms-auto min-w-0 flex-[0_1_280px]" role="search">
            <input type="hidden" name="kind" value={kind} /><input type="hidden" name="status" value={status} />
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={sp.q} placeholder={Q.searchPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
          </form>
        </div>
        {r.rows.length === 0 ? <p className="py-14 text-center text-slate-500">{t.common.noResult}</p> : (
          <ul className="divide-y divide-slate-100">
            {r.rows.map((x) => (
              <li key={x.id}>
                <Link href={`/ventes/documents/${x.id}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="font-semibold">{x.number}</span> <span className="text-slate-600">· {x.clientName || Q.noClient}</span>
                    <span className="block text-xs text-slate-500">{dateFmt(x.date, lang, false)} · {x.count} {Q.lines}{x.saleNumber && ` · ${x.saleNumber}`}</span>
                  </span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_COLORS[x.status]}`}>{Q.status[x.status]}</span>
                  <span className="text-end font-bold tabular-nums">{m(x.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ kind, status, q: sp.q })} />
      </section>
    </main>
  );
}
