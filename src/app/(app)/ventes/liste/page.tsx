import { ClipboardList, Pencil, Clock, FileText, Hash, Receipt, RotateCcw, Search, ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill, periodPresets, DateRange } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { listSales } from "@/lib/sales";
import { getCurrentUser } from "@/lib/auth";

type SP = { q?: string; from?: string; to?: string; status?: string; page?: string };

export default async function VentesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const s = t.sales;
  const P = t.expenses.presets;
  const m = (v: number) => formatMoney(v, lang);
  const canEdit = (await getCurrentUser())?.permissions.cancelSales ?? false;
  const r = await listSales({ q: sp.q, from: sp.from, to: sp.to, status: sp.status, page: Number(sp.page) || 1 });
  const pr = periodPresets(todayStr());
  const green = "border-emerald-600 bg-emerald-600 text-white";
  const link = (o: Partial<SP>) => `/ventes/liste?${new URLSearchParams(Object.entries({ q: sp.q, from: sp.from, to: sp.to, status: sp.status, ...o }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Receipt} grad="from-emerald-500 to-green-700" title={s.title} sub={s.subtitle}>
        <Link href="/ventes/documents?kind=devis" className="btn h-12"><FileText className="size-4" aria-hidden />{t.quotes.devis}</Link>
        <Link href="/ventes/documents?kind=commande" className="btn h-12"><ClipboardList className="size-4" aria-hidden />{t.quotes.commande}</Link>
        <MainButton href="/caisse" grad="from-emerald-500 to-green-700" icon={ShoppingCart}>{t.modules.caisse}</MainButton>
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-3">
        <ColorTile icon={Receipt} grad="from-emerald-500 to-green-700" label={s.sumTotal} value={m(r.sumTotal)} />
        <ColorTile icon={Hash} grad="from-slate-600 to-slate-800" label={s.count} value={String(r.total)} />
        <ColorTile icon={Clock} grad="from-amber-400 to-orange-600" label={s.sumReste} value={m(r.sumReste)} />
      </div>

      <section className="card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Pill href={link({ from: "", to: "" })} on={!sp.from && !sp.to} active={green}>{t.common.all}</Pill>
          {(["today", "month", "last", "year"] as const).map((k) => (
            <Pill key={k} href={link({ from: pr[k][0], to: pr[k][1] })} on={sp.from === pr[k][0] && sp.to === pr[k][1]} active={green}>{P[k]}</Pill>
          ))}
          <span className="mx-1 h-6 w-px bg-slate-200" />
          {([["completed", s.statusCompleted], ["cancelled", s.statusCancelled], ["all", s.statusAll]] as const).map(([k, label]) => (
            <Pill key={k} href={link({ status: k })} on={(sp.status ?? "completed") === k} active="border-slate-800 bg-slate-800 text-white">{label}</Pill>
          ))}
        </div>
        <form className="flex flex-wrap items-center gap-2" role="search">
          <div className="relative min-w-0 flex-[1_1_260px]">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={sp.q} placeholder={s.searchPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
          </div>
          <DateRange from={sp.from} to={sp.to} fromLabel={t.common.from} toLabel={t.common.to} />
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          <button className="btn btn-primary h-9 px-4">{t.common.filter}</button>
        </form>
      </section>

      <section className="card overflow-hidden">
        {r.rows.length === 0 ? <p className="py-14 text-center text-slate-500">{t.common.noResult}</p> : (
          <ul className="divide-y divide-slate-100">
            {r.rows.map((x) => {
              const off = x.status === "cancelled";
              return (
                <li key={x.id} className="flex items-center">
                  <Link href={`/ventes/${x.id}`} className={`grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1fr)_auto_auto] ${off ? "opacity-60" : ""}`}>
                    <span className={`grid size-10 place-items-center rounded-lg ${x.isReturn ? "bg-amber-100 text-amber-700" : off ? "bg-slate-100 text-slate-500" : "bg-emerald-100 text-emerald-700"}`}>
                      {x.isReturn ? <RotateCcw className="size-5" aria-hidden /> : <Receipt className="size-5" aria-hidden />}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">{x.saleNumber}
                        {x.isReturn && <span className="rounded-md bg-amber-100 px-1.5 text-xs text-amber-900">{s.returnBadge}</span>}
                        {x.withReturn && <span className="rounded-md bg-amber-100 px-1.5 text-xs text-amber-900">{s.withReturn}</span>}
                        {off && <span className="rounded-md bg-red-100 px-1.5 text-xs text-red-800">{s.cancelled}</span>}
                      </span>
                      <span className="block text-xs text-slate-500">{dateFmt(x.date, lang)} · {t.common.methods[x.method as keyof typeof t.common.methods]}{x.by && ` · ${x.by}`}</span>
                    </span>
                    <span className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
                      <UserRound className="size-4 shrink-0 text-slate-400" aria-hidden />
                      <span className="truncate">{x.clientName || <span className="text-slate-400">{s.counter}</span>}</span>
                    </span>
                    <span className="hidden text-end sm:block">{x.reste > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">{t.common.remaining} {m(x.reste)}</span>}</span>
                    <span className="text-end text-base font-bold tabular-nums">{m(x.total)}</span>
                  </Link>
                  {canEdit && !off && !x.isReturn && (
                    <Link href={`/caisse?edit=${x.id}`} title="Modifier en caisse" aria-label="Modifier en caisse"
                      className="me-3 grid size-10 shrink-0 place-items-center rounded-lg bg-blue-600 text-white hover:bg-blue-700"><Pencil className="size-4" aria-hidden /></Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, from: sp.from, to: sp.to, status: sp.status })} />
      </section>
    </main>
  );
}
