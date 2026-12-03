import { formatMoney } from "@/lib/money";
import type { getSale } from "@/lib/sales";
import type { SettingsData } from "@/models/Settings";
import type { Dict } from "@/i18n/dictionaries";

type Sale = NonNullable<Awaited<ReturnType<typeof getSale>>>;
export type SheetPaper = "A4" | "A5";

// Tailles en pt / em (et non en rem) : l'impression ne dépend pas de la taille de police choisie pour l'écran.
const SHEET: Record<SheetPaper, { margin: string; cls: string }> = {
  A4: { margin: "14mm", cls: "w-[210mm] min-h-[297mm] p-[14mm] text-[11.5pt] print:min-h-[265mm]" },
  A5: { margin: "8mm", cls: "w-[148mm] min-h-[210mm] p-[8mm] text-[8.5pt] print:min-h-[190mm]" },
};

/** Document commercial pleine page (A4 ou A5) : facture, BL, avoir ou bon de vente. En français, comme l'usage au Maroc. */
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
  const sheet = SHEET[paper];
  const th = "border border-[#124464] px-[0.6em] py-[0.5em]";
  const td = "border border-slate-300 px-[0.6em] py-[0.5em]";
  const row = "flex justify-between border-b border-slate-300 px-[0.6em] py-[0.4em] last:border-b-0";
  return (
    <>
      <style>{`@page { size: ${paper} portrait; margin: ${sheet.margin} } @media print { body { background: #fff } }`}</style>
      {Array.from({ length: copies }, (_, copy) => (
        <article key={copy} lang="fr" dir="ltr"
          className={`flex flex-col gap-[1.4em] bg-white leading-normal text-black shadow break-after-page last:break-after-auto [print-color-adjust:exact] print:w-auto print:p-0 print:shadow-none ${sheet.cls}`}>
          <header className="flex items-center justify-between gap-[2em] border-b-[3px] border-[#124464] pb-[1em]">
            <div className="flex items-center gap-[1.2em]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {showLogo && <img src={s.logo || "/logo.png"} alt="" className="max-h-[7em] max-w-[11em] object-contain" />}
              <div>
                <div className="text-[1.5em] font-bold leading-tight">{s.companyName}</div>
                {s.activity && <div className="text-slate-700">{s.activity}</div>}
                {s.address && <div>{s.address}</div>}
                {s.phone && <div>Tél : {s.phone}</div>}
              </div>
            </div>
            <div className="shrink-0 text-end text-[1.9em] font-extrabold leading-tight tracking-wide text-[#124464]">{title}</div>
          </header>

          {sale.status === "cancelled" && <div className="border-2 border-black py-[0.3em] text-center text-[1.3em] font-bold">VENTE ANNULÉE</div>}

          {/* Deux cadres de même hauteur : document à gauche, client à droite */}
          <section className="grid grid-cols-2 gap-[1.2em]">
            <dl className="grid grid-cols-[auto_1fr] content-start gap-x-[1.2em] gap-y-[0.2em] rounded border border-slate-400 p-[0.9em]">
              <dt className="text-slate-600">N°</dt><dd className="font-bold">{number}</dd>
              <dt className="text-slate-600">Date</dt><dd>{new Date(sale.date).toLocaleDateString("fr-MA", { timeZone: "Africa/Casablanca" })}</dd>
              {reference && <><dt className="text-slate-600">Réf. ticket</dt><dd>{reference}</dd></>}
              {payment && sale.by && <><dt className="text-slate-600">Caissier</dt><dd>{sale.by}</dd></>}
            </dl>
            <div className="rounded border border-slate-400 p-[0.9em]">
              <div className="text-[0.8em] uppercase text-slate-600">{T.billedTo}</div>
              <div className="text-[1.1em] font-bold">{sale.clientName || "Client comptoir"}</div>
              {client?.address && <div>{client.address}</div>}
              {client?.phone && <div>Tél : {client.phone}</div>}
              {client?.taxIds && <div>{client.taxIds}</div>}
            </div>
          </section>

          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#124464] text-white">
                <th className={`${th} text-center`}>N°</th>
                <th className={`${th} w-full text-start`}>{T.designation}</th>
                <th className={`${th} text-end`}>{T.qty}</th>
                <th className={`${th} whitespace-nowrap text-end`}>{T.unitPrice}</th>
                {anyDiscount && <th className={`${th} text-end`}>{T.discount}</th>}
                <th className={`${th} whitespace-nowrap text-end`}>{T.amount}</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((i, k) => (
                <tr key={k} className="break-inside-avoid even:bg-slate-50">
                  <td className={`${td} text-center text-slate-600`}>{k + 1}</td>
                  <td className={td}>{i.name}</td>
                  <td className={`${td} text-end`}>{Math.abs(i.quantity)}</td>
                  <td className={`${td} whitespace-nowrap text-end`}>{m(i.unitPrice)}</td>
                  {anyDiscount && <td className={`${td} whitespace-nowrap text-end`}>{i.discount ? m(i.discount) : ""}</td>}
                  <td className={`${td} whitespace-nowrap text-end`}>{m(Math.abs(i.lineTotal))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Montant en lettres à gauche, totaux à droite */}
          <section className="flex break-inside-avoid items-start justify-between gap-[1.5em]">
            <div className="flex-1">{words && <p className="rounded border border-slate-400 p-[0.9em]">{words}</p>}</div>
            <div className="w-[45%] shrink-0 border border-slate-300">
            {vat && s.vatRate > 0 && (
              <>
                <div className={row}><span>{T.ht}</span><span>{m(ht)}</span></div>
                <div className={row}><span>{T.vat} {s.vatRate} %</span><span>{m(ttc - ht)}</span></div>
              </>
            )}
            <div className="flex justify-between bg-[#124464] px-[0.5em] py-[0.4em] text-[1.2em] text-white font-bold"><span>{vat ? T.ttc : "Total"}</span><span>{m(ttc)}</span></div>
            {payment && !sale.isReturn && (
              <>
                <div className={row}><span>Versement</span><span>{m(sale.payment.versement)}</span></div>
                {sale.payment.rendu > 0 && <div className={row}><span>Rendu</span><span>{m(sale.payment.rendu)}</span></div>}
                {sale.payment.reste > 0 && <div className={`${row} font-bold`}><span>Reste</span><span>{m(sale.payment.reste)}</span></div>}
              </>
            )}
            </div>
          </section>

          <footer className="mt-auto flex break-inside-avoid flex-col gap-[1.2em]">
            {!payment && (
              <div className="ms-auto h-[8em] w-[45%] rounded border border-slate-400 p-[0.6em] text-center text-[0.9em] text-slate-600">{T.signature}</div>
            )}
            {(s.taxIds || footer) && (
              <div className="border-t border-slate-400 pt-[0.6em] text-center text-[0.85em] text-slate-600">
                {s.taxIds && <div>{s.taxIds}</div>}
                {footer && <div>{footer}</div>}
              </div>
            )}
          </footer>
        </article>
      ))}
    </>
  );
}
