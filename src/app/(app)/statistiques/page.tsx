import Link from "next/link";
import { Search, CalendarDays } from "lucide-react";
import { Topbar } from "@/components/Topbar";
import { dateFmt, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { can, requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { statsTab, type StatTab } from "@/lib/stats";

// Écran Statistiques copié de Gesfots : Du/Au, onglets, liste, ligne Somme et 4 cadres de totaux.
const TABS: { key: StatTab; label: string }[] = [
  { key: "bons", label: "Liste Bon" },
  { key: "retours", label: "Retour de vente" },
  { key: "sorties", label: "Sortie de stock" },
  { key: "achats", label: "Achat" },
  { key: "retours-achat", label: "Retour d'achat" },
  { key: "entrees", label: "Entrée de stock" },
  { key: "generale", label: "Générale" },
];

const COLS: Record<StatTab, { head: string[]; money: boolean[] }> = {
  bons: { head: ["Remise", "Total", "Versement", "Rendu", "Reste", "Bénéfice"], money: [true, true, true, true, true, true] },
  retours: { head: ["Remise", "Total", "Versement", "Rendu", "Reste", "Bénéfice"], money: [true, true, true, true, true, true] },
  achats: { head: ["Total", "Versement", "Reste"], money: [true, true, true] },
  "retours-achat": { head: ["Total", "Versement", "Reste"], money: [true, true, true] },
  entrees: { head: ["Lignes", "Quantité"], money: [false, false] },
  sorties: { head: ["Lignes", "Quantité"], money: [false, false] },
  generale: { head: ["Ventes", "Retours", "Achats", "Charges"], money: [true, true, true, true] },
};

function Box({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className={`min-w-0 flex-1 border-[3px] ${color}`}>
      <div className={`${color} px-1.5 text-[0.75rem] leading-5 text-slate-900`}>{label}</div>
      <div className="m-1.5 border border-slate-300 bg-white px-2 py-1 text-end text-base font-semibold tabular-nums" dir="ltr">{value}</div>
    </div>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; tab?: string }> }) {
  const user = await requirePermission("viewStatistics");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const today = todayStr();
  const from = sp.from ?? today;
  const to = sp.to ?? today;
  const tab = (TABS.find((x) => x.key === sp.tab)?.key ?? "bons") as StatTab;
  const r = await statsTab(tab, from, to);
  const m = (v: number) => formatMoney(v, lang);
  const showCost = can(user, "viewPurchasePrices");
  const cols = COLS[tab];
  const hide = (i: number) => !showCost && (tab === "bons" || tab === "retours") && i === 5;
  const sums = cols.head.map((_, i) => r.rows.reduce((a, x) => a + (x.cells[i] ?? 0), 0));
  const fmt = (v: number, i: number) => (cols.money[i] ? m(v) : String(v));
  const dateCls = "h-8 border border-slate-400 bg-white px-2 text-sm";

  return (
    <>
      <Topbar title={t.stats.title} lang={lang} t={t} />
      <main className="flex h-[calc(100dvh-4rem)] flex-col gap-2 bg-slate-100 p-3" dir="ltr">
        <form className="flex flex-wrap items-center gap-3 border-b border-slate-300 pb-2 text-sm">
          <input type="hidden" name="tab" value={tab} />
          <label className="flex items-center gap-2">Du <input type="date" name="from" defaultValue={from} className={dateCls} /></label>
          <label className="flex items-center gap-2">Au <input type="date" name="to" defaultValue={to} className={dateCls} /></label>
          <button title="Rechercher" className="grid h-9 w-10 place-items-center border border-amber-600 bg-amber-300 hover:bg-amber-400"><Search size={18} /></button>
          <Link href={`?tab=${tab}&from=${today}&to=${today}`} title="Aujourd'hui" className="grid h-9 w-10 place-items-center border border-slate-400 bg-white hover:bg-slate-50"><CalendarDays size={20} /></Link>
        </form>

        <nav className="flex flex-wrap gap-px text-[0.75rem]">
          {TABS.map((x) => (
            <Link key={x.key} href={`?tab=${x.key}&from=${from}&to=${to}`}
              className={`px-2.5 py-1 ${x.key === tab ? "bg-white font-semibold text-slate-900" : "bg-slate-300 text-slate-600 hover:bg-slate-200"}`}>{x.label}</Link>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-auto border border-slate-300 bg-white">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-teal-500 text-white">
              <tr>
                {tab !== "generale" && <th className="px-3 py-2.5 text-start font-normal">Numéro</th>}
                <th className="px-3 py-2.5 text-start font-normal">Date</th>
                {cols.head.map((h, i) => !hide(i) && <th key={h} className="px-3 py-2.5 text-end font-normal">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 odd:bg-white even:bg-slate-50 hover:bg-teal-50">
                  {tab !== "generale" && <td className="px-3 py-1.5">{row.numero}</td>}
                  <td className="px-3 py-1.5">{dateFmt(row.date, lang, tab !== "generale")}</td>
                  {row.cells.map((c, i) => !hide(i) && <td key={i} className="px-3 py-1.5 text-end tabular-nums">{fmt(c, i)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center border-y border-slate-300 bg-slate-50 px-3 py-1.5 text-sm">
          <span className="w-40">Somme</span>
          <span className="ms-auto flex gap-6 tabular-nums">
            {sums.map((v, i) => !hide(i) && <span key={i}>{fmt(v, i)}</span>)}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <Box label="Chiffre d'affaire" value={m(r.ca)} color="border-blue-500 bg-blue-500" />
          {showCost && <Box label="Bénéfices" value={m(r.benefices)} color="border-green-500 bg-green-500" />}
          <Box label="Charges" value={m(r.charges)} color="border-red-500 bg-red-500" />
          {showCost && <Box label="Bénéfice net" value={m(r.net)} color="border-fuchsia-500 bg-fuchsia-500" />}
        </div>
      </main>
    </>
  );
}
