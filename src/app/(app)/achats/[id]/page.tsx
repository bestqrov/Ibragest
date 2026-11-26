import Link from "next/link";
import { notFound } from "next/navigation";
import { Topbar } from "@/components/Topbar";
import { Notice, Table, Td, Th, dateFmt } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getPurchase } from "@/lib/purchases";

export default async function PurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requirePermission("managePurchases");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, p] = await Promise.all([getDict(), getPurchase(id)]);
  if (!p) notFound();
  const a = t.purchases;
  const m = (v: number) => formatMoney(v, lang);
  return (
    <>
      <Topbar title={p.number} lang={lang} t={t}><Link href="/achats" className="text-sm text-brand-700 hover:underline">{a.title}</Link></Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        {sp.created && <Notice kind="ok">{fmt(a.created, { n: p.number })}</Notice>}
        <section className="card flex flex-wrap gap-x-8 gap-y-2 p-5 text-sm">
          <span><span className="text-slate-500">{t.common.date} : </span>{dateFmt(p.date, lang, false)}</span>
          <span><span className="text-slate-500">{a.supplier} : </span>
            {p.supplierId ? <Link href={`/fournisseurs/${p.supplierId}`} className="text-brand-700 hover:underline">{p.supplierName}</Link> : "—"}</span>
          {p.supplierInvoice && <span><span className="text-slate-500">{a.supplierInvoice} : </span>{p.supplierInvoice}</span>}
          {p.note && <span className="text-slate-600">{p.note}</span>}
        </section>
        <section className="card overflow-hidden">
          <Table head={<><Th>{t.common.reference}</Th><Th>{t.common.product}</Th><Th end>{t.common.quantity}</Th><Th end>{a.unitCost}</Th><Th end>{t.common.total}</Th></>}>
            {p.items.map((i, k) => <tr key={k}><Td muted>{i.reference}</Td><Td>{i.name}</Td><Td end>{i.quantity}</Td><Td end>{m(i.unitCost)}</Td><Td end className="font-semibold">{m(i.lineTotal)}</Td></tr>)}
          </Table>
          <dl className="ms-auto grid max-w-sm grid-cols-2 gap-2 border-t border-slate-100 p-5 text-sm">
            <dt className="text-slate-500">{t.common.total}</dt><dd className="text-end text-lg font-bold">{m(p.total)}</dd>
            <dt className="text-slate-500">{t.common.paid}</dt><dd className="text-end">{m(p.paid)}</dd>
            <dt className="text-slate-500">{t.common.remaining}</dt><dd className={`text-end ${p.remaining ? "font-semibold text-red-700" : ""}`}>{m(p.remaining)}</dd>
          </dl>
        </section>
      </main>
    </>
  );
}
