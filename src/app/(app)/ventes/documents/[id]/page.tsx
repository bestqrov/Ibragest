import { ArrowLeft, ClipboardList, FileText, Pencil, Printer, Receipt, Truck, XCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { PageHead } from "@/components/PageHead";
import { Notice, dateFmt } from "@/components/ui";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { centsToInput, formatMoney } from "@/lib/money";
import { PAY_METHODS } from "@/lib/payMethods";
import { getQuote } from "@/lib/quotes";
import { cancelQuoteAction, deliverAction, toOrderAction } from "../../quoteActions";
import { STATUS_COLORS } from "../status";

export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string; p?: string; delivered?: string }> }) {
  await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, q] = await Promise.all([getDict(), getQuote(id)]);
  if (!q) notFound();
  const Q = t.quotes;
  const m = (v: number) => formatMoney(v, lang);
  const open = q.status === "open";
  const errMsg = sp.err ? fmt((Q.err as Record<string, string>)[sp.err] ?? Q.err.server, { p: sp.p ?? "" }) : "";

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={q.kind === "devis" ? FileText : ClipboardList} grad="from-emerald-500 to-green-700" title={`${Q.one[q.kind]} ${q.number}`} sub={`${dateFmt(q.date, lang, false)} · ${q.clientName || Q.noClient}`}>
        <Link href={`/ventes/documents?kind=${q.kind}`} className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{Q.back}</Link>
      </PageHead>
      {errMsg && <Notice kind="err">{errMsg}</Notice>}
      {sp.delivered && <Notice kind="ok">{q.saleNumber}</Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_COLORS[q.status]}`}>{Q.status[q.status]}</span>
            {q.validUntil && <span className="text-sm text-slate-500">{Q.validUntil} <span dir="ltr">{q.validUntil.split("-").reverse().join("/")}</span></span>}
            {q.note && <span className="truncate text-sm text-slate-500">· {q.note}</span>}
          </div>
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="px-4 py-2 text-start">{t.common.product}</th><th className="px-4 py-2 text-end">{t.common.quantity}</th><th className="px-4 py-2 text-end">{Q.unitPrice}</th><th className="px-4 py-2 text-end">{Q.discount}</th><th className="px-4 py-2 text-end">{t.common.total}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {q.items.map((i, k) => (
                  <tr key={k}><td className="px-4 py-2">{i.name}<span className="block text-xs text-slate-500">{i.reference}</span></td>
                    <td className="px-4 py-2 text-end tabular-nums">{i.quantity}</td><td className="px-4 py-2 text-end tabular-nums">{m(i.unitPrice)}</td>
                    <td className="px-4 py-2 text-end tabular-nums">{i.discount ? m(i.discount) : "—"}</td><td className="px-4 py-2 text-end font-semibold tabular-nums">{m(i.lineTotal)}</td></tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold"><tr><td colSpan={4} className="px-4 py-3">{t.common.total}</td><td className="px-4 py-3 text-end text-lg tabular-nums">{m(q.total)}</td></tr></tfoot>
            </table>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="card flex flex-col gap-2 p-4">
            <Link href={`/ventes/documents/${q.id}/print`} target="_blank" className="btn h-11 justify-start"><Printer className="size-4" aria-hidden />{Q.print}</Link>
            {open && <Link href={`/ventes/documents/${q.id}/edit`} className="btn h-11 justify-start"><Pencil className="size-4" aria-hidden />{Q.edit}</Link>}
            {open && q.kind === "devis" && (
              <form action={toOrderAction.bind(null, q.id)}><button className="btn h-11 w-full justify-start"><ClipboardList className="size-4" aria-hidden />{Q.toOrder}</button></form>
            )}
            {q.orderId && <Link href={`/ventes/documents/${q.orderId}`} className="text-sm text-indigo-700 hover:underline">{Q.order} →</Link>}
            {q.sourceId && <Link href={`/ventes/documents/${q.sourceId}`} className="text-sm text-indigo-700 hover:underline">{Q.source} →</Link>}
            {q.saleId && <>
              <Link href={`/ventes/${q.saleId}`} className="btn h-11 justify-start"><Receipt className="size-4" aria-hidden />{Q.openSale} {q.saleNumber}</Link>
              <Link href={`/facture/${q.saleId}?type=bl`} target="_blank" className="btn h-11 justify-start"><Truck className="size-4" aria-hidden />{Q.printBL}</Link>
              <Link href={`/facture/${q.saleId}`} target="_blank" className="btn h-11 justify-start"><FileText className="size-4" aria-hidden />{Q.printInvoice}</Link>
            </>}
            {open && (
              <form action={cancelQuoteAction.bind(null, q.id)}>
                <ConfirmSubmit message={Q.confirmCancel} className="btn h-11 w-full justify-start text-red-700"><XCircle className="size-4" aria-hidden />{Q.cancel}</ConfirmSubmit>
              </form>
            )}
          </section>
          {open && (
            <form action={deliverAction.bind(null, q.id)} className="card flex flex-col gap-3 p-4">
              <h2 className="flex items-center gap-2 font-bold"><Truck className="size-5 text-emerald-600" aria-hidden />{Q.deliver}</h2>
              <p className="text-xs text-slate-500">{Q.deliverHint}</p>
              <label className="text-sm font-medium">{Q.paidNow}
                <input name="paid" inputMode="decimal" dir="ltr" placeholder={centsToInput(0)} className="input mt-1" />
              </label>
              <select name="method" className="input" aria-label={Q.paidNow}>{PAY_METHODS.map((k) => <option key={k} value={k}>{t.common.methods[k]}</option>)}</select>
              <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-green-700 font-semibold text-white shadow-md hover:shadow-lg">
                <Truck className="size-5" aria-hidden />{Q.deliver} · {m(q.total)}
              </button>
            </form>
          )}
        </aside>
      </div>
    </main>
  );
}
