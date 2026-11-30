import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { dateFmt } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getSale } from "@/lib/sales";
import { getSettings, printerFor } from "@/lib/settings";

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  await requireSession();
  const [{ id }, { auto }] = await Promise.all([params, searchParams]);
  const [{ lang, t }, sale, s] = await Promise.all([getDict(), getSale(id), getSettings()]);
  if (!sale) notFound();
  const m = (v: number) => formatMoney(v, lang);
  const pr = printerFor(s, "ticket");
  const width = pr.paper === "58" ? "58mm" : "80mm";
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:bg-white print:py-0">
      <style>{`@page { size: ${width} auto; margin: 0 } @media print { body { background: #fff } }`}</style>
      <div className="flex gap-2 print:hidden">
        <PrintButton label={t.ticket.printAgain} auto={auto === "1"} />
      </div>
      {pr.name && <p className="text-xs text-slate-500 print:hidden">🖨 {pr.name} · {width}{pr.copies > 1 ? ` · ×${pr.copies}` : ""}</p>}
      {Array.from({ length: pr.copies }, (_, copy) => (
      <article key={copy} style={{ width }} className="break-after-page last:break-after-auto bg-white p-3 font-mono text-[0.75rem] leading-snug text-black shadow print:shadow-none">
        <header className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {s.logo && s.logoOnTicket && <img src={s.logo} alt="" className="mx-auto mb-1 max-h-16 max-w-[70%] object-contain grayscale" />}
          {s.companyName && <div className="text-[0.9375rem] font-bold">{s.companyName}</div>}
          {s.activity && <div>{s.activity}</div>}
          {s.address && <div>{s.address}</div>}
          {s.phone && <div dir="ltr">{s.phone}</div>}
          {s.taxIds && <div>{s.taxIds}</div>}
        </header>
        <hr className="my-2 border-dashed border-black" />
        <div className="flex justify-between"><span>{t.ticket.title} {sale.saleNumber}</span><span dir="ltr">{dateFmt(sale.date, lang)}</span></div>
        {sale.clientName && <div>{t.ticket.client} : {sale.clientName}</div>}
        {sale.by && <div>{t.ticket.cashier} : {sale.by}</div>}
        {sale.isReturn && <div className="my-1 border border-black text-center font-bold">{t.ticket.returnStamp}</div>}
        {sale.status === "cancelled" && <div className="my-1 border border-black text-center font-bold">{t.ticket.cancelledStamp}</div>}
        <hr className="my-2 border-dashed border-black" />
        {sale.items.map((i, k) => (
          <div key={k} className="mb-1">
            <div>{i.name}</div>
            <div className="flex justify-between"><span dir="ltr">{i.quantity} × {m(i.unitPrice)}</span><span>{m(i.lineTotal)}</span></div>
            {i.discount > 0 && <div className="flex justify-between text-[0.6875rem]"><span>{t.caisse.v.remise}</span><span>-{m(i.discount)}</span></div>}
          </div>
        ))}
        <hr className="my-2 border-dashed border-black" />
        <div className="flex justify-between text-[0.9375rem] font-bold"><span>{t.common.total}</span><span>{m(sale.total)}</span></div>
        <div className="flex justify-between"><span>{t.common.methods[sale.payment.method as keyof typeof t.common.methods] ?? ""}</span><span>{m(sale.payment.versement)}</span></div>
        {sale.payment.rendu > 0 && <div className="flex justify-between"><span>{t.sales.rendu}</span><span>{m(sale.payment.rendu)}</span></div>}
        {sale.payment.reste > 0 && <div className="flex justify-between font-bold"><span>{t.common.remaining}</span><span>{m(sale.payment.reste)}</span></div>}
        {s.ticketFooter && <><hr className="my-2 border-dashed border-black" /><p className="text-center">{s.ticketFooter}</p></>}
      </article>
      ))}
    </div>
  );
}
