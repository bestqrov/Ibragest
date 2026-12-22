import { Topbar } from "@/components/Topbar";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { can, requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { periodSummaries, statistics } from "@/lib/stats";

/** Recette d'une journée (aujourd'hui par défaut), pensée pour le téléphone. */
export default async function RecettePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requirePermission("viewSales");
  const showProfit = can(user, "viewPurchasePrices");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : todayStr();
  const [s, per] = await Promise.all([statistics(date, date), periodSummaries()]);
  const m = (v: number) => formatMoney(v, lang);
  const rows: [string, number, string][] = [
    ["Total des ventes", s.revenue, "text-emerald-700"],
    ["Encaissé", s.collected, "text-blue-700"],
    ["Crédit (reste)", s.creditGiven, "text-orange-600"],
    ["Dépenses", s.expenses, "text-red-600"],
    ["Encaissé − dépenses", s.collected - s.expenses, "text-slate-900"],
  ];
  return (
    <>
      <Topbar title="Recette du jour" lang={lang} t={t} />
      <main className="mx-auto flex w-full max-w-md flex-col gap-3 p-4" dir="ltr">
        {/* Aujourd'hui : recette et bénéfice */}
        <section className="theme-fixed flex flex-col gap-3 rounded-2xl bg-gradient-to-br from-[#0f2a5c] to-[#2447a8] p-4 text-white shadow">
          <div className="flex items-center justify-between rounded-2xl bg-white/12 p-4 ring-1 ring-white/20">
            <span>
              <span className="block text-xs text-blue-100">Recette d&apos;aujourd&apos;hui</span>
              <span className="block text-2xl font-bold tabular-nums">{m(per.today.total)}</span>
            </span>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">{per.today.count} vente(s)</span>
          </div>
          {showProfit && (
            <div className="rounded-2xl bg-emerald-500/25 p-4 ring-1 ring-emerald-300/40">
              <span className="block text-xs text-emerald-100">Bénéfice d&apos;aujourd&apos;hui</span>
              <span className={`block text-2xl font-bold tabular-nums ${per.today.profit < 0 ? "text-red-200" : ""}`}>{m(per.today.profit)}</span>
            </div>
          )}
        </section>

        {/* Semaine, mois, année */}
        {showProfit && (
          <section className="grid grid-cols-3 gap-2">
            {([["Semaine", per.week], ["Mois", per.month], ["Année", per.year]] as const).map(([label, x]) => (
              <div key={label} className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#16456b]">{label}</span>
                <span className={`text-base font-bold tabular-nums ${x.profit < 0 ? "text-red-600" : "text-emerald-700"}`}>{m(x.profit)}</span>
                <span className="text-[0.6875rem] text-slate-500">Bénéfice</span>
                <span className="mt-1 border-t border-slate-100 pt-1 text-xs font-semibold tabular-nums text-slate-700">{m(x.total)}</span>
                <span className="text-[0.6875rem] text-slate-500">Ventes · {x.count}</span>
              </div>
            ))}
          </section>
        )}

        <h2 className="mt-2 text-sm font-bold text-slate-700">Recette par date</h2>
        <form className="flex gap-2">
          <input type="date" name="date" defaultValue={date} className="h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3" />
          <button className="h-11 rounded-lg bg-emerald-600 px-4 font-semibold text-white">OK</button>
        </form>
        <p className="text-center text-sm text-slate-500">{s.salesCount} vente(s)</p>
        {rows.map(([label, v, cls]) => (
          <div key={label} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <span className="text-slate-600">{label}</span>
            <span className={`text-lg font-bold tabular-nums ${cls}`}>{m(v)}</span>
          </div>
        ))}
      </main>
    </>
  );
}
