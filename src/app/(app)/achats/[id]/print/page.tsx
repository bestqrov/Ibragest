import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { getParty } from "@/lib/parties";
import { getPurchase } from "@/lib/purchases";
import { getSettings } from "@/lib/settings";

/** Impression A4 du bon de réception : lignes N° · Désignation · Qté · Prix HT · Total, puis HT / TVA / TTC / timbre. */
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
      <article className="flex w-[210mm] min-h-[297mm] flex-col gap-5 bg-white p-[14mm] text-[12px] text-black shadow print:shadow-none">
        <header className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.logo && s.logoOnInvoice && <img src={s.logo} alt="" className="max-h-20 max-w-32 object-contain" />}
            <div><p className="text-lg font-bold">{s.companyName}</p><p>{s.activity}</p><p>{s.address}</p><p dir="ltr">{s.phone}</p></div>
          </div>
          <div className="text-end">
            <p className="text-2xl font-extrabold">{p.isReturn ? "BON DE RETOUR" : sp.type === "achat" ? "BON D'ACHAT" : "BON DE RÉCEPTION"}</p>
            <p className="font-semibold">N° {p.number}</p><p>Date : {d}</p>
            {p.supplierInvoice && <p>Facture fournisseur : {p.supplierInvoice}</p>}
          </div>
        </header>
        <section className="rounded border border-slate-400 p-3">
          <p className="text-xs uppercase text-slate-600">Fournisseur</p>
          <p className="font-bold">{p.supplierName || "—"}</p>
          {sup?.address && <p>{sup.address}</p>}{sup?.phone && <p dir="ltr">{sup.phone}</p>}
          {sup && [["RC", sup.rc], ["ICE", sup.ice], ["IF", sup.fiscalId]].some(([, v]) => v) && <p>{[["RC", sup.rc], ["ICE", sup.ice], ["IF", sup.fiscalId]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join(" · ")}</p>}
        </section>
        <table className="w-full border-collapse">
          <thead><tr className="bg-[#124464] text-white">
            <th className="border border-slate-400 px-2 py-1 text-start">N°</th><th className="border border-slate-400 px-2 py-1 text-start">Désignation</th>
            <th className="border border-slate-400 px-2 py-1 text-end">Qté</th><th className="border border-slate-400 px-2 py-1 text-end">Prix {p.vatRate ? "HT" : ""}</th><th className="border border-slate-400 px-2 py-1 text-end">Total</th>
          </tr></thead>
          <tbody>{p.items.map((i, k) => (
            <tr key={k}><td className="border border-slate-300 px-2 py-1">{k + 1}</td><td className="border border-slate-300 px-2 py-1">{i.name}<span className="text-slate-500"> {i.reference}</span></td>
              <td className="border border-slate-300 px-2 py-1 text-end">{i.quantity}</td><td className="border border-slate-300 px-2 py-1 text-end">{m(i.unitCost)}</td><td className="border border-slate-300 px-2 py-1 text-end">{m(i.lineTotal)}</td></tr>
          ))}</tbody>
        </table>
        <div className="ms-auto w-72">
          <div className={row}><span>Total HT</span><span>{m(p.totalHT)}</span></div>
          <div className={row}><span>TVA {p.vatRate} %</span><span>{m(p.vatAmount)}</span></div>
          <div className={row}><span>Total TTC</span><span>{m(p.totalHT + p.vatAmount)}</span></div>
          {p.stamp > 0 && <div className={row}><span>Timbre</span><span>{m(p.stamp)}</span></div>}
          <div className="mt-1 flex justify-between bg-[#124464] px-2 py-1.5 text-[14px] font-bold text-white"><span>Net à payer</span><span>{m(p.total)}</span></div>
          <div className={row}><span>{a.method}</span><span>{(t.common.methods as Record<string, string>)[p.payMethod]}</span></div>
          <div className={row}><span>Payé</span><span>{m(p.paid)}</span></div>
          <div className={row}><span>Reste</span><span>{m(p.remaining)}</span></div>
        </div>
        {p.note && <p className="rounded bg-slate-50 p-2">{p.note}</p>}
        <footer className="mt-auto border-t border-slate-300 pt-2 text-center text-[10px] text-slate-600">{s.taxIds}</footer>
      </article>
    </div>
  );
}
