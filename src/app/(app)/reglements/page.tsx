import { HandCoins, RotateCcw, Search, Sigma } from "lucide-react";
import Link from "next/link";
import { ColorTile, PageHead, Pill, periodPresets } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listPayments } from "@/lib/payments";

type SP = { kind?: string; q?: string; from?: string; to?: string; page?: string };

export default async function ReglementsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const kind = sp.kind === "supplier" && (user.permissions.managePurchases || user.role === "admin") ? "supplier" : "client";
  const { lang, t } = await getDict();
  const R = t.parties.payments;
  const m = (v: number) => formatMoney(v, lang);
  const r = await listPayments({ kind, q: sp.q, from: sp.from, to: sp.to, page: Number(sp.page) || 1 });
  const pr = periodPresets(todayStr());
  const on = "border-emerald-600 bg-emerald-600 text-white";
  const link = (o: Partial<SP>) => `/reglements?${new URLSearchParams(Object.entries({ kind, q: sp.q, from: sp.from, to: sp.to, ...o }).filter(([, v]) => v) as [string, string][])}`;
  const P = t.expenses.presets;

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={HandCoins} grad="from-emerald-500 to-green-700" title={R.title} sub={R.sub} />
      <div className="grid gap-3 sm:grid-cols-3">
        <ColorTile icon={HandCoins} grad="from-emerald-500 to-green-700" label={R.standard} value={m(r.standard)} />
        <ColorTile icon={RotateCcw} grad="from-rose-500 to-red-700" label={R.retour} value={m(r.retour)} />
        <ColorTile icon={Sigma} grad="from-slate-600 to-slate-800" label={R.total} value={m(r.net)} />
      </div>
      <section className="card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Pill href={link({ kind: "client", page: "" })} on={kind === "client"} active={on}>{t.parties.client.title}</Pill>
          <Pill href={link({ kind: "supplier", page: "" })} on={kind === "supplier"} active={on}>{t.parties.supplier.title}</Pill>
          <span className="mx-2 h-6 w-px bg-slate-200" />
          <Pill href={link({ from: "", to: "", page: "" })} on={!sp.from && !sp.to} active={on}>{t.common.all}</Pill>
          {(["today", "month", "last", "year"] as const).map((k) => (
            <Pill key={k} href={link({ from: pr[k][0], to: pr[k][1], page: "" })} on={sp.from === pr[k][0] && sp.to === pr[k][1]} active={on}>{P[k]}</Pill>
          ))}
        </div>
        <form className="flex flex-wrap gap-2" role="search">
          <input type="hidden" name="kind" value={kind} />
          <input type="date" name="from" defaultValue={sp.from} aria-label={R.from} className="input h-12 w-auto" />
          <input type="date" name="to" defaultValue={sp.to} aria-label={R.to} className="input h-12 w-auto" />
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={sp.q} placeholder={R.searchPh} className="input h-12 ps-11" />
          </div>
          <button className="btn h-12 px-5">{t.common.search}</button>
        </form>
      </section>
      <section className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 text-start font-semibold">{R.col.name}</th><th className="px-4 py-3 text-start font-semibold">{R.col.date}</th>
              <th className="px-4 py-3 text-end font-semibold">{R.col.amount}</th><th className="hidden px-4 py-3 text-start font-semibold sm:table-cell">{R.col.method}</th>
              <th className="hidden px-4 py-3 text-start font-semibold md:table-cell">{R.col.createdBy}</th><th className="hidden px-4 py-3 text-start font-semibold md:table-cell">{R.col.updatedBy}</th>
              <th className="hidden px-4 py-3 text-start font-semibold lg:table-cell">{R.col.updatedAt}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {r.rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">{t.common.noResult}</td></tr>}
            {r.rows.map((x) => (
              <tr key={x.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5"><Link href={`/${kind === "client" ? "clients" : "fournisseurs"}/${x.partyId}`} className="font-semibold hover:text-emerald-700">{x.name}</Link><span className="block text-xs text-slate-500">{x.number}</span></td>
                <td className="whitespace-nowrap px-4 py-2.5">{dateFmt(x.date, lang, false)}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-end font-bold tabular-nums">{m(x.amount)}</td>
                <td className="hidden px-4 py-2.5 text-slate-600 sm:table-cell">{x.method === "loyalty" ? t.parties.loyalty : (t.common.methods as Record<string, string>)[x.method] ?? x.method}</td>
                <td className="hidden px-4 py-2.5 text-slate-600 md:table-cell">{x.by || "—"}</td>
                <td className="hidden px-4 py-2.5 text-slate-600 md:table-cell">{x.updatedAt ? x.by : "—"}</td>
                <td className="hidden px-4 py-2.5 text-slate-600 lg:table-cell">{x.updatedAt ? dateFmt(x.updatedAt, lang, true) : "—"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold">
            <tr><td className="px-4 py-3" colSpan={2}>{R.standard}</td><td className="px-4 py-3 text-end tabular-nums">{m(r.standard)}</td><td colSpan={4} /></tr>
          </tfoot>
        </table>
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ kind, q: sp.q, from: sp.from, to: sp.to })} />
      </section>
    </main>
  );
}
