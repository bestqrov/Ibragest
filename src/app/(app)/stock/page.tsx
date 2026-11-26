import { Warehouse, Tag, AlertTriangle, PackageX } from "lucide-react";
import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { Badge, Pager, Stat, Table, Td, Th, qsBuilder } from "@/components/ui";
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
  const moves = sp.view === "moves";
  const tabCls = (on: boolean) => `h-9 rounded-md px-4 text-sm font-medium inline-flex items-center ${on ? "bg-white shadow-sm" : "text-slate-600"}`;

  return (
    <>
      <Topbar title={s.title} lang={lang} t={t}>
        {can(user, "manageStock") && <><Link href="/entree-stock" className="btn">{s.entry}</Link><Link href="/sortie-stock" className="btn">{s.exit}</Link></>}
      </Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <nav className="flex w-fit gap-1 rounded-lg bg-slate-100 p-1">
          <Link href="/stock" className={tabCls(!moves)} aria-current={!moves ? "page" : undefined}>{s.title}</Link>
          <Link href="/stock?view=moves" className={tabCls(moves)} aria-current={moves ? "page" : undefined}>{s.movements}</Link>
        </nav>
        {moves ? await (async () => {
          const r = await listMovements({ type: sp.type, page: Number(sp.page) || 1 });
          return (
            <>
              <form className="card flex flex-wrap gap-3 p-3">
                <input type="hidden" name="view" value="moves" />
                <select name="type" defaultValue={sp.type ?? ""} aria-label={t.common.status} className="input w-auto">
                  <option value="">{t.common.all}</option>
                  {(["sale", "purchase", "entry", "exit"] as const).map((k) => <option key={k} value={k}>{s.types[k]}</option>)}
                </select>
                <button className="btn">{t.common.filter}</button>
              </form>
              <section className="card overflow-hidden">
                <MovementsTable t={t} lang={lang} rows={r.rows} />
                <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ view: "moves", type: sp.type })} />
              </section>
            </>
          );
        })() : await (async () => {
          const r = await stockOverview({ q: sp.q, filter: sp.filter, page: Number(sp.page) || 1 });
          return (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {showCost && <Stat icon={Warehouse} accent="cyan" label={s.valueCost} value={m(r.valueCost)} />}
                <Stat icon={Tag} accent="blue" label={s.valueRetail} value={m(r.valueRetail)} />
                <Stat icon={AlertTriangle} accent="amber" label={s.alertCount} value={String(r.alertCount)} tone={r.alertCount ? "amber" : undefined} />
                <Stat icon={PackageX} accent="red" label={s.outCount} value={String(r.outCount)} tone={r.outCount ? "red" : undefined} />
              </div>
              <form className="card flex flex-wrap items-center gap-3 p-3" role="search">
                <input name="q" defaultValue={sp.q} placeholder={s.searchPh} aria-label={t.common.search} className="input min-w-0 flex-[1_1_240px]" />
                <select name="filter" defaultValue={sp.filter ?? ""} aria-label={t.common.filter} className="input w-auto">
                  <option value="">{s.filterAll}</option><option value="alert">{s.filterAlert}</option><option value="out">{s.filterOut}</option>
                </select>
                <button className="btn">{t.common.filter}</button>
              </form>
              <section className="card overflow-hidden">
                <Table empty={r.rows.length === 0 && t.common.noResult}
                  head={<><Th>{t.common.reference}</Th><Th>{t.common.product}</Th><Th end>{t.common.quantity}</Th><Th end>{s.alertQty}</Th>{showCost && <Th end>{s.value}</Th>}</>}>
                  {r.rows.map((x) => (
                    <tr key={x.id} className="hover:bg-slate-50">
                      <Td muted>{x.reference}</Td>
                      <Td className="font-medium"><Link href={`/articles/${x.id}`} className="hover:text-brand-700 hover:underline">{x.name}</Link></Td>
                      <Td end>{x.quantity <= 0 ? <Badge tone="red">{x.quantity}</Badge> : x.quantity <= x.alertQuantity ? <Badge tone="amber">{x.quantity}</Badge> : x.quantity}</Td>
                      <Td end muted>{x.alertQuantity}</Td>
                      {showCost && <Td end>{m(x.value)}</Td>}
                    </tr>
                  ))}
                </Table>
                <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, filter: sp.filter })} />
              </section>
            </>
          );
        })()}
      </main>
    </>
  );
}
