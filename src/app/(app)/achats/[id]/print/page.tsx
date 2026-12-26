import { notFound } from "next/navigation";
import { LetterBottom, LetterTable, LetterTop } from "@/components/Letterhead";
import { PrintButton } from "@/components/PrintButton";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getParty } from "@/lib/parties";
import { getPurchase } from "@/lib/purchases";
import { getSettings } from "@/lib/settings";

/** Impression A4 du bon de réception : lignes N° · Désignation · Qté · Prix HT · Total, puis HT / TVA / TTC (si TVA) et timbre. */
export default async function PrintPurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string; auto?: string }> }) {
  await requirePermission("managePurchases");
  const { id } = await params;
  const sp = await searchParams;
  const [{ lang, t }, p, s] = await Promise.all([getDict(), getPurchase(id), getSettings()]);
  if (!p) notFound();
  const sup = p.supplierId ? await getParty("supplier", p.supplierId) : null;
  const a = t.purchases;
  const m = (v: number) => formatMoney(v, lang);
  const d = new Date(p.date).toLocaleDateString("fr-MA");
  const row = "flex justify-between border-b border-slate-300 py-1";
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:min-h-0 print:bg-white print:py-0">
      <div className="print:hidden"><PrintButton label={t.ticket.printAgain} auto={sp.auto === "1"} /></div>
      <article className="letter-doc relative flex w-[210mm] min-h-[297mm] flex-col gap-5 overflow-hidden bg-white px-[14mm] pt-[6mm] text-[12px] text-black shadow [print-color-adjust:exact] print:min-h-[296mm] print:shadow-none">
        <LetterTop s={s} showLogo={s.logoOnInvoice} title={<><span className="text-[1.8em] font-extrabold uppercase leading-tight tracking-wide text-[#0b2a4a]">{p.isReturn ? "BON DE RETOUR" : sp.type === "achat" ? "BON D'ACHAT" : "BON DE RÉCEPTION"}</span>
          <div className="mt-1 text-[12px] font-normal text-black"><p className="font-semibold">N° {p.number}</p><p>Date : {d}</p>{p.supplierInvoice && <p>Facture fournisseur : {p.supplierInvoice}</p>}</div></>} />
        <section className="rounded border border-slate-400 p-3">
          <p className="text-xs uppercase text-slate-600">Fournisseur</p>
          <p className="font-bold">{p.supplierName || "—"}</p>
          {sup?.address && <p>{sup.address}</p>}{sup?.phone && <p dir="ltr">{sup.phone}</p>}
          {sup && [["RC", sup.rc], ["ICE", sup.ice], ["IF", sup.fiscalId]].some(([, v]) => v) && <p>{[["RC", sup.rc], ["ICE", sup.ice], ["IF", sup.fiscalId]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join(" · ")}</p>}
        </section>
        <LetterTable cols={[{ label: "N°", w: "2.8rem" }, { label: "Désignation" }, { label: "Qté", w: "4.5rem", end: true }, { label: p.vatRate ? "Prix HT" : "Prix", w: "7.5rem", end: true }, { label: "Total", w: "8rem", end: true }]}
          rows={p.items.map((i, k) => [k + 1, <>{i.name}<span className="text-slate-500"> {i.reference}</span></>, i.quantity, m(i.unitCost), m(i.lineTotal)])}>
        <div className="ms-auto w-72">
          {/* Achat sans TVA (BL fournisseur) : pas de détail HT / TVA / TTC */}
          {p.vatRate > 0 ? <>
            <div className={row}><span>Total HT</span><span>{m(p.totalHT)}</span></div>
            <div className={row}><span>TVA {p.vatRate} %</span><span>{m(p.vatAmount)}</span></div>
            <div className={row}><span>Total TTC</span><span>{m(p.totalHT + p.vatAmount)}</span></div>
          </> : p.stamp > 0 && <div className={row}><span>Total</span><span>{m(p.totalHT)}</span></div>}
          {p.stamp > 0 && <div className={row}><span>Timbre</span><span>{m(p.stamp)}</span></div>}
          <div className="mt-1 flex justify-between bg-[#124464] px-2 py-1.5 text-[14px] font-bold text-white"><span>Net à payer</span><span>{m(p.total)}</span></div>
          <div className={row}><span>{a.method}</span><span>{(t.common.methods as Record<string, string>)[p.payMethod]}</span></div>
          <div className={row}><span>Payé</span><span>{m(p.paid)}</span></div>
          <div className={row}><span>Reste</span><span>{m(p.remaining)}</span></div>
        </div>
        {p.note && <p className="rounded bg-slate-50 p-2">{p.note}</p>}
        <LetterBottom s={s} />
        </LetterTable>
      </article>
    </div>
  );
}
