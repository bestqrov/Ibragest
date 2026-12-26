import { notFound } from "next/navigation";
import { PaperPicker } from "@/components/PaperPicker";
import { PrintButton } from "@/components/PrintButton";
import { SaleSheet, type SheetPaper } from "@/components/SaleSheet";
import { fmt } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { PAPERS } from "@/lib/fonts";
import { getParty } from "@/lib/parties";
import { ensureInvoiceNumber, getSale } from "@/lib/sales";
import { getSettings, printerFor } from "@/lib/settings";
import { amountInWords } from "@/lib/words";

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string; paper?: string; auto?: string }> }) {
  await requireSession();
  const [{ id }, { type, paper: asked, auto }] = await Promise.all([params, searchParams]);
  const isBL = type === "bl";
  const [{ t }, sale, s] = await Promise.all([getDict(), getSale(id), getSettings()]);
  if (!sale || sale.status !== "completed") notFound();
  const number = isBL ? sale.saleNumber : await ensureInvoiceNumber(id);
  const client = sale.clientId ? await getParty("client", sale.clientId) : null;
  const T = t.ticket;
  // Retours plus grands que la vente : la facture devient un avoir. Le BL reste un BL, avec sa partie « Retour ».
  const avoir = sale.isReturn || (!isBL && sale.total < 0);
  const pr = printerFor(s, "facture");
  const paper = (asked && PAPERS.facture.includes(asked) ? asked : pr.paper) as SheetPaper;

  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:min-h-0 print:bg-white print:py-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PaperPicker papers={PAPERS.facture} current={paper} base={`/facture/${id}${isBL ? "?type=bl" : ""}`} label={t.settings.printerPaper} />
        <PrintButton label={T.printAgain} auto={auto === "1"} />
      </div>
      {pr.name && <p className="text-xs text-slate-500 print:hidden">🖨 {pr.name} · {paper}{pr.copies > 1 ? ` · ×${pr.copies}` : ""}</p>}
      <SaleSheet t={t} sale={sale} s={s} paper={paper} copies={pr.copies} number={number ?? ""} client={client}
        title={avoir ? T.creditNote : isBL ? T.deliveryNote : T.invoice}
        showLogo={s.logoOnInvoice} reference={isBL ? undefined : sale.saleNumber} vat={!isBL || sale.isReturn} footer={s.invoiceFooter}
        words={isBL ? undefined : <>{fmt(T.words, { doc: avoir ? "facture d'avoir" : "facture" })} <strong className="inline-block first-letter:uppercase">{amountInWords(Math.abs(sale.total))}</strong>.</>} />
    </div>
  );
}
