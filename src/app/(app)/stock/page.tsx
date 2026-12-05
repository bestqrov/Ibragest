import { AlertTriangle, ClipboardCheck, ArrowDownToLine, ArrowUpFromLine, History, PackageX, Search, Tag, Warehouse, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Pager, qsBuilder } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { can, requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listMovements, stockOverview } from "@/lib/stockOps";
import { MovementsTable } from "../_stock/views";

type SP = { q?: string; filter?: string; view?: string; type?: string; page?: string };

export default async function StockPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const s = t.stock;
  const m = (v: number) => formatMoney(v, lang);
  const showCost = can(user, "viewPurchasePrices");
  const manage = can(user, "manageStock");
  const moves = sp.view === "moves";

  return (
    <main className="flex flex-col gap-6 p-5 lg:p-8">
      {/* En-tête */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-amber-400 to-amber-600 text-white shadow-md"><Warehouse className="size-8" aria-hidden /></span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{s.title}</h1>
            <p className="mt-1 text-slate-500">{s.subtitle}</p>
          </div>
        </div>
        {manage && (
          <div className="flex flex-wrap gap-2">
            <Link href="/entree-stock" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-teal-400 to-teal-600 px-5 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              <ArrowDownToLine className="size-5" aria-hidden />{s.entry}
            </Link>
            <Link href="/sortie-stock" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-rose-400 to-red-600 px-5 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              <ArrowUpFromLine className="size-5" aria-hidden />{s.exit}
            </Link>
            <Link href="/inventaire" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-700 px-5 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              <ClipboardCheck className="size-5" aria-hidden />{t.inventory.title}
            </Link>
          </div>
        )}
      </header>

      <section className="card overflow-hidden">
        {/* Onglets */}
        <nav className="grid grid-cols-2 border-b border-slate-200">
          {[{ on: !moves, href: "/stock", icon: Warehouse, label: s.title }, { on: moves, href: "/stock?view=moves", icon: History, label: s.movements }].map((x) => (
            <Link key={x.href} href={x.href} aria-current={x.on ? "page" : undefined}
              className={`flex items-center justify-center gap-2 border-b-[3px] px-3 py-4 font-semibold transition ${x.on ? "border-brand-600 bg-brand-50/70 text-brand-700" : "border-transparent text-slate-600 hover:bg-slate-50"}`}>
              <x.icon className="size-5" aria-hidden />{x.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-col gap-5 p-4 sm:p-6">
          {moves ? await (async () => {
            const r = await listMovements({ type: sp.type, page: Number(sp.page) || 1 });
            const types = [["", s.allTypes], ...(["sale", "purchase", "entry", "exit"] as const).map((k) => [k, s.types[k]])];
            return (
              <>
                <div className="flex flex-wrap gap-2">
                  {types.map(([k, label]) => (
                    <Link key={k} href={k ? `/stock?view=moves&type=${k}` : "/stock?view=moves"}
                      className={`h-9 rounded-full border px-4 text-sm font-medium leading-9 transition ${(sp.type ?? "") === k ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{label}</Link>
                  ))}
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <MovementsTable t={t} lang={lang} rows={r.rows} />
                  <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ view: "moves", type: sp.type })} />
                </div>
              </>
            );
          })() : await (async () => {
            const r = await stockOverview({ q: sp.q, filter: sp.filter, page: Number(sp.page) || 1 });
            const filters = [["", s.filterAll, null], ["alert", s.filterAlert, r.alertCount], ["out", s.filterOut, r.outCount]] as const;
            return (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {showCost && <Tile icon={Warehouse} grad="from-cyan-500 to-sky-700" label={s.valueCost} value={m(r.valueCost)} />}
                  <Tile icon={Tag} grad="from-blue-500 to-indigo-700" label={s.valueRetail} value={m(r.valueRetail)} />
                  <Tile icon={AlertTriangle} grad="from-amber-400 to-orange-600" label={s.alertCount} value={String(r.alertCount)} href="/stock?filter=alert" />
                  <Tile icon={PackageX} grad="from-rose-500 to-red-700" label={s.outCount} value={String(r.outCount)} href="/stock?filter=out" />
                </div>

                <form className="flex flex-wrap items-center gap-3" role="search">
                  <div className="relative min-w-0 flex-[1_1_280px]">
                    <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                    <input name="q" defaultValue={sp.q} placeholder={s.searchPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
                  </div>
                  {sp.filter && <input type="hidden" name="filter" value={sp.filter} />}
                  <button className="btn btn-primary h-9 px-4">{t.common.search}</button>
                  <div className="flex flex-wrap gap-2">
                    {filters.map(([k, label, n]) => (
                      <Link key={k} href={`/stock?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(k ? { filter: k } : {}) })}`}
                        className={`inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition ${(sp.filter ?? "") === k ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                        {label}{n !== null && <span className={`rounded-full px-1.5 text-xs ${(sp.filter ?? "") === k ? "bg-white/25" : k === "out" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}>{n}</span>}
                      </Link>
                    ))}
                  </div>
                </form>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3 text-start font-semibold">{t.common.product}</th>
                          <th className="px-4 py-3 text-start font-semibold">{t.common.status}</th>
                          <th className="w-56 px-4 py-3 text-start font-semibold">{t.common.quantity} / {s.alertQty}</th>
                          {showCost && <th className="px-4 py-3 text-end font-semibold">{s.value}</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {r.rows.length === 0 && <tr><td colSpan={4} className="px-4 py-14 text-center text-slate-500">{t.common.noResult}</td></tr>}
                        {r.rows.map((x) => {
                          const st = x.quantity <= 0 ? "out" : x.quantity <= x.alertQuantity ? "alert" : "ok";
                          const color = { out: "bg-red-500", alert: "bg-amber-500", ok: "bg-emerald-500" }[st];
                          const pill = { out: "bg-red-100 text-red-800", alert: "bg-amber-100 text-amber-900", ok: "bg-emerald-100 text-emerald-800" }[st];
                          const pct = Math.max(4, Math.min(100, (x.quantity / Math.max(1, x.alertQuantity * 3)) * 100));
                          return (
                            <tr key={x.id} className="transition hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <Link href={`/articles/${x.id}`} className="flex items-center gap-3">
                                  <span className={`grid size-10 shrink-0 place-items-center rounded-lg text-sm font-bold text-white ${color}`}>{x.name.trim().charAt(0).toUpperCase() || "?"}</span>
                                  <span className="min-w-0">
                                    <span className="block truncate font-semibold hover:text-brand-700">{x.name}</span>
                                    {x.reference && <span className="block text-xs text-slate-500">{x.reference}</span>}
                                  </span>
                                </Link>
                              </td>
                              <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${pill}`}><span className={`size-1.5 rounded-full ${color}`} />{s.st[st]}</span></td>
                              <td className="px-4 py-3">
                                <div className="flex items-baseline justify-between gap-2 text-sm">
                                  <span className="text-lg font-bold tabular-nums">{x.quantity}</span>
                                  <span className="text-xs text-slate-500">{s.alertQty} {x.alertQuantity}</span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} /></div>
                              </td>
                              {showCost && <td className="whitespace-nowrap px-4 py-3 text-end font-semibold tabular-nums">{m(x.value)}</td>}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, filter: sp.filter })} />
                </div>
              </>
            );
          })()}
        </div>
      </section>
    </main>
  );
}

function Tile({ icon: Icon, grad, label, value, href }: { icon: LucideIcon; grad: string; label: string; value: string; href?: string }) {
  const body = (
    <div className={`flex items-center gap-4 rounded-xl bg-gradient-to-br ${grad} p-4 text-white shadow-md transition ${href ? "hover:-translate-y-0.5 hover:shadow-lg" : ""}`}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/20"><Icon className="size-6" aria-hidden /></span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white/85">{label}</span>
        <span className="block truncate text-2xl font-extrabold tabular-nums">{value}</span>
      </span>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
