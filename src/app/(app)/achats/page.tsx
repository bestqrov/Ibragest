import { Truck, Clock } from "lucide-react";
import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { Pager, Stat, Table, Td, Th, dateFmt, qsBuilder } from "@/components/ui";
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
  const m = (v: number) => formatMoney(v, lang);
  const r = await listPurchases({ q: sp.q, from: sp.from, to: sp.to, page: Number(sp.page) || 1 });
  return (
    <>
      <Topbar title={a.title} lang={lang} t={t}><Link href="/achats/new" className="btn btn-primary">+ {a.new}</Link></Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <Stat icon={Truck} accent="cyan" label={a.sumTotal} value={m(r.sumTotal)} /><Stat icon={Clock} accent="red" label={a.sumRemaining} value={m(r.sumRemaining)} tone={r.sumRemaining > 0 ? "red" : undefined} />
        </div>
        <form className="card flex flex-wrap items-end gap-3 p-3" role="search">
          <input name="q" defaultValue={sp.q} placeholder={a.searchPh} aria-label={t.common.search} className="input min-w-0 flex-[1_1_220px]" />
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.from}<input type="date" name="from" defaultValue={sp.from} className="input" /></label>
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.to}<input type="date" name="to" defaultValue={sp.to} className="input" /></label>
          <button className="btn">{t.common.filter}</button>
        </form>
        <section className="card overflow-hidden">
          <Table empty={r.rows.length === 0 && (sp.q || sp.from || sp.to ? t.common.noResult : t.common.empty)}
            head={<><Th>{t.common.number}</Th><Th>{t.common.date}</Th><Th>{a.supplier}</Th><Th>{a.supplierInvoice}</Th><Th end>{t.common.total}</Th><Th end>{t.common.remaining}</Th></>}>
            {r.rows.map((x) => (
              <tr key={x.id} className="hover:bg-slate-50">
                <Td className="font-medium"><Link href={`/achats/${x.id}`} className="text-brand-700 hover:underline">{x.number}</Link></Td>
                <Td muted className="whitespace-nowrap">{dateFmt(x.date, lang, false)}</Td>
                <Td>{x.supplierName || "—"}</Td><Td muted>{x.supplierInvoice}</Td>
                <Td end className="font-semibold">{m(x.total)}</Td>
                <Td end className={x.remaining > 0 ? "text-red-700" : "text-slate-400"}>{x.remaining > 0 ? m(x.remaining) : "—"}</Td>
              </tr>
            ))}
          </Table>
          <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, from: sp.from, to: sp.to })} />
        </section>
      </main>
    </>
  );
}
