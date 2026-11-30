import { Receipt, Hash, ShoppingBag, Banknote, TrendingUp, Wallet, Scale, Truck, Clock, Users, Factory } from "lucide-react";
import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { DashboardDetails } from "@/components/DashboardDetails";
import { Stat, Table, Td, Th, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { can, requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { statistics } from "@/lib/stats";

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const user = await requirePermission("viewStatistics");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const s = t.stats;
  const today = todayStr();
  const from = sp.from ?? today.slice(0, 8) + "01";
  const to = sp.to ?? today;
  const r = await statistics(from, to);
  const m = (v: number) => formatMoney(v, lang);
  const showCost = can(user, "viewPurchasePrices");
  const max = Math.max(1, ...r.byDay.map((d) => d.total));
  const presets = [
    [s.today, today, today], [s.week, todayStr(-6), today], [s.month, today.slice(0, 8) + "01", today], [s.year, today.slice(0, 5) + "01-01", today],
  ];
  return (
    <>
      <Topbar title={s.title} lang={lang} t={t} />
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <form className="card flex flex-wrap items-end gap-3 p-3">
          <div className="flex flex-wrap gap-2">
            {presets.map(([label, f, tt]) => (
              <Link key={label} href={`?from=${f}&to=${tt}`} className={`btn h-9 ${f === from && tt === to ? "border-brand-600 bg-brand-50 text-brand-700" : ""}`}>{label}</Link>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.from}<input type="date" name="from" defaultValue={from} className="input" /></label>
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.to}<input type="date" name="to" defaultValue={to} className="input" /></label>
          <button className="btn">{t.common.filter}</button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat icon={Receipt} accent="blue" label={s.revenue} value={m(r.revenue)} />
          <Stat icon={Hash} accent="slate" label={s.salesCount} value={String(r.salesCount)} />
          <Stat icon={ShoppingBag} accent="violet" label={s.avgTicket} value={m(r.salesCount ? Math.round(r.revenue / r.salesCount) : 0)} />
          <Stat icon={Banknote} accent="green" label={s.collected} value={m(r.collected)} tone="green" />
          {showCost && <Stat icon={TrendingUp} accent="violet" label={s.grossMargin} value={m(r.grossMargin)} tone={r.grossMargin < 0 ? "red" : "green"} />}
          <Stat icon={Wallet} accent="red" label={s.expenses} value={m(r.expenses)} />
          {showCost && <Stat icon={Scale} accent="green" label={s.netResult} value={m(r.netResult)} tone={r.netResult < 0 ? "red" : "green"} />}
          <Stat icon={Truck} accent="cyan" label={s.purchases} value={m(r.purchases)} />
          <Stat icon={Clock} accent="amber" label={s.creditGiven} value={m(r.creditGiven)} tone={r.creditGiven ? "amber" : undefined} />
          <Stat icon={Users} accent="amber" label={s.clientDebt} value={m(r.clientDebt)} tone={r.clientDebt ? "red" : undefined} />
          <Stat icon={Factory} accent="slate" label={s.supplierDebt} value={m(r.supplierDebt)} tone={r.supplierDebt ? "amber" : undefined} />
        </div>
        {showCost && <p className="text-xs text-slate-500">{s.costNote}</p>}

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">{s.byDay}</h2>
          {r.byDay.length === 0 ? <p className="py-8 text-center text-slate-500">{t.common.empty}</p> : (
            <div className="flex h-56 items-end gap-1 overflow-x-auto border-b border-slate-200" dir="ltr">
              {r.byDay.map((d) => (
                <div key={d.day} className="flex h-full min-w-6 flex-1 flex-col justify-end" title={`${d.day} — ${m(d.total)} (${d.count})`}>
                  <div className="rounded-t-[4px] bg-blue-500 hover:bg-brand-600" style={{ height: `${Math.max(2, (d.total / max) * 100)}%` }} />
                </div>
              ))}
            </div>
          )}
          {r.byDay.length > 0 && <div className="mt-2 flex justify-between text-xs text-slate-500" dir="ltr"><span>{r.byDay[0].day}</span><span>{r.byDay.at(-1)!.day}</span></div>}
        </section>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="card overflow-hidden">
            <h2 className="px-4 py-3 font-semibold">{s.topProducts}</h2>
            <Table empty={r.topProducts.length === 0 && t.common.empty}
              head={<><Th>{t.common.product}</Th><Th end>{s.qty}</Th><Th end>{t.common.total}</Th>{showCost && <Th end>{s.margin}</Th>}</>}>
              {r.topProducts.map((p, i) => (
                <tr key={i}><Td>{p.name}</Td><Td end>{p.qty}</Td><Td end className="font-semibold">{m(p.total)}</Td>{showCost && <Td end>{m(p.margin)}</Td>}</tr>
              ))}
            </Table>
          </section>
          <section className="card p-4">
            <h2 className="mb-3 font-semibold">{s.byMethod}</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {r.byMethod.map((x) => (
                <li key={x.method} className="flex justify-between"><span>{t.common.methods[x.method as keyof typeof t.common.methods] ?? x.method}</span><span className="font-semibold tabular-nums">{m(x.total)}</span></li>
              ))}
              {r.byMethod.length === 0 && <li className="text-slate-500">{t.common.empty}</li>}
            </ul>
          </section>
        </div>
        <DashboardDetails user={user} lang={lang} t={t} />
      </main>
    </>
  );
}
