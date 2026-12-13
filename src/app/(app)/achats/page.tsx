import { Clock, FileText, Hash, Plus, ScanLine, Search, Truck } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill, periodPresets } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listPurchases } from "@/lib/purchases";
import { partyOptions } from "@/lib/parties";
import { countPendingScans } from "@/lib/scans";

type SP = { q?: string; from?: string; to?: string; page?: string; supplier?: string; retour?: string };

export default async function AchatsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("managePurchases");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const a = t.purchases;
  const P = t.expenses.presets;
  const m = (v: number) => formatMoney(v, lang);
  const [r, suppliers, scans] = await Promise.all([listPurchases({ q: sp.q, from: sp.from, to: sp.to, supplierId: sp.supplier, retour: sp.retour, page: Number(sp.page) || 1 }), partyOptions("supplier"), countPendingScans()]);
  const pr = periodPresets(todayStr());
  const blue = "border-indigo-600 bg-indigo-600 text-white";
  const link = (o: Partial<SP>) => `/achats?${new URLSearchParams(Object.entries({ q: sp.q, from: sp.from, to: sp.to, supplier: sp.supplier, retour: sp.retour, ...o }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Truck} grad="from-indigo-500 to-blue-700" title={a.title} sub={a.subtitle}>
        <Link href="/achats/scan" className="btn relative h-12 border-indigo-300 bg-indigo-50 font-semibold text-indigo-800 hover:bg-indigo-100"><ScanLine className="size-4" aria-hidden />{a.scan.button}
          {scans > 0 && <span title={fmt(a.scan.pendingCount, { n: String(scans) })} className="absolute -end-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-amber-500 px-1.5 text-xs font-bold text-white">{scans}</span>}
        </Link>
        <Link href="/achats/comptoir" className="btn h-12"><Truck className="size-4" aria-hidden />{a.comptoir}</Link>
        <Link href="/achats/commandes" className="btn h-12"><FileText className="size-4" aria-hidden />{a.orders}</Link>
        <MainButton href="/achats/new" grad="from-indigo-500 to-blue-700" icon={Plus}>{a.new}</MainButton>
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-3">
        <ColorTile icon={Truck} grad="from-indigo-500 to-blue-700" label={a.sumTotal} value={m(r.sumTotal)} />
        <ColorTile icon={Hash} grad="from-slate-600 to-slate-800" label={a.count} value={String(r.total)} />
        <ColorTile icon={Clock} grad="from-rose-500 to-red-700" label={a.sumRemaining} value={m(r.sumRemaining)} href="/fournisseurs?debt=1" />
      </div>

      <section className="card flex flex-col gap-2.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Pill href={link({ from: "", to: "" })} on={!sp.from && !sp.to} active={blue}>{t.common.all}</Pill>
          {(["today", "month", "last", "year"] as const).map((k) => (
            <Pill key={k} href={link({ from: pr[k][0], to: pr[k][1] })} on={sp.from === pr[k][0] && sp.to === pr[k][1]} active={blue}>{P[k]}</Pill>
          ))}
        </div>
        <form className="flex flex-wrap items-center gap-2 text-sm" role="search">
          <div className="relative min-w-0 flex-[1_1_220px]">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={sp.q} placeholder={a.searchPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
          </div>
          <div className="flex h-9 items-center rounded-lg border border-slate-300 bg-white">
            <input type="date" name="from" defaultValue={sp.from} aria-label={t.common.from} className="h-full w-[8.5rem] bg-transparent px-2 text-sm outline-none" />
            <span className="text-slate-400" aria-hidden>→</span>
            <input type="date" name="to" defaultValue={sp.to} aria-label={t.common.to} className="h-full w-[8.5rem] bg-transparent px-2 text-sm outline-none" />
          </div>
          <select name="supplier" defaultValue={sp.supplier ?? ""} aria-label={a.supplier} className="input h-9 w-44 text-sm">
            <option value="">{a.supplier} : {t.common.all}</option>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <select name="retour" defaultValue={sp.retour ?? ""} aria-label={a.returnBadge} className="input h-9 w-40 text-sm">
            <option value="">{a.col.allDocs}</option><option value="0">{a.col.onlyPurchases}</option><option value="1">{a.col.onlyReturns}</option>
          </select>
          <button className="btn btn-primary h-9 px-4"><Search className="size-4" aria-hidden />{t.common.filter}</button>
        </form>
      </section>

      <section className="card overflow-hidden">
        {r.rows.length === 0 ? <p className="py-14 text-center text-slate-500">{sp.q || sp.from || sp.to ? t.common.noResult : t.common.empty}</p> : (
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>
              <th className="px-4 py-3 text-start font-semibold">{a.col.number}</th><th className="px-4 py-3 text-start font-semibold">{t.common.date}</th>
              <th className="hidden px-4 py-3 text-start font-semibold md:table-cell">{a.supplier}</th>
              <th className="px-4 py-3 text-end font-semibold">{t.common.total}</th><th className="hidden px-4 py-3 text-end font-semibold sm:table-cell">{a.col.paid}</th>
              <th className="px-4 py-3 text-end font-semibold">{t.common.remaining}</th><th className="hidden px-4 py-3 text-end font-semibold lg:table-cell">{a.col.profit}</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {r.rows.map((x) => (
                <tr key={x.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5"><Link href={`/achats/${x.id}`} className="font-semibold hover:text-indigo-700">{x.number}</Link>{x.isReturn && <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{a.returnBadge}</span>}
                    {x.supplierInvoice && <span className="block text-xs text-slate-500">{a.supplierInvoice} {x.supplierInvoice}</span>}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{dateFmt(x.date, lang, false)}</td>
                  <td className="hidden px-4 py-2.5 md:table-cell"><span className="flex items-center gap-2"><Truck className="size-4 text-slate-400" aria-hidden />{x.supplierName || "—"}</span></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-end font-bold tabular-nums">{m(x.total)}</td>
                  <td className="hidden whitespace-nowrap px-4 py-2.5 text-end tabular-nums sm:table-cell">{m(x.paid)}</td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-end tabular-nums ${x.remaining > 0 ? "font-semibold text-red-700" : "text-slate-500"}`}>{m(x.remaining)}</td>
                  <td className="hidden whitespace-nowrap px-4 py-2.5 text-end tabular-nums text-emerald-700 lg:table-cell">{x.profit === null ? "—" : m(x.profit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold"><tr>
              <td className="px-4 py-3" colSpan={3}>{t.parties.col.sum}</td><td className="px-4 py-3 text-end tabular-nums">{m(r.sumTotal)}</td>
              <td className="hidden px-4 py-3 text-end tabular-nums sm:table-cell">{m(r.sumPaid)}</td><td className="px-4 py-3 text-end tabular-nums">{m(r.sumRemaining)}</td>
              <td className="hidden px-4 py-3 text-end tabular-nums lg:table-cell">{m(r.sumProfit)}</td>
            </tr></tfoot>
          </table></div>
        )}
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, from: sp.from, to: sp.to, supplier: sp.supplier, retour: sp.retour })} />
      </section>
    </main>
  );
}
