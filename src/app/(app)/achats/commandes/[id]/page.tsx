import { ArrowLeft, ClipboardList, PackageCheck, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MainButton, PageHead } from "@/components/PageHead";
import { Notice, dateFmt } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { orderMessage, whatsappNumber } from "@/lib/orderMessage";
import { getParty } from "@/lib/parties";
import { getSettings } from "@/lib/settings";
import { getSupplierOrder } from "@/lib/supplierOrders";
import { stBadge } from "../badge";
import { CancelOrder } from "./CancelOrder";
import { SendOrder } from "./SendOrder";

export default async function SupplierOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; saved?: string }> }) {
  await requirePermission("managePurchases");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, o] = await Promise.all([getDict(), getSupplierOrder(id)]);
  if (!o) notFound();
  const a = t.purchases;
  const m = (v: number) => formatMoney(v, lang);
  const [supplier, s] = await Promise.all([getParty("supplier", o.supplierId), getSettings()]);
  const msg = { company: s.companyName, number: o.number, date: new Date(o.date).toLocaleDateString("fr-MA"), note: o.note, total: m(o.total), items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, price: m(i.unitCost) })) };
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={ClipboardList} grad="from-violet-500 to-purple-700" title={o.number} sub={fmt(a.orderSub, { d: dateFmt(o.date, lang, false) })}>
        <Link href="/achats/commandes" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{a.backOrders}</Link>
        {o.status === "open" && <Link href={`/achats/commandes/${o.id}/edit`} className="btn h-12"><Pencil className="size-4" aria-hidden />{t.common.edit}</Link>}
        {o.status === "open" && <CancelOrder id={o.id} label={a.cancelOrder} confirm={a.confirmCancel} />}
        {o.status === "open" && <MainButton href={`/achats/new?order=${o.id}`} grad="from-indigo-500 to-blue-700" icon={PackageCheck}>{a.receive}</MainButton>}
      </PageHead>
      {sp.created && <Notice kind="ok">{fmt(a.orderCreated, { n: o.number })}</Notice>}
      {sp.saved && <Notice kind="ok">{fmt(a.orderSaved, { n: o.number })}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="card flex max-h-[32rem] min-w-0 flex-col overflow-hidden">
          <h2 className="border-b border-slate-100 px-4 py-3 font-bold">{a.orderLines}</h2>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr><th className="px-4 py-3 text-start">{t.common.product}</th><th className="px-4 py-3 text-end">{t.common.quantity}</th><th className="px-4 py-3 text-end">{a.costHT}</th><th className="px-4 py-3 text-end">{t.common.total}</th></tr>
              </thead>
              <tbody>
                {o.items.map((i, k) => (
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
        <div className="flex flex-col gap-4">
        {o.status !== "cancelled" && <SendOrder t={t} id={o.id} phone={whatsappNumber(supplier?.phone ?? "")} plain={orderMessage(msg, false)} priced={orderMessage(msg, true)} />}
        <aside className="card flex flex-col gap-3 p-5 text-sm">
          <span className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold ${stBadge[o.status]}`}>{a.ost[o.status]}</span>
          {o.purchaseId && <Link href={`/achats/${o.purchaseId}`} className="font-semibold text-indigo-700 hover:underline">{a.ost.received} → {a.docInfo}</Link>}
          <Row k={a.supplier} v={<Link href={`/fournisseurs/${o.supplierId}`} className="font-semibold text-indigo-700 hover:underline">{o.supplierName}</Link>} />
          <Row k={a.ht} v={m(o.totalHT)} />
          {o.vatRate > 0 && <Row k={`${a.vat} ${o.vatRate} %`} v={m(o.vatAmount)} />}
          <Row k={a.ttc} v={<b>{m(o.total)}</b>} />
          {o.note && <p className="rounded-lg bg-slate-50 p-3 text-slate-600">{o.note}</p>}
        </aside>
        </div>
      </div>
    </main>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><span className="text-slate-500">{k}</span><span className="text-end">{v}</span></div>;
}
