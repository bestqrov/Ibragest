import { notFound } from "next/navigation";
import { LetterBottom, LetterTop } from "@/components/Letterhead";
import { PrintButton } from "@/components/PrintButton";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getParty } from "@/lib/parties";
import { getSettings } from "@/lib/settings";
import { getSupplierOrder } from "@/lib/supplierOrders";

/** Bon de commande A4 pour le fournisseur. Prix et totaux seulement avec ?prix=1. */
export default async function PrintSupplierOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ prix?: string; auto?: string }> }) {
  await requirePermission("managePurchases");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [{ lang, t }, o, s] = await Promise.all([getDict(), getSupplierOrder(id), getSettings()]);
  if (!o) notFound();
  const sup = await getParty("supplier", o.supplierId);
  const prices = sp.prix === "1";
  const m = (v: number) => formatMoney(v, lang);
  const th = "border border-slate-400 px-2 py-1", td = "border border-slate-300 px-2 py-1";
  const row = "flex justify-between border-b border-slate-300 py-1";
  const ids = sup ? [["RC", sup.rc], ["ICE", sup.ice], ["IF", sup.fiscalId]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join(" · ") : "";
  return (
    <div className="flex min-h-screen flex-col items-center gap-4 bg-slate-100 py-6 print:block print:min-h-0 print:bg-white print:py-0">
      <div className="print:hidden"><PrintButton label={t.purchases.send.print} auto={sp.auto === "1"} /></div>
      <style>{"@page { size: A4 portrait; margin: 0 }"}</style>
      <article className="relative flex w-[210mm] min-h-[297mm] flex-col gap-5 overflow-hidden bg-white px-[14mm] pt-[6mm] text-[12px] text-black shadow [print-color-adjust:exact] print:min-h-[296mm] print:shadow-none">
        <LetterTop s={s} showLogo={s.logoOnInvoice} title={<><span className="text-[1.8em] font-extrabold uppercase leading-tight tracking-wide text-[#0b2a4a]">BON DE COMMANDE</span>
          <div className="mt-1 text-[12px] font-normal text-black"><p className="font-semibold">N° {o.number}</p><p>Date : {new Date(o.date).toLocaleDateString("fr-MA")}</p></div></>} />
        <section className="rounded border border-slate-400 p-3">
          <p className="text-xs uppercase text-slate-600">Fournisseur</p>
          <p className="font-bold">{o.supplierName || "—"}</p>
          {sup?.address && <p>{sup.address}</p>}{sup?.phone && <p dir="ltr">{sup.phone}</p>}{ids && <p>{ids}</p>}
        </section>
        <table className="w-full border-collapse">
          <thead><tr className="bg-[#124464] text-white">
            <th className={`${th} w-10 text-start`}>N°</th><th className={`${th} text-start`}>Désignation</th><th className={`${th} w-24 text-end`}>Qté</th>
            {prices && <><th className={`${th} text-end`}>Prix {o.vatRate ? "HT" : ""}</th><th className={`${th} text-end`}>Total</th></>}
          </tr></thead>
          <tbody>{o.items.map((i, k) => (
            <tr key={k} className="break-inside-avoid"><td className={td}>{k + 1}</td><td className={td}>{i.name}<span className="text-slate-500"> {i.reference}</span></td><td className={`${td} text-end font-semibold`}>{i.quantity}</td>
              {prices && <><td className={`${td} text-end`}>{m(i.unitCost)}</td><td className={`${td} text-end`}>{m(i.lineTotal)}</td></>}</tr>
          ))}</tbody>
        </table>
        {prices && <div className="ms-auto w-72">
          {o.vatRate > 0 && <>
            <div className={row}><span>Total HT</span><span>{m(o.totalHT)}</span></div>
            <div className={row}><span>TVA {o.vatRate} %</span><span>{m(o.vatAmount)}</span></div>
          </>}
          <div className="mt-1 flex justify-between bg-[#124464] px-2 py-1.5 text-[14px] font-bold text-white"><span>{o.vatRate > 0 ? "Total TTC" : "Total"}</span><span>{m(o.total)}</span></div>
        </div>}
        {o.note && <p className="rounded bg-slate-50 p-2">{o.note}</p>}
        <LetterBottom s={s} />
      </article>
    </div>
  );
}
