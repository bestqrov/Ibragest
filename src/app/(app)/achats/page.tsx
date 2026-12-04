import { Clock, FileText, Hash, Plus, Search, Truck } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill, periodPresets } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listPurchases } from "@/lib/purchases";

type SP = { q?: string; from?: string; to?: string; page?: string };

export default async function AchatsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("managePurchases");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const a = t.purchases;
  const P = t.expenses.presets;
  const m = (v: number) => formatMoney(v, lang);
  const r = await listPurchases({ q: sp.q, from: sp.from, to: sp.to, page: Number(sp.page) || 1 });
  const pr = periodPresets(todayStr());
  const blue = "border-indigo-600 bg-indigo-600 text-white";
  const link = (o: Partial<SP>) => `/achats?${new URLSearchParams(Object.entries({ q: sp.q, from: sp.from, to: sp.to, ...o }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Truck} grad="from-indigo-500 to-blue-700" title={a.title} sub={a.subtitle}>
        <Link href="/achats/comptoir" className="btn h-12"><Truck className="size-4" aria-hidden />{a.comptoir}</Link>
        <Link href="/achats/commandes" className="btn h-12"><FileText className="size-4" aria-hidden />{a.orders}</Link>
        <MainButton href="/achats/new" grad="from-indigo-500 to-blue-700" icon={Plus}>{a.new}</MainButton>
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-3">
        <ColorTile icon={Truck} grad="from-indigo-500 to-blue-700" label={a.sumTotal} value={m(r.sumTotal)} />
        <ColorTile icon={Hash} grad="from-slate-600 to-slate-800" label={a.count} value={String(r.total)} />
        <ColorTile icon={Clock} grad="from-rose-500 to-red-700" label={a.sumRemaining} value={m(r.sumRemaining)} href="/fournisseurs?debt=1" />
      </div>

      <section className="card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Pill href={link({ from: "", to: "" })} on={!sp.from && !sp.to} active={blue}>{t.common.all}</Pill>
          {(["today", "month", "last", "year"] as const).map((k) => (
            <Pill key={k} href={link({ from: pr[k][0], to: pr[k][1] })} on={sp.from === pr[k][0] && sp.to === pr[k][1]} active={blue}>{P[k]}</Pill>
          ))}
        </div>
        <form className="flex flex-wrap items-center gap-2" role="search">
          <div className="relative min-w-0 flex-[1_1_260px]">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={sp.q} placeholder={a.searchPh} aria-label={t.common.search} className="input ps-11" />
          </div>
          <input type="date" name="from" defaultValue={sp.from} aria-label={t.common.from} className="input w-auto" />
          <span className="text-slate-400">→</span>
          <input type="date" name="to" defaultValue={sp.to} aria-label={t.common.to} className="input w-auto" />
          <button className="btn">{t.common.filter}</button>
        </form>
      </section>

      <section className="card overflow-hidden">
        {r.rows.length === 0 ? <p className="py-14 text-center text-slate-500">{sp.q || sp.from || sp.to ? t.common.noResult : t.common.empty}</p> : (
          <ul className="divide-y divide-slate-100">
            {r.rows.map((x) => (
              <li key={x.id}>
                <Link href={`/achats/${x.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1fr)_auto_auto]">
                  <span className="grid size-10 place-items-center rounded-lg bg-indigo-100 text-indigo-700"><FileText className="size-5" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{x.number}{x.isReturn && <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{a.returnBadge}</span>}</span>
                    <span className="block text-xs text-slate-500">{dateFmt(x.date, lang, false)}{x.supplierInvoice && ` · ${a.supplierInvoice} ${x.supplierInvoice}`}</span>
                  </span>
                  <span className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
                    <Truck className="size-4 shrink-0 text-slate-400" aria-hidden /><span className="truncate">{x.supplierName || "—"}</span>
                  </span>
                  <span className="hidden text-end sm:block">
                    {x.remaining > 0
                      ? <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">{t.common.remaining} {m(x.remaining)}</span>
                      : <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">{t.parties.settled}</span>}
                  </span>
                  <span className="text-end text-base font-bold tabular-nums">{m(x.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, from: sp.from, to: sp.to })} />
      </section>
    </main>
  );
}
