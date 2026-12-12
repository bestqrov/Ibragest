import { notFound } from "next/navigation";
import { PaperPicker } from "@/components/PaperPicker";
import { PrintButton } from "@/components/PrintButton";
import { SaleSheet } from "@/components/SaleSheet";
import { TicketPaper } from "@/components/TicketPaper";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { PAPERS } from "@/lib/fonts";
import { getSale } from "@/lib/sales";
import { getSettings, printerFor } from "@/lib/settings";

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string; paper?: string }> }) {
  await requireSession();
  const [{ id }, { auto, paper: asked }] = await Promise.all([params, searchParams]);
  const [{ t }, sale, s] = await Promise.all([getDict(), getSale(id), getSettings()]);
  if (!sale) notFound();
  const pr = printerFor(s, "ticket");
  const paper = asked && PAPERS.ticket.includes(asked) ? asked : pr.paper;
  const width = paper === "58" ? "58mm" : paper === "50" ? "50mm" : "80mm";
  const bar = (
    <>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PaperPicker papers={PAPERS.ticket} current={paper} base={`/ticket/${id}`} label={t.settings.printerPaper} />
        <PrintButton label={t.ticket.printAgain} auto={auto === "1"} />
      </div>
      {pr.name && <p className="text-xs text-slate-500 print:hidden">🖨 {pr.name} · {/^\d+$/.test(paper) ? `${paper} mm` : paper}{pr.copies > 1 ? ` · ×${pr.copies}` : ""}</p>}
    </>
  );
  // A4 / A5 : vraie mise en page pleine feuille, pas un ticket étroit sur une grande feuille.
  if (paper === "A4" || paper === "A5") return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:min-h-0 print:bg-white print:py-0">
      {bar}
      <SaleSheet t={t} sale={sale} s={s} paper={paper} copies={pr.copies} number={sale.saleNumber}
        title={sale.isReturn ? "BON DE RETOUR" : "BON DE VENTE"} showLogo={s.logoOnTicket} payment footer={s.ticketFooter} />
    </div>
  );
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:bg-white print:py-0">
      <style>{`@page { size: ${width} auto; margin: 0 } @media print { body { background: #fff } }`}</style>
      {bar}
      {Array.from({ length: pr.copies }, (_, copy) => (
        <TicketPaper key={copy} t={t} sale={sale} s={s} width={width} />
      ))}
    </div>
  );
}
