import { formatMoney } from "@/lib/money";
import type { getSale } from "@/lib/sales";
import type { SettingsData } from "@/models/Settings";
import type { Dict } from "@/i18n/dictionaries";

type Sale = NonNullable<Awaited<ReturnType<typeof getSale>>>;
export type SheetPaper = "A4" | "A5";

// Tailles en pt / em (et non en rem) : l'impression ne dépend pas de la taille de police choisie pour l'écran.
const SHEET: Record<SheetPaper, { cls: string; pad: string }> = {
  A4: { cls: "w-[210mm] min-h-[297mm] text-[10.5pt] print:min-h-[296mm]", pad: "px-[14mm]" },
  A5: { cls: "w-[148mm] min-h-[210mm] text-[7.6pt] print:min-h-[209mm]", pad: "px-[8mm]" },
};

/** Document commercial pleine page (A4 ou A5) : facture, BL, avoir, devis ou bon de vente. En français, comme l'usage au Maroc. */
export function SaleSheet({ t, sale, s, paper, copies, title, number, client, showLogo, reference, vat, words, payment, footer }: {
  t: Dict; sale: Sale; s: SettingsData; paper: SheetPaper; copies: number; title: string; number: string;
  client?: { address?: string; phone?: string; taxIds?: string } | null; showLogo: boolean;
  reference?: string; vat?: boolean; words?: React.ReactNode; payment?: boolean; footer?: string;
}) {
  const T = t.ticket;
  const m = (v: number) => formatMoney(v, "fr");
  const ttc = Math.abs(sale.total);
  const ht = s.vatRate ? Math.round(ttc / (1 + s.vatRate / 100)) : ttc;
  const anyDiscount = sale.items.some((i) => i.discount > 0);
  const qtyTotal = sale.items.reduce((n, i) => n + Math.abs(i.quantity), 0);
  const isBL = title.toUpperCase().includes("LIVRAISON");
  const sheet = SHEET[paper];
  const date = new Date(sale.date).toLocaleDateString("fr-MA", { timeZone: "Africa/Casablanca" });
  const ids = [["RC", s.rc], ["ICE", s.ice], ["IF", s.ai], ["Patente", s.nis]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join("  ·  ") || s.taxIds;
  const phones = s.phone.split(/[;/,]/).map((x) => x.trim()).filter(Boolean);
  const th = "border-y-[2px] border-black px-[0.9em] py-[0.6em] font-bold uppercase tracking-wide text-[0.85em]";
  const td = "px-[0.9em] py-[0.6em] border-b border-slate-300";
  const row = "flex justify-between px-[1em] py-[0.55em]";
  return (
    <>
      <style>{`@page { size: ${paper} portrait; margin: 0 } @media print { body { background: #fff } }`}</style>
      {Array.from({ length: copies }, (_, copy) => (
        <article key={copy} lang="fr" dir="ltr"
          className={`relative flex flex-col overflow-hidden bg-white leading-normal text-slate-900 shadow break-after-page last:break-after-auto [print-color-adjust:exact] print:w-auto print:shadow-none ${sheet.cls}`}>

          {/* En-tête sans aplat (économie d'encre) : logo + société à gauche, titre à droite, filet noir dessous */}
          <header className={`flex shrink-0 items-center justify-between gap-[1.5em] border-b-[2px] border-black pb-[1.2em] pt-[2.2em] ${sheet.pad} mx-0`}>
            <div className="flex min-w-0 items-center gap-[1em]">
              {showLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.logo || "/logo.png"} alt="" className="max-h-[6.5em] max-w-[9em] object-contain" />
              )}
              <div className="min-w-0">
                <div className="text-[1.6em] font-extrabold uppercase leading-tight tracking-wide">{s.companyName}</div>
                {s.activity && <div className="text-[0.95em] text-slate-600">{s.activity}</div>}
              </div>
            </div>
            <div className="shrink-0 text-end">
              <div className="text-[2.1em] font-black uppercase leading-none tracking-[0.04em]">{title}</div>
              <div className="mt-[0.5em] inline-block rounded-md border border-black px-[0.8em] py-[0.15em] font-semibold">N° {number}</div>
            </div>
          </header>

          <div className={`flex flex-1 flex-col gap-[2em] pb-[1.5em] pt-[2.2em] ${sheet.pad}`}>
            {sale.status === "cancelled" && <div className="rounded-md border-2 border-red-600 py-[0.3em] text-center text-[1.3em] font-bold text-red-700">VENTE ANNULÉE</div>}

            {/* Client à gauche, détails du document à droite */}
            <section className="flex items-start justify-between gap-[2em]">
              <div className="min-w-0">
                <span className="inline-block border-b-[2px] border-black pb-[0.1em] text-[0.75em] font-bold uppercase tracking-[0.15em]">
                  {isBL ? "Livré à" : T.billedTo}
                </span>
                <div className="mt-[0.5em] text-[1.35em] font-bold" >{sale.clientName || "Client comptoir"}</div>
                <div className="mt-[0.2em] space-y-[0.1em] text-slate-600">
                  {client?.address && <div>{client.address}</div>}
                  {client?.phone && <div>Tél : {client.phone}</div>}
                  {client?.taxIds && <div className="text-[0.9em]">{client.taxIds}</div>}
                </div>
              </div>
              <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-[1.5em] gap-y-[0.35em] rounded-lg border border-slate-400 px-[1.3em] py-[0.9em]">
                <dt className="text-slate-500">{isBL ? "N° BL" : title.includes("FACTURE") ? "N° Facture" : "N°"}</dt><dd className="text-end font-bold">{number}</dd>
                <dt className="text-slate-500">Date</dt><dd className="text-end font-semibold">{date}</dd>
                {reference && <><dt className="text-slate-500">{reference.includes(",") ? "Bons" : "Réf. ticket"}</dt><dd className="text-end font-semibold">{reference}</dd></>}
                {payment && sale.by && <><dt className="text-slate-500">Caissier</dt><dd className="text-end font-semibold">{sale.by}</dd></>}
                {isBL && <><dt className="text-slate-500">Articles</dt><dd className="text-end font-semibold">{qtyTotal}</dd></>}
              </dl>
            </section>

            {/* Détail : en-tête coloré, colonne N° foncée, lignes aérées */}
            <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr className="border-y-[2px] border-black">
                  <th className={`${th} w-[3.2em] text-center`}>N°</th>
                  <th className={`${th} text-start`}>{T.designation}</th>
                  <th className={`${th} text-center`}>{T.qty}</th>
                  <th className={`${th} whitespace-nowrap text-end`}>{T.unitPrice}</th>
                  {anyDiscount && <th className={`${th} text-end`}>{T.discount}</th>}
                  <th className={`${th} whitespace-nowrap text-end`}>{T.amount}</th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((i, k) => (
                  <tr key={k} className="break-inside-avoid">
                    <td className={`${td} text-center text-slate-600`}>{String(k + 1).padStart(2, "0")}</td>
                    <td className={`${td} font-medium`}>{i.name}</td>
                    <td className={`${td} text-center tabular-nums`}>{Math.abs(i.quantity)}</td>
                    <td className={`${td} whitespace-nowrap text-end tabular-nums`}>{m(i.unitPrice)}</td>
                    {anyDiscount && <td className={`${td} whitespace-nowrap text-end tabular-nums`}>{i.discount ? m(i.discount) : ""}</td>}
                    <td className={`${td} whitespace-nowrap text-end font-semibold tabular-nums`}>{m(Math.abs(i.lineTotal))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Montant en lettres à gauche, totaux à droite */}
            <section className="flex break-inside-avoid items-start justify-between gap-[2em]">
              <div className="flex-1 space-y-[1em]">
                {words && (
                  <div>
                    <div className="text-[0.8em] font-bold uppercase tracking-[0.12em]">Montant en lettres</div>
                    <p className="mt-[0.3em] text-slate-700">{words}</p>
                  </div>
                )}
                {!isBL && s.rib && (
                  <div>
                    <div className="text-[0.8em] font-bold uppercase tracking-[0.12em]">Règlement</div>
                    <p className="mt-[0.3em] text-slate-700">RIB : {s.rib}</p>
                  </div>
                )}
              </div>
              <div className="w-[40%] shrink-0">
                {vat && s.vatRate > 0 && (
                  <>
                    <div className={`${row} border-b border-slate-300`}><span className="text-slate-600">{T.ht}</span><span className="font-semibold tabular-nums">{m(ht)}</span></div>
                    <div className={`${row} border-b border-slate-300`}><span className="text-slate-600">{T.vat} {s.vatRate} %</span><span className="font-semibold tabular-nums">{m(ttc - ht)}</span></div>
                  </>
                )}
                <div className={`${row} border-y-[2px] border-black py-[0.6em] text-[1.25em] font-black`}><span>{vat ? T.ttc : "Total"}</span><span className="tabular-nums">{m(ttc)}</span></div>
                {payment && !sale.isReturn && (
                  <>
                    <div className={`${row} border-b border-slate-300`}><span className="text-slate-600">Versement</span><span className="tabular-nums">{m(sale.payment.versement)}</span></div>
                    {sale.payment.rendu > 0 && <div className={`${row} border-b border-slate-300`}><span className="text-slate-600">Rendu</span><span className="tabular-nums">{m(sale.payment.rendu)}</span></div>}
                    {sale.payment.reste > 0 && <div className={`${row} font-bold text-red-700`}><span>Reste</span><span className="tabular-nums">{m(sale.payment.reste)}</span></div>}
                  </>
                )}
              </div>
            </section>

            {/* Signatures : BL = livreur + réception client ; autres = cachet */}
            {!payment && (
              <section className="mt-auto flex break-inside-avoid justify-between gap-[2em] pt-[1em]">
                {isBL
                  ? ["Signature du livreur", "Reçu par (nom, signature)"].map((l) => (
                    <div key={l} className="h-[7em] flex-1 border-t-2 pt-[0.4em] text-[0.9em] text-slate-600 border-black">{l}</div>))
                  : <div className="ms-auto h-[7em] w-[40%] border-t-2 pt-[0.4em] text-[0.9em] text-slate-600 border-black">{T.signature}</div>}
              </section>
            )}
            {footer && <p className={`${payment ? "mt-auto" : ""} text-center text-[0.9em] text-slate-500`}>{footer}</p>}
          </div>

          {/* Pied sans aplat : filet + coordonnées */}
          <footer className={`shrink-0 pb-[1.6em] ${sheet.pad}`}>
            <div className="flex flex-col items-center gap-[0.15em] border-t border-black pt-[0.7em] text-center text-[0.85em] text-slate-700">
              <div className="font-bold uppercase tracking-wide text-black">{s.companyName}</div>
              {s.address && <div>{s.address}</div>}
              {(phones.length > 0 || s.email) && <div dir="ltr">{[...phones.map((p) => `Tél ${p}`), s.email].filter(Boolean).join("  ·  ")}</div>}
              {ids && <div className="text-slate-500">{ids}</div>}
            </div>
          </footer>
        </article>
      ))}
    </>
  );
}
