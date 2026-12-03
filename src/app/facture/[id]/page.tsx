import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getParty } from "@/lib/parties";
import { ensureInvoiceNumber, getSale } from "@/lib/sales";
import { getSettings, printerFor } from "@/lib/settings";
import { amountInWords } from "@/lib/words";

// Les documents commerciaux (facture, BL, avoir) restent en français, comme l'usage au Maroc.
export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string }> }) {
  await requireSession();
  const [{ id }, { type }] = await Promise.all([params, searchParams]);
  const isBL = type === "bl";
  const [{ t }, sale, s] = await Promise.all([getDict(), getSale(id), getSettings()]);
  if (!sale || sale.status !== "completed") notFound();
  const number = isBL ? sale.saleNumber : await ensureInvoiceNumber(id);
  const client = sale.clientId ? await getParty("client", sale.clientId) : null;
  const T = t.ticket;
  const m = (v: number) => formatMoney(v, "fr");
  const title = sale.isReturn ? T.creditNote : isBL ? T.deliveryNote : T.invoice;
  const ttc = Math.abs(sale.total);
  const ht = s.vatRate ? Math.round(ttc / (1 + s.vatRate / 100)) : ttc;
  const anyDiscount = sale.items.some((i) => i.discount > 0);
  const pr = printerFor(s, "facture");
  const a5 = pr.paper === "A5";
  const date = new Date(sale.date).toLocaleDateString("fr-MA");

  return (
    <div lang="fr" dir="ltr" className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:bg-white print:py-0">
      <style>{`@page { size: ${a5 ? "A5" : "A4"}; margin: ${a5 ? "8mm" : "14mm"} } @media print { body { background: #fff } }`}</style>
      <div className="print:hidden"><PrintButton label={T.printAgain} /></div>
      {pr.name && <p className="text-xs text-slate-500 print:hidden">🖨 {pr.name} · {pr.paper}{pr.copies > 1 ? ` · ×${pr.copies}` : ""}</p>}
      {Array.from({ length: pr.copies }, (_, copy) => (
      <article key={copy} className={`flex flex-col gap-6 bg-white text-black shadow break-after-page last:break-after-auto print:min-h-0 print:w-auto print:p-0 print:shadow-none ${a5 ? "min-h-[194mm] w-[148mm] p-[8mm] text-[0.6875rem]" : "min-h-[267mm] w-[210mm] p-[14mm] text-[0.8125rem]"}`}>
        <header className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.logoOnInvoice && <img src={s.logo || "/logo.png"} alt="" className="max-h-20 max-w-32 object-contain" />}
            <div>
            <div className="text-xl font-bold">{s.companyName || "—"}</div>
            {s.activity && <div className="text-slate-700">{s.activity}</div>}
            {s.address && <div>{s.address}</div>}
            {s.phone && <div>Tél : {s.phone}</div>}
            </div>
          </div>
          <div className="text-end">
            <div className="text-2xl font-bold tracking-wide">{title}</div>
            <div className="mt-1">N° <strong>{number}</strong></div>
            <div>Date : {date}</div>
            {!isBL && <div className="text-xs text-slate-600">Réf. ticket : {sale.saleNumber}</div>}
          </div>
        </header>

        <section className="ms-auto w-80 rounded border border-slate-400 p-3">
          <div className="text-xs uppercase text-slate-600">{T.billedTo}</div>
          <div className="font-semibold">{sale.clientName || "Client comptoir"}</div>
          {client?.address && <div>{client.address}</div>}
          {client?.phone && <div>Tél : {client.phone}</div>}
          {client?.taxIds && <div>{client.taxIds}</div>}
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-800 text-white">
              <th className="border border-slate-800 px-2 py-1.5 text-start">{T.designation}</th>
              <th className="border border-slate-800 px-2 py-1.5 text-end">{T.qty}</th>
              <th className="border border-slate-800 px-2 py-1.5 text-end">{T.unitPrice}</th>
              {anyDiscount && <th className="border border-slate-800 px-2 py-1.5 text-end">{T.discount}</th>}
              <th className="border border-slate-800 px-2 py-1.5 text-end">{T.amount}</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((i, k) => (
              <tr key={k}>
                <td className="border border-slate-300 px-2 py-1.5">{i.name}</td>
                <td className="border border-slate-300 px-2 py-1.5 text-end">{Math.abs(i.quantity)}</td>
                <td className="border border-slate-300 px-2 py-1.5 text-end">{m(i.unitPrice)}</td>
                {anyDiscount && <td className="border border-slate-300 px-2 py-1.5 text-end">{i.discount ? m(i.discount) : ""}</td>}
                <td className="border border-slate-300 px-2 py-1.5 text-end">{m(Math.abs(i.lineTotal))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="ms-auto w-72">
          {s.vatRate > 0 && (
            <>
              <div className="flex justify-between border-b border-slate-300 py-1"><span>{T.ht}</span><span>{m(ht)}</span></div>
              <div className="flex justify-between border-b border-slate-300 py-1"><span>{T.vat} {s.vatRate} %</span><span>{m(ttc - ht)}</span></div>
            </>
          )}
          <div className="flex justify-between bg-slate-100 px-1 py-1.5 text-base font-bold"><span>{T.ttc}</span><span>{m(ttc)}</span></div>
        </section>

        {!isBL && (
          <p>{fmt(T.words, { doc: sale.isReturn ? "facture d'avoir" : "facture" })} <strong className="capitalize">{amountInWords(ttc)}</strong>.</p>
        )}

        <footer className="mt-auto flex items-end justify-between gap-6 pt-10">
          <div className="text-xs text-slate-600">
            {s.taxIds && <div>{s.taxIds}</div>}
            {s.invoiceFooter && <div>{s.invoiceFooter}</div>}
          </div>
          <div className="w-56 border-t border-slate-400 pt-1 text-center text-xs">{T.signature}</div>
        </footer>
      </article>
      ))}
    </div>
  );
}
