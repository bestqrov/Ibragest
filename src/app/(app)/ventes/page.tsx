import { Receipt, Clock } from "lucide-react";
import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { Badge, Pager, Stat, Table, Td, Th, dateFmt, qsBuilder } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { listSales } from "@/lib/sales";

type SP = { q?: string; from?: string; to?: string; status?: string; page?: string };

export default async function VentesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const s = t.sales;
  const m = (v: number) => formatMoney(v, lang);
  const r = await listSales({ q: sp.q, from: sp.from, to: sp.to, status: sp.status, page: Number(sp.page) || 1 });
  return (
    <>
      <Topbar title={s.title} lang={lang} t={t}><Link href="/caisse" className="btn btn-primary">{t.modules.caisse}</Link></Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <Stat icon={Receipt} accent="blue" label={s.sumTotal} value={m(r.sumTotal)} />
          <Stat icon={Clock} accent="amber" label={s.sumReste} value={m(r.sumReste)} tone={r.sumReste > 0 ? "amber" : undefined} />
        </div>
        <form className="card flex flex-wrap items-end gap-3 p-3" role="search">
          <input name="q" defaultValue={sp.q} placeholder={s.searchPh} aria-label={t.common.search} className="input min-w-0 flex-[1_1_220px]" />
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.from}<input type="date" name="from" defaultValue={sp.from} className="input" /></label>
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.to}<input type="date" name="to" defaultValue={sp.to} className="input" /></label>
          <select name="status" defaultValue={sp.status ?? "completed"} aria-label={t.common.status} className="input w-auto">
            <option value="completed">{s.statusCompleted}</option><option value="cancelled">{s.statusCancelled}</option><option value="all">{s.statusAll}</option>
          </select>
          <button className="btn">{t.common.filter}</button>
        </form>
        <section className="card overflow-hidden">
          <Table empty={r.rows.length === 0 && t.common.noResult}
            head={<><Th>{t.common.number}</Th><Th>{t.common.date}</Th><Th>{s.client}</Th><Th>{t.common.method}</Th><Th end>{t.common.total}</Th><Th end>{t.common.remaining}</Th><Th>{t.common.by}</Th></>}>
            {r.rows.map((x) => (
              <tr key={x.id} className="hover:bg-slate-50">
                <Td className="font-medium"><Link href={`/ventes/${x.id}`} className="text-brand-700 hover:underline">{x.saleNumber}</Link>{x.isReturn && <> <Badge tone="amber">{s.returnBadge}</Badge></>}{x.status === "cancelled" && <> <Badge tone="red">{s.cancelled}</Badge></>}</Td>
                <Td muted className="whitespace-nowrap">{dateFmt(x.date, lang)}</Td>
                <Td>{x.clientName || <span className="text-slate-500">{s.counter}</span>}</Td>
                <Td>{t.common.methods[x.method as keyof typeof t.common.methods]}</Td>
                <Td end className="font-semibold">{m(x.total)}</Td>
                <Td end className={x.reste > 0 ? "text-amber-800" : "text-slate-400"}>{x.reste > 0 ? m(x.reste) : "—"}</Td>
                <Td muted>{x.by}</Td>
              </tr>
            ))}
          </Table>
          <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, from: sp.from, to: sp.to, status: sp.status })} />
        </section>
      </main>
    </>
  );
}
