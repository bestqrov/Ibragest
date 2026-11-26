import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, Barcode, CircleDollarSign, Clock, CreditCard, Download, Factory, CheckCircle2,
  Landmark, LineChart, MonitorSmartphone, Package, Receipt, Settings, ShoppingCart, Store, TrendingUp, Truck, Upload, Users, Wallet,
  Warehouse, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { SalesChart } from "@/components/SalesChart";
import { Stat, dateFmt } from "@/components/ui";
import { can, requireSession } from "@/lib/auth";
import { dashboardData } from "@/lib/dashboard";
import { formatMoney } from "@/lib/money";
import { getDict } from "@/i18n/server";
import { fmt } from "@/i18n/dictionaries";

export default async function Dashboard() {
  const user = await requireSession();
  const [{ lang, t }, d] = await Promise.all([getDict(), dashboardData()]);
  const D = t.dash;
  const m = (v: number) => formatMoney(v, lang);
  const seeCost = can(user, "viewPurchasePrices");
  const seeStats = can(user, "viewStatistics");
  const trend = d.lastMonthTotal ? Math.round(((d.month.total - d.lastMonthTotal) / d.lastMonthTotal) * 100) : null;
  const todayLong = new Date().toLocaleDateString(lang === "ar" ? "ar-MA" : "fr-MA", { weekday: "long", day: "numeric", month: "long", year: "numeric", numberingSystem: "latn" });

  const P = user.permissions;
  const admin = user.role === "admin";
  type Item = { href: string; label: string; icon: LucideIcon; bg: string; show: boolean };
  const tiles: (Item & { value: number })[] = [
    { href: "/clients", label: t.modules.clients, icon: Users, bg: "bg-gradient-to-br from-rose-500 to-red-600", value: d.counts.clients, show: true },
    { href: "/fournisseurs", label: t.modules.fournisseurs, icon: Truck, bg: "bg-gradient-to-br from-orange-400 to-orange-600", value: d.counts.suppliers, show: P.managePurchases },
    { href: "/ventes", label: t.modules.ventes, icon: ShoppingCart, bg: "bg-gradient-to-br from-emerald-500 to-green-700", value: d.counts.sales, show: true },
    { href: "/achats", label: t.modules.achats, icon: CreditCard, bg: "bg-gradient-to-br from-blue-500 to-blue-700", value: d.counts.purchases, show: P.managePurchases },
    { href: "/articles", label: t.modules.articles, icon: Barcode, bg: "bg-gradient-to-br from-violet-500 to-purple-700", value: d.counts.products, show: true },
  ];
  const bubbles: Item[] = [
    { href: "/caisse", label: D.sale, icon: ShoppingCart, bg: "bg-gradient-to-br from-violet-400 to-violet-600", show: true },
    { href: "/achats/new", label: t.modules.achats, icon: Store, bg: "bg-gradient-to-br from-amber-400 to-orange-500", show: P.managePurchases },
    { href: "/depenses", label: t.modules.depenses, icon: Landmark, bg: "bg-gradient-to-br from-fuchsia-700 to-purple-900", show: P.manageExpenses },
    { href: "/parametres", label: t.modules.parametres, icon: Settings, bg: "bg-gradient-to-br from-orange-500 to-red-500", show: admin },
    { href: "/sortie-stock", label: t.modules["sortie-stock"], icon: Upload, bg: "bg-gradient-to-br from-rose-400 to-red-600", show: P.manageStock },
    { href: "/entree-stock", label: t.modules["entree-stock"], icon: Download, bg: "bg-gradient-to-br from-teal-400 to-teal-600", show: P.manageStock },
    { href: "/ventes", label: t.modules.ventes, icon: MonitorSmartphone, bg: "bg-gradient-to-br from-yellow-400 to-amber-500", show: true },
    { href: "/statistiques", label: t.modules.statistiques, icon: LineChart, bg: "bg-gradient-to-br from-yellow-400 to-orange-400", show: P.viewStatistics },
  ];

  return (
    <>
      <main className="flex flex-col gap-6 p-5 lg:p-7">
        {/* Accueil façon menu principal : compteurs + grands boutons */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 px-5 py-8 sm:px-8">
          <div className="mb-6 text-center">
            <p className="text-sm capitalize text-slate-500">{todayLong}</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight">{fmt(t.home.welcome, { name: user.fullName || user.username })}</h2>
          </div>
          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {tiles.filter((x) => x.show).map((x) => (
              <Link key={x.href} href={x.href} className={`group overflow-hidden rounded-xl text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg ${x.bg}`}>
                <div className="bg-black/15 py-1.5 text-center text-sm font-semibold">{x.label}</div>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <x.icon className="size-9 opacity-90" strokeWidth={1.6} aria-hidden />
                  <span className="text-3xl font-bold tabular-nums">{x.value}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-x-6 gap-y-5">
            {bubbles.filter((b) => b.show).map((b) => (
              <Link key={b.href} href={b.href} className="group flex w-24 flex-col items-center gap-2 text-center sm:w-28">
                <span className={`grid size-20 place-items-center rounded-full text-white shadow-lg ring-4 ring-white/70 transition group-hover:scale-105 sm:size-24 ${b.bg}`}>
                  <b.icon className="size-10" strokeWidth={1.7} aria-hidden />
                </span>
                <span className="text-sm font-semibold text-slate-700">{b.label}</span>
              </Link>
            ))}
          </div>
        </section>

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
          <Panel title={D.recent} action={<Link href="/ventes" className="text-sm text-brand-700 hover:underline">{D.seeAll}</Link>}>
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
                          <span className="truncate">{e.category}</span><span className="font-semibold tabular-nums">{m(e.total)}</span>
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
      </main>
    </>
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
