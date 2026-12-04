import { CheckCircle2, ClipboardCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { PageHead } from "@/components/PageHead";
import { Notice, dateFmt } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getInventory } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";
import { InventoryForm } from "../InventoryForm";
import { deleteInventoryAction, validateInventoryAction } from "../actions";

export default async function InventoryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string }> }) {
  await requirePermission("manageStock");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, inv] = await Promise.all([getDict(), getInventory(id)]);
  if (!inv) notFound();
  const I = t.inventory;
  const draft = inv.status === "draft";
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={ClipboardCheck} grad="from-amber-400 to-amber-700" title={`${I.title} ${inv.number}`} sub={`${dateFmt(inv.date, lang)} · ${draft ? I.draft : I.validated}`}>
        <Link href="/inventaire" className="btn h-12">{I.back}</Link>
        {draft && <>
          <form action={deleteInventoryAction.bind(null, inv.id)}><ConfirmSubmit message={t.common.confirmDelete} className="btn h-12 text-red-700"><Trash2 className="size-4" aria-hidden />{I.del}</ConfirmSubmit></form>
          <form action={validateInventoryAction.bind(null, inv.id)}>
            <ConfirmSubmit message={I.confirmValidate} className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-green-700 px-5 font-semibold text-white shadow-md"><CheckCircle2 className="size-5" aria-hidden />{I.validate}</ConfirmSubmit>
          </form>
        </>}
      </PageHead>
      {sp.err && <Notice kind="err">{(I.err as Record<string, string>)[sp.err] ?? I.err.server}</Notice>}
      {draft ? <InventoryForm t={t} lang={lang} inv={inv} /> : (
        <section className="card max-h-[70vh] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600"><tr><th className="px-4 py-2 text-start">{t.common.product}</th><th className="px-4 py-2 text-end">{I.system}</th><th className="px-4 py-2 text-end">{I.counted}</th><th className="px-4 py-2 text-end">{I.diff}</th><th className="px-4 py-2 text-end">{I.value}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {inv.lines.map((l) => {
                const d = l.countedQty - l.systemQty;
                return <tr key={l.productId}><td className="px-4 py-2">{l.name}<span className="block text-xs text-slate-500">{l.reference}</span></td><td className="px-4 py-2 text-end tabular-nums">{l.systemQty}</td><td className="px-4 py-2 text-end tabular-nums">{l.countedQty}</td>
                  <td className={`px-4 py-2 text-end font-bold tabular-nums ${d < 0 ? "text-red-700" : d > 0 ? "text-emerald-700" : "text-slate-400"}`}>{d > 0 ? `+${d}` : d}</td><td className="px-4 py-2 text-end tabular-nums">{formatMoney(Math.round(d * l.unitCost), lang)}</td></tr>;
              })}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
