import { ArrowLeft, ClipboardList, CircleCheck, Clock, Eye, Plus, Printer, Search } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getSupplierOrder, listSupplierOrders } from "@/lib/supplierOrders";
import { stBadge } from "./badge";

type SP = { q?: string; status?: string; page?: string; created?: string };

export default async function SupplierOrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("managePurchases");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const a = t.purchases;
  const m = (v: number) => formatMoney(v, lang);
  const [r, made] = await Promise.all([listSupplierOrders({ q: sp.q, status: sp.status, page: Number(sp.page) || 1 }), sp.created ? getSupplierOrder(sp.created) : null]);
  const on = "border-violet-600 bg-violet-600 text-white";
  const link = (st?: string) => `/achats/commandes?${new URLSearchParams(Object.entries({ q: sp.q, status: st }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={ClipboardList} grad="from-violet-500 to-purple-700" title={a.orders} sub={a.ordersSub}>
        <Link href="/achats" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{a.back}</Link>
        <MainButton href="/achats/commandes/new" grad="from-violet-500 to-purple-700" icon={Plus}>{a.newOrder}</MainButton>
      </PageHead>
      {made && (
        <section role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-green-900">
          <CircleCheck className="size-6 shrink-0" aria-hidden />
          <span className="me-auto"><b>{fmt(a.orderCreated, { n: made.number })}</b> <span className="text-sm">{made.supplierName} · {m(made.total)}</span></span>
          <Link href={`/achats/commandes/${made.id}`} className="btn h-10"><Eye className="size-4" aria-hidden />{a.send.open}</Link>
          <a href={`/achats/commandes/${made.id}/print`} target="_blank" className="btn btn-primary h-10"><Printer className="size-4" aria-hidden />{a.send.preview}</a>
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorTile icon={Clock} grad="from-amber-400 to-orange-500" label={a.openOrders} value={String(r.openCount)} href="/achats/commandes?status=open" />
        <ColorTile icon={ClipboardList} grad="from-violet-500 to-purple-700" label={a.openTotal} value={m(r.openTotal)} />
      </div>
      <section className="card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Pill href={link()} on={!sp.status} active={on}>{t.common.all}</Pill>
          {(["open", "received", "cancelled"] as const).map((k) => <Pill key={k} href={link(k)} on={sp.status === k} active={on}>{a.ost[k]}</Pill>)}
        </div>
        <form className="relative" role="search">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input name="q" defaultValue={sp.q} placeholder={a.searchPh} className="input h-9 ps-8 text-sm" />
        </form>
      </section>
      <section className="card overflow-hidden">
        {r.rows.length === 0 ? <p className="px-6 py-10 text-center text-slate-500">{t.common.noResult}</p> : (
          <ul>
            {r.rows.map((x) => (
              <li key={x.id} className="border-t border-slate-100 first:border-0">
                <Link href={`/achats/commandes/${x.id}`} className={`grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[12rem_1fr_auto_8rem] ${x.id === made?.id ? "bg-green-50" : "hover:bg-slate-50"}`}>
                  <span><span className="block font-semibold">{x.number}</span><span className="block text-xs text-slate-500">{dateFmt(x.date, lang, false)}</span></span>
                  <span className="hidden truncate text-sm sm:block">{x.supplierName}</span>
                  <span className={`hidden rounded-full px-2.5 py-1 text-xs font-semibold sm:block ${stBadge[x.status]}`}>{a.ost[x.status]}</span>
                  <span className="text-end font-bold tabular-nums">{m(x.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, status: sp.status })} />
      </section>
    </main>
  );
}
