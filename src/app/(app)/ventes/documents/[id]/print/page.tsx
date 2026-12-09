import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { SaleSheet } from "@/components/SaleSheet";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { getParty } from "@/lib/parties";
import { getQuote, quoteAsSheet } from "@/lib/quotes";
import { getSettings, printerFor } from "@/lib/settings";

export default async function PrintQuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  const [{ t }, q, s] = await Promise.all([getDict(), getQuote(id), getSettings()]);
  if (!q) notFound();
  const client = q.clientId ? await getParty("client", q.clientId) : { address: q.clientAddress, phone: q.clientPhone, ice: q.clientIce };
  const pr = printerFor(s, "facture");
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:min-h-0 print:bg-white print:py-0">
      <div className="print:hidden"><PrintButton label={t.ticket.printAgain} /></div>
      <SaleSheet t={t} sale={quoteAsSheet(q)} s={s} paper="A4" copies={pr.copies} number={q.number} client={client}
        title={q.kind === "devis" ? "DEVIS" : "BON DE COMMANDE"} showLogo={s.logoOnInvoice} vat footer={q.validUntil ? `Devis valable jusqu'au ${q.validUntil.split("-").reverse().join("/")}. ${s.invoiceFooter}` : s.invoiceFooter} />
    </div>
  );
}
