import { Topbar } from "@/components/Topbar";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { statistics } from "@/lib/stats";

/** Recette d'une journée (aujourd'hui par défaut), pensée pour le téléphone. */
export default async function RecettePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requirePermission("viewSales");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : todayStr();
  const s = await statistics(date, date);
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
