import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Topbar } from "@/components/Topbar";
import { Badge, Notice, Table, Td, Th, dateFmt } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getSale } from "@/lib/sales";
import { cancelSaleAction } from "../actions";

export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cancelled?: string; err?: string }> }) {
  const user = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, sale] = await Promise.all([getDict(), getSale(id)]);
  if (!sale) notFound();
  const s = t.sales;
  const m = (v: number) => formatMoney(v, lang);
  return (
    <>
      <Topbar title={`${t.ticket.title} ${sale.saleNumber}`} lang={lang} t={t}>
        <Link href="/ventes/liste" className="text-sm text-brand-700 hover:underline">{s.title}</Link>
        <a href={`/ticket/${sale.id}`} target="_blank" className="btn">{s.reprint}</a>
        {sale.status === "completed" && <>
          <a href={`/facture/${sale.id}`} target="_blank" className="btn">{t.ticket.printInvoice}</a>
          <a href={`/facture/${sale.id}?type=bl`} target="_blank" className="btn">{t.ticket.printBL}</a>
        </>}
        {user.permissions.cancelSales && sale.status === "completed" && !sale.isReturn && (
          <Link href={`/caisse?edit=${sale.id}`} className="btn btn-primary">Modifier en caisse</Link>
        )}
        {user.permissions.cancelSales && sale.status === "completed" && (
          <form action={cancelSaleAction.bind(null, sale.id)}><ConfirmSubmit message={s.cancelConfirm} className="btn text-red-700">{s.cancel}</ConfirmSubmit></form>
        )}
      </Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        {sp.cancelled && <Notice kind="ok">{s.cancelledOk}</Notice>}
        {sp.err && <Notice kind="err">{s.err[sp.err as keyof typeof s.err] ?? t.common.serverError}</Notice>}
        <section className="card flex flex-wrap gap-x-8 gap-y-2 p-5 text-sm">
          <span><span className="text-slate-500">{t.common.date} : </span>{dateFmt(sale.date, lang)}</span>
          <span><span className="text-slate-500">{s.client} : </span>
            {sale.clientId ? <Link href={`/clients/${sale.clientId}`} className="text-brand-700 hover:underline">{sale.clientName}</Link> : s.counter}</span>
          <span><span className="text-slate-500">{t.common.by} : </span>{sale.by}</span>
          <span><span className="text-slate-500">{t.common.status} : </span>
            {sale.isReturn && <><Badge tone="amber">{s.returnBadge}</Badge> </>}{!sale.isReturn && sale.items.some((i) => i.quantity < 0) && <><Badge tone="amber">{s.withReturn}</Badge> </>}{sale.status === "cancelled" ? <Badge tone="red">{s.cancelled}</Badge> : <Badge tone="green">{s.completed}</Badge>}</span>
        </section>
        <section className="card overflow-hidden">
          <Table head={<><Th>{t.common.reference}</Th><Th>{t.common.product}</Th><Th end>{t.common.quantity}</Th><Th end>{t.common.unitPrice}</Th><Th end>{t.caisse.v.remise}</Th><Th end>{t.common.total}</Th></>}>
            {sale.items.map((i, k) => (
              <tr key={k}><Td muted>{i.reference}</Td><Td>{i.name}{i.quantity < 0 && <> <Badge tone="amber">{s.returnBadge}{i.condition ? ` · ${i.condition === "damaged" ? s.damaged : s.good}` : ""}</Badge></>}</Td><Td end>{i.quantity}</Td><Td end>{m(i.unitPrice)}</Td><Td end muted>{i.discount ? m(i.discount) : "—"}</Td><Td end className="font-semibold">{m(i.lineTotal)}</Td></tr>
            ))}
          </Table>
          <dl className="ms-auto grid max-w-sm grid-cols-2 gap-2 border-t border-slate-100 p-5 text-sm">
            <dt className="text-slate-500">{t.common.total}</dt><dd className="text-end text-lg font-bold">{m(sale.total)}</dd>
            <dt className="text-slate-500">{t.common.method}</dt><dd className="text-end">{t.common.methods[sale.payment.method as keyof typeof t.common.methods]}</dd>
            <dt className="text-slate-500">{s.versement}</dt><dd className="text-end">{m(sale.payment.versement)}</dd>
            <dt className="text-slate-500">{s.rendu}</dt><dd className="text-end">{m(sale.payment.rendu)}</dd>
            <dt className="text-slate-500">{t.common.remaining}</dt><dd className={`text-end ${sale.payment.reste ? "font-semibold text-amber-800" : ""}`}>{m(sale.payment.reste)}</dd>
          </dl>
        </section>
      </main>
    </>
  );
}
