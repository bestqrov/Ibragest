import { AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, CircleDollarSign, Clock, Factory, CheckCircle2, Package, Receipt, TrendingUp, Truck, Users, Wallet, Warehouse } from "lucide-react";
import Link from "next/link";
import { SalesChart } from "@/components/SalesChart";
import { Stat, dateFmt } from "@/components/ui";
import { can } from "@/lib/auth";
import { dashboardData } from "@/lib/dashboard";
import { formatMoney } from "@/lib/money";
import { categoryLabel } from "@/lib/expenseTypes";
import type { Dict, Lang } from "@/i18n/dictionaries";
import type { CurrentUser } from "@/lib/auth";

/** Détails du jour et du mois (anciennement sous l'accueil, affichés dans Statistiques). */
export async function DashboardDetails({ user, lang, t }: { user: CurrentUser; lang: Lang; t: Dict }) {
  const d = await dashboardData();
  const D = t.dash;
  const m = (v: number) => formatMoney(v, lang);
  const seeCost = can(user, "viewPurchasePrices");
  const seeStats = can(user, "viewStatistics");
  const trend = d.lastMonthTotal ? Math.round(((d.month.total - d.lastMonthTotal) / d.lastMonthTotal) * 100) : null;
  return (
    <div className="flex flex-col gap-6">
        <h2 className="text-lg font-bold tracking-tight">{D.details}</h2>

        {/* Aujourd'hui */}
        <Section title={D.today}>
          <Stat icon={Receipt} accent="blue" label={D.salesToday} value={m(d.today.total)} sub={`${d.today.count} ${D.sales}${d.heldCount ? ` · ${d.heldCount} ${D.held}` : ""}`} />
          <Stat icon={Banknote} accent="green" label={D.cashToday} value={m(d.today.cashIn)}
            sub={<>{d.today.credit > 0 && <>{D.credit} : {m(d.today.credit)} · </>}{D.payments} : {m(d.today.clientPayments)}</>} />
          {seeStats && <Stat icon={Wallet} accent="red" label={D.expensesToday} value={m(d.today.expenses)} />}
          {seeCost && <Stat icon={TrendingUp} accent="violet" label={D.profitToday} value={m(d.today.net)} tone={d.today.net < 0 ? "red" : "green"} sub={D.profitNote} />}
        </Section>

        {seeStats && (
          <>
            {/* Ce mois */}
            <Section title={D.month}>
              <Stat icon={CircleDollarSign} accent="blue" label={D.salesMonth} value={m(d.month.total)}
                sub={trend === null ? `${d.month.count} ${D.sales}` : (
                  <span className={`inline-flex items-center gap-1 font-medium ${trend >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                    {trend >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
                    <span dir="ltr">{trend > 0 ? "+" : ""}{trend}%</span> <span className="font-normal text-slate-500">{D.vsLast}</span>
                  </span>
                )} />
              <Stat icon={Wallet} accent="red" label={D.expensesMonth} value={m(d.month.expenses)} />
              {seeCost && <Stat icon={TrendingUp} accent="violet" label={D.profitMonth} value={m(d.month.net)} tone={d.month.net < 0 ? "red" : "green"} />}
              <Stat icon={Truck} accent="cyan" label={D.purchasesMonth} value={m(d.month.purchases)} />
            </Section>

            {/* Graphique + soldes */}
            <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Panel title={D.chartTitle} action={<Link href="/statistiques" className="text-sm text-brand-700 hover:underline">{t.modules.statistiques}</Link>}>
                <SalesChart days={d.days} lang={lang} salesLabel={D.sales} />
              </Panel>
              <div className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <LinkStat href="/clients?debt=1"><Stat icon={Users} accent="amber" label={D.clientDebt} value={m(d.clientDebt)} tone={d.clientDebt ? "red" : undefined} sub={`${d.clientDebtCount} ${D.clients}`} /></LinkStat>
                <LinkStat href="/fournisseurs?debt=1"><Stat icon={Factory} accent="slate" label={D.supplierDebt} value={m(d.supplierDebt)} tone={d.supplierDebt ? "amber" : undefined} /></LinkStat>
                {seeCost && <LinkStat href="/stock"><Stat icon={Warehouse} accent="cyan" label={D.stockValue} value={m(d.stockValue)} /></LinkStat>}
                <LinkStat href="/stock?filter=alert"><Stat icon={AlertTriangle} accent={d.alertCount ? "amber" : "green"} label={D.lowStock} value={String(d.alertCount)} sub={D.products} /></LinkStat>
              </div>
            </div>
          </>
        )}

        {/* Listes */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={D.recent} action={<Link href="/ventes/liste" className="text-sm text-brand-700 hover:underline">{D.seeAll}</Link>}>
            {d.recent.length === 0 ? <Empty text={D.noSales} /> : (
              <ul className="-mx-2 divide-y divide-slate-100">
                {d.recent.map((s) => (
                  <li key={s.id}>
                    <Link href={`/ventes/${s.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><Receipt className="size-4" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{s.number} <span className="font-normal text-slate-500">· {s.client || D.counter}</span></span>
                        <span className="block text-xs text-slate-500">{dateFmt(s.date, lang)} · {t.common.methods[s.method as keyof typeof t.common.methods]}</span>
                      </span>
                      <span className="text-end">
                        <span className="block text-sm font-semibold tabular-nums">{m(s.total)}</span>
                        {s.reste > 0 && <span className="block text-xs text-amber-700">{t.common.remaining} {m(s.reste)}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={D.lowStock} action={<Link href="/stock?filter=alert" className="text-sm text-brand-700 hover:underline">{D.seeAll}</Link>}>
            {d.lowStock.length === 0 ? <Empty text={D.allGood} good /> : (
              <ul className="-mx-2 divide-y divide-slate-100">
                {d.lowStock.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-2 py-2.5">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${p.quantity <= 0 ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"}`}><Package className="size-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.quantity <= 0 ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"}`}>
                      {p.quantity} / {p.alert}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {seeStats && (
            <>
              <Panel title={D.top}>
                {d.top.length === 0 ? <Empty text={D.noData} /> : (
                  <ol className="flex flex-col gap-3">
                    {d.top.map((p, i) => (
                      <li key={i} className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="truncate"><span className="me-2 text-slate-400">{i + 1}.</span>{p.name} <span className="text-xs text-slate-500">× {p.qty}</span></span>
                          <span className="font-semibold tabular-nums">{m(p.total)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(p.total / d.top[0].total) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ol>
                )}
              </Panel>

              <Panel title={D.expByCat} action={<Link href="/depenses" className="text-sm text-brand-700 hover:underline">{D.seeAll}</Link>}>
                {d.expByCat.length === 0 ? <Empty text={D.noData} /> : (
                  <ul className="flex flex-col gap-3">
                    {d.expByCat.map((e) => (
                      <li key={e.category} className="flex flex-col gap-1.5">
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="truncate">{categoryLabel(e.category, lang)}</span><span className="font-semibold tabular-nums">{m(e.total)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-rose-500" style={{ width: `${(e.total / d.expByCat[0].total) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </>
          )}
        </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500"><Clock className="size-4" aria-hidden />{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
    </section>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{title}</h3>{action}</div>
      {children}
    </section>
  );
}

function LinkStat({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-brand-600">{children}</Link>;
}

function Empty({ text, good }: { text: string; good?: boolean }) {
  return (
    <p className={`flex items-center justify-center gap-2 rounded-lg py-8 text-sm ${good ? "bg-emerald-50 text-emerald-800" : "text-slate-500"}`}>
      {good && <CheckCircle2 className="size-4" aria-hidden />}{text}
    </p>
  );
}
