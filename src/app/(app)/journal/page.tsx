import { TablePrintStyle } from "@/components/TablePrintStyle";
import { ArrowDownCircle, ArrowUpCircle, BookOpen } from "lucide-react";
import Link from "next/link";
import { todayStr } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { cashJournal, type JournalType } from "@/lib/journal";
import { formatMoney } from "@/lib/money";

type SP = { from?: string; to?: string; type?: string };
const COLORS: Record<JournalType, string> = {
  sale: "bg-emerald-100 text-emerald-800", return: "bg-amber-100 text-amber-800", clientPayment: "bg-sky-100 text-sky-800",
  supplierPayment: "bg-orange-100 text-orange-800", purchase: "bg-indigo-100 text-indigo-800", expense: "bg-rose-100 text-rose-800",
};

export default async function JournalPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("viewStatistics");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const J = t.journal;
  const from = sp.from ?? todayStr(), to = sp.to ?? todayStr();
  const r = await cashJournal(from, to);
  const rows = sp.type ? r.rows.filter((x) => x.type === sp.type) : r.rows;
  const m = (v: number) => formatMoney(v, lang);
  const dt = (iso: string) => new Date(iso).toLocaleString(lang === "ar" ? "ar-MA" : "fr-FR", { dateStyle: "short", timeStyle: "short" });

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <TablePrintStyle />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-lime-500 to-green-800 text-white shadow-md"><BookOpen className="size-8" aria-hidden /></span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.modules.journal}</h1>
            <p className="mt-1 text-slate-500">{J.sub}</p>
          </div>
        </div>
        <div className="rounded-xl bg-gradient-to-br from-lime-500 to-green-800 px-5 py-3 text-white shadow-md">
          <div className="text-xs font-medium text-white/80">{J.total}</div>
          <div className="text-2xl font-extrabold tabular-nums">{m(r.cashTotal)}</div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-3 p-4"><ArrowDownCircle className="size-8 text-emerald-600" aria-hidden /><div><div className="text-sm text-slate-500">{J.in}</div><div className="text-xl font-bold tabular-nums text-emerald-700">{m(r.inSum)}</div></div></div>
        <div className="card flex items-center gap-3 p-4"><ArrowUpCircle className="size-8 text-rose-600" aria-hidden /><div><div className="text-sm text-slate-500">{J.out}</div><div className="text-xl font-bold tabular-nums text-rose-700">{m(r.outSum)}</div></div></div>
        <div className="card flex items-center gap-3 p-4"><BookOpen className="size-8 text-green-700" aria-hidden /><div><div className="text-sm text-slate-500">{J.period}</div><div className="text-xl font-bold tabular-nums">{m(r.periodTotal)}</div></div></div>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card overflow-hidden">
          <form className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3 print:hidden">
            <input type="date" name="from" defaultValue={from} aria-label={t.common.from} className="input h-9 w-auto text-sm" />
            <span className="text-slate-400">→</span>
            <input type="date" name="to" defaultValue={to} aria-label={t.common.to} className="input h-9 w-auto text-sm" />
            <select name="type" defaultValue={sp.type ?? ""} aria-label={J.type} className="input h-9 w-auto text-sm">
              <option value="">{t.common.all}</option>
              {(Object.keys(J.types) as JournalType[]).map((k) => <option key={k} value={k}>{J.types[k]}</option>)}
            </select>
            <button className="btn h-9">{t.common.filter}</button>
            <span className="ms-auto"><PrintButton label={t.common.print} /></span>
          </form>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-start text-slate-500">
                <tr><th className="px-4 py-2 text-start">{J.date}</th><th className="px-4 py-2 text-start">{J.type}</th><th className="px-4 py-2 text-start">{J.description}</th><th className="px-4 py-2 text-end">{J.amount}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 && <tr><td colSpan={4} className="py-12 text-center text-slate-500">{t.common.empty}</td></tr>}
                {rows.map((x, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums" dir="ltr">{dt(x.date)}</td>
                    <td className="px-4 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COLORS[x.type]}`}>{J.types[x.type]}</span></td>
                    <td className="px-4 py-2">{x.href ? <Link href={x.href} className="hover:underline">{x.description}</Link> : x.description}</td>
                    <td className={`px-4 py-2 text-end font-bold tabular-nums ${x.amount < 0 ? "text-rose-700" : "text-emerald-700"}`}>{m(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-slate-50 font-bold">
                <tr><td colSpan={3} className="px-4 py-2">{t.common.total}</td><td className="px-4 py-2 text-end tabular-nums">{m(rows.reduce((a, x) => a + x.amount, 0))}</td></tr>
              </tfoot>
            </table>
          </div>
        </section>
        <aside className="card flex flex-col gap-3 p-5">
          <h2 className="text-lg font-bold">{J.byType}</h2>
          {(Object.keys(J.types) as JournalType[]).filter((k) => r.byType[k]).map((k) => (
            <Link key={k} href={`?${new URLSearchParams({ from, to, type: k })}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-slate-50">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COLORS[k]}`}>{J.types[k]}</span>
              <b className={`tabular-nums ${r.byType[k] < 0 ? "text-rose-700" : "text-emerald-700"}`}>{m(r.byType[k])}</b>
            </Link>
          ))}
        </aside>
      </div>
    </main>
  );
}
