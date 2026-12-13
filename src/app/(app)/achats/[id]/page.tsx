import { Pencil, Printer, ScanLine, ArrowLeft, CheckCircle2, Clock, FileText, Hash, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColorTile, PageHead } from "@/components/PageHead";
import { Notice, dateFmt } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getPurchase } from "@/lib/purchases";
import { scanOfPurchase } from "@/lib/scans";
import { DeletePurchase } from "./DeletePurchase";

export default async function PurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; saved?: string }> }) {
  const user = await requirePermission("managePurchases");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, p] = await Promise.all([getDict(), getPurchase(id)]);
  if (!p) notFound();
  const scan = await scanOfPurchase(p.id);
  const a = t.purchases;
  const m = (v: number) => formatMoney(v, lang);
  const qty = p.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={FileText} grad="from-indigo-500 to-blue-700" title={p.isReturn ? `${p.number} · ${a.returnBadge}` : p.number} sub={fmt(a.detailSub, { d: dateFmt(p.date, lang, false) })}>
        <Link href="/achats" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{a.back}</Link>
        {scan && <Link href={`/achats/scan/${scan.id}`} className="btn h-12"><ScanLine className="size-4" aria-hidden />{a.scan.seeDoc}</Link>}
        <Link href={`/achats/${p.id}/print`} target="_blank" className="btn h-12"><Printer className="size-4" aria-hidden />{a.print}</Link>
        {user.role === "admin" && <Link href={`/achats/${p.id}/edit`} className="btn h-12"><Pencil className="size-4" aria-hidden />{a.edit}</Link>}
        {user.role === "admin" && <DeletePurchase id={p.id} label={a.del} confirm={a.confirmDelete} />}
      </PageHead>
      {sp.saved && <Notice kind="ok">{a.savedEdit}</Notice>}
      {sp.created && <Notice kind="ok">{fmt(a.created, { n: p.number })}</Notice>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ColorTile icon={Truck} grad="from-indigo-500 to-blue-700" label={t.common.total} value={m(p.total)} />
        <ColorTile icon={Wallet} grad="from-emerald-500 to-green-700" label={t.common.paid} value={m(p.paid)} />
        <ColorTile icon={p.remaining ? Clock : CheckCircle2} grad={p.remaining ? "from-rose-500 to-red-700" : "from-slate-500 to-slate-700"} label={t.common.remaining} value={m(p.remaining)} />
        <ColorTile icon={Hash} grad="from-amber-400 to-orange-500" label={a.items} value={`${p.items.length} · ${qty}`} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="card flex max-h-[32rem] min-w-0 flex-col overflow-hidden">
          <h2 className="border-b border-slate-100 px-4 py-3 font-bold">{a.lines}</h2>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr><th className="px-4 py-3 text-start">{t.common.product}</th><th className="px-4 py-3 text-end">{t.common.quantity}</th><th className="px-4 py-3 text-end">{a.unitCost}</th><th className="px-4 py-3 text-end">{t.common.total}</th></tr>
              </thead>
              <tbody>
                {p.items.map((i, k) => (
                  <tr key={k} className="border-t border-slate-100">
                    <td className="px-4 py-2.5"><span className="font-medium">{i.name}</span><span className="block text-xs text-slate-500">{i.reference}</span></td>
                    <td className="px-4 py-2.5 text-end tabular-nums">{i.quantity}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums">{m(i.unitCost)}</td>
                    <td className="px-4 py-2.5 text-end font-semibold tabular-nums">{m(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="card flex flex-col gap-3 p-5 text-sm">
          <h2 className="flex items-center gap-2 text-base font-bold"><FileText className="size-5 text-indigo-600" aria-hidden />{a.docInfo}</h2>
          <Row k={t.common.date} v={dateFmt(p.date, lang, false)} />
          <Row k={a.supplier} v={p.supplierId ? <Link href={`/fournisseurs/${p.supplierId}`} className="font-semibold text-indigo-700 hover:underline">{p.supplierName}</Link> : "—"} />
          {p.supplierInvoice && <Row k={a.supplierInvoice} v={p.supplierInvoice} />}
          <Row k={a.method} v={t.common.methods[p.payMethod]} />
          <Row k={a.ht} v={m(p.totalHT)} />
          {p.vatRate > 0 && <Row k={`${a.vat} ${p.vatRate} %`} v={m(p.vatAmount)} />}
          <Row k={a.ttc} v={m(p.totalHT + p.vatAmount)} />
          {p.stamp > 0 && <Row k={a.stamp} v={m(p.stamp)} />}
          <Row k={a.toPay} v={<b>{m(p.total)}</b>} />
          {p.note && <p className="rounded-lg bg-slate-50 p-3 text-slate-600">{p.note}</p>}
        </aside>
      </div>
    </main>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><span className="text-slate-500">{k}</span><span className="text-end">{v}</span></div>;
}
