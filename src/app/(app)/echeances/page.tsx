import { AlarmClock, AlertTriangle, CalendarClock, Clock } from "lucide-react";
import Link from "next/link";
import { ColorTile, PageHead, Pill } from "@/components/PageHead";
import { dateFmt } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listDues, type PartyKind } from "@/lib/parties";

export default async function DuesPage({ searchParams }: { searchParams: Promise<{ kind?: string; days?: string }> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const kind: PartyKind = sp.kind === "supplier" && (user.role === "admin" || user.permissions.managePurchases) ? "supplier" : "client";
  const alert = Math.min(365, Math.max(0, Number(sp.days) || 7));
  const { lang, t } = await getDict();
  const D = t.dues;
  const rows = await listDues(kind);
  const m = (v: number) => formatMoney(v, lang);
  const sum = (f: (d: number) => boolean) => rows.filter((r) => f(r.days)).reduce((s, r) => s + r.amount, 0);
  const base = kind === "client" ? "/clients" : "/fournisseurs";

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={CalendarClock} grad="from-rose-500 to-pink-700" title={D.title} sub={D.sub}>
        <form className="flex items-center gap-2">
          <input type="hidden" name="kind" value={kind} />
          <label className="text-sm font-medium">{D.alertDays}</label>
          <input name="days" type="number" min={0} defaultValue={alert} className="input h-10 w-20" dir="ltr" />
          <button className="btn h-10">{t.common.filter}</button>
        </form>
      </PageHead>
      <nav className="flex gap-2">
        <Pill href={`?kind=client&days=${alert}`} on={kind === "client"} active="border-rose-700 bg-rose-700 text-white">{D.clients}</Pill>
        <Pill href={`?kind=supplier&days=${alert}`} on={kind === "supplier"} active="border-orange-700 bg-orange-700 text-white">{D.suppliers}</Pill>
      </nav>
      <div className="grid gap-3 sm:grid-cols-3">
        <ColorTile icon={AlertTriangle} grad="from-red-500 to-red-700" label={D.overdue} value={m(sum((d) => d < 0))} />
        <ColorTile icon={AlarmClock} grad="from-amber-400 to-orange-600" label={`${D.soon} (≤ ${alert} j)`} value={m(sum((d) => d >= 0 && d <= alert))} />
        <ColorTile icon={Clock} grad="from-slate-500 to-slate-700" label={D.total} value={m(sum(() => true))} />
      </div>
      <section className="card max-h-[60vh] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
            <tr><th className="px-4 py-2 text-start">{D.name}</th><th className="px-4 py-2 text-start">{D.doc}</th><th className="px-4 py-2 text-start">{D.date}</th><th className="px-4 py-2 text-start">{D.due}</th><th className="px-4 py-2 text-end">{D.amount}</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={5} className="py-12 text-center text-slate-500">{t.common.empty}</td></tr>}
            {rows.map((r, i) => {
              const late = r.days < 0, soon = !late && r.days <= alert;
              return (
                <tr key={i} className={late ? "bg-red-50" : soon ? "bg-amber-50" : ""}>
                  <td className="px-4 py-2"><Link href={`${base}/${r.partyId}`} className="font-semibold hover:underline">{r.name}</Link>{r.phone && <span className="block text-xs text-slate-500" dir="ltr">{r.phone}</span>}</td>
                  <td className="px-4 py-2">{r.docId && kind === "client" ? <Link href={`/ventes/${r.docId}`} className="hover:underline">{r.number}</Link> : r.docId ? <Link href={`/achats/${r.docId}`} className="hover:underline">{r.number}</Link> : r.number || "—"}</td>
                  <td className="px-4 py-2">{dateFmt(r.date, lang, false)}</td>
                  <td className="px-4 py-2">{dateFmt(r.due, lang, false)} <span className={`ms-1 rounded-full px-2 py-0.5 text-xs font-semibold ${late ? "bg-red-600 text-white" : soon ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-600"}`}>{late ? fmt(D.daysLate, { n: String(-r.days) }) : fmt(D.daysLeft, { n: String(r.days) })}</span></td>
                  <td className="px-4 py-2 text-end font-bold tabular-nums">{m(r.amount)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </main>
  );
}
