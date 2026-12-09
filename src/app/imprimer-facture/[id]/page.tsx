import { notFound } from "next/navigation";
import { PaperPicker } from "@/components/PaperPicker";
import { PrintButton } from "@/components/PrintButton";
import { SaleSheet, type SheetPaper } from "@/components/SaleSheet";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { PAPERS } from "@/lib/fonts";
import { getInvoice, invoiceAsSheet } from "@/lib/invoices";
import { getParty } from "@/lib/parties";
import { getSettings, printerFor } from "@/lib/settings";
import { amountInWords } from "@/lib/words";

/** Impression d'une facture groupée (plusieurs bons d'un client). */
export default async function GroupInvoicePrint({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paper?: string; auto?: string }> }) {
  await requirePermission("viewSales");
  const [{ id }, { paper: asked, auto }] = await Promise.all([params, searchParams]);
  const [{ t }, inv, s] = await Promise.all([getDict(), getInvoice(id), getSettings()]);
  if (!inv) notFound();
  const client = inv.clientId ? await getParty("client", inv.clientId) : { address: inv.clientAddress, phone: inv.clientPhone, ice: inv.clientIce };
  const T = t.ticket;
  const pr = printerFor(s, "facture");
  const paper = (asked && PAPERS.facture.includes(asked) ? asked : pr.paper) as SheetPaper;
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:min-h-0 print:bg-white print:py-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PaperPicker papers={PAPERS.facture} current={paper} base={`/imprimer-facture/${id}`} label={t.settings.printerPaper} />
        <PrintButton label={T.printAgain} auto={auto === "1"} />
      </div>
      <SaleSheet t={t} sale={invoiceAsSheet(inv)} s={s} paper={paper} copies={pr.copies} number={inv.number} client={client}
        title={T.invoice} showLogo={s.logoOnInvoice} reference={inv.bons.length ? inv.bons.join(", ") : undefined} vat footer={[inv.note, s.invoiceFooter].filter(Boolean).join(" — ")}
        words={<>{fmt(T.words, { doc: "facture" })} <strong className="inline-block first-letter:uppercase">{amountInWords(Math.abs(inv.total))}</strong>.</>} />
    </div>
  );
}
