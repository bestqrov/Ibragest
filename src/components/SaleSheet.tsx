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
export function SaleSheet({ t, sale, s, paper, copies, title, number, client, showLogo, vat, words, payment, footer }: {
  t: Dict; sale: Sale; s: SettingsData; paper: SheetPaper; copies: number; title: string; number: string;
  client?: { address?: string; phone?: string; taxIds?: string; ice?: string } | null; showLogo: boolean;
  reference?: string;
  /** Détail HT / TVA / TTC : factures et devis. Un bon de livraison n'a pas de TVA, seulement le total. */
  vat?: boolean; words?: React.ReactNode; payment?: boolean; footer?: string;
}) {
  const T = t.ticket;
  const m = (v: number) => formatMoney(v, "fr");
  const ttc = Math.abs(sale.total);
  const ht = s.vatRate ? Math.round(ttc / (1 + s.vatRate / 100)) : ttc;
  const anyDiscount = sale.items.some((i) => i.discount > 0);
  // Bon de vente avec des articles repris : livrés d'abord, puis partie « RETOUR » en négatif, puis le net.
  const back = sale.isReturn ? [] : sale.items.filter((i) => i.quantity < 0);
  const out = back.length ? sale.items.filter((i) => i.quantity >= 0) : sale.items;
  const mixed = back.length > 0;
  const count = (l: typeof sale.items) => Math.round(l.reduce((n, i) => n + Math.abs(i.quantity), 0) * 1000) / 1000;
  const sumOf = (l: typeof sale.items) => l.reduce((n, i) => n + i.lineTotal, 0);
  const net = sale.total < 0 ? "En faveur du client" : vat ? "Net à payer TTC" : "Net à payer";
  const isBL = title.toUpperCase().includes("LIVRAISON");
  const sheet = SHEET[paper];
  const date = new Date(sale.date).toLocaleDateString("fr-MA", { timeZone: "Africa/Casablanca" });
  const phones = s.phone.split(/[;/,]/).map((x) => x.trim()).filter(Boolean);
  const th = "border border-black px-[0.7em] py-[0.55em] font-bold uppercase tracking-wide text-[0.85em]";
  const td = "border border-black px-[0.7em] py-[0.5em]";
  const tl = "border border-black px-[0.7em] py-[0.5em] text-start font-normal whitespace-nowrap";
  const span = anyDiscount ? 4 : 3; // totaux alignés sous les colonnes P.U. (libellé) et Montant (valeur)
  const tv = "border border-black px-[0.8em] py-[0.5em] text-end tabular-nums whitespace-nowrap";
  const row = (i: (typeof sale.items)[number], k: number) => (
    <tr key={k} className="break-inside-avoid">
      <td className={`${td} text-center text-slate-600`}>{String(k + 1).padStart(2, "0")}</td>
      <td className={`${td} font-medium`}>{i.name}{!vat && i.condition === "damaged" && " (abîmé)"}</td>
      <td className={`${td} text-center tabular-nums`}>{mixed ? i.quantity : Math.abs(i.quantity)}</td>
      <td className={`${td} whitespace-nowrap text-end tabular-nums`}>{m(i.unitPrice)}</td>
      {anyDiscount && <td className={`${td} whitespace-nowrap text-end tabular-nums`}>{i.discount ? m(i.discount) : ""}</td>}
      <td className={`${td} whitespace-nowrap text-end font-semibold tabular-nums`}>{m(mixed ? i.lineTotal : Math.abs(i.lineTotal))}</td>
    </tr>
  );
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
                  {client?.taxIds && !client.ice && <div className="text-[0.9em]">{client.taxIds}</div>}
                </div>
              </div>
              <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-[1em] gap-y-[0.3em]">
                <dt className="text-slate-600">Date :</dt><dd className="font-semibold">{date}</dd>
                <dt className="text-slate-600">ICE Client :</dt><dd className="font-semibold">{client?.ice || "—"}</dd>
                {payment && sale.by && <><dt className="text-slate-600">Caissier :</dt><dd className="font-semibold">{sale.by}</dd></>}
                {isBL && <><dt className="text-slate-600">Articles :</dt><dd className="font-semibold">{count(out)}</dd></>}
                {isBL && mixed && <><dt className="text-slate-600">Articles repris :</dt><dd className="font-semibold">{count(back)}</dd></>}
              </dl>
            </section>

            {/* Détail : en-tête coloré, colonne N° foncée, lignes aérées */}
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={`${th} w-[3.2em] text-center`}>N°</th>
                  <th className={`${th} text-start`}>{T.designation}</th>
                  <th className={`${th} text-center`}>{T.qty}</th>
                  <th className={`${th} whitespace-nowrap text-end`}>{vat ? T.unitPrice : "P.U."}</th>
                  {anyDiscount && <th className={`${th} text-end`}>{T.discount}</th>}
                  <th className={`${th} whitespace-nowrap text-end`}>{vat ? T.amount : "Montant"}</th>
                </tr>
              </thead>
              <tbody>
                {out.map(row)}
                {mixed && <tr className="break-inside-avoid break-after-avoid"><th colSpan={anyDiscount ? 6 : 5} className={`${th} text-start`}>Retour (articles repris au client)</th></tr>}
                {back.map((i, k) => row(i, out.length + k))}
              </tbody>
              <tfoot className="break-inside-avoid">
                {mixed && (
                  <>
                    <tr><td colSpan={span} className="border-0" /><th className={tl}>Total livré</th><td className={tv}>{m(sumOf(out))}</td></tr>
                    <tr><td colSpan={span} className="border-0" /><th className={tl}>Total retour</th><td className={tv}>{m(sumOf(back))}</td></tr>
                  </>
                )}
                {vat && (
                  <>
                    <tr><td colSpan={span} className="border-0" /><th className={tl}>Total H.T</th><td className={tv}>{m(ht)}</td></tr>
                    <tr><td colSpan={span} className="border-0" /><th className={tl}>TVA {s.vatRate} %</th><td className={tv}>{m(ttc - ht)}</td></tr>
                  </>
                )}
                <tr><td colSpan={span} className="border-0" /><th className={`${tl} font-bold`}>{mixed ? net : vat ? "Total TTC" : "Total"}</th><td className={`${tv} font-bold`}>{m(ttc)}</td></tr>
                {payment && sale.total < 0 && !sale.isReturn && (
                  <tr><td colSpan={span} className="border-0" /><th className={tl}>{sale.payment.reste < 0 ? "Déduit du compte" : "Rendu"}</th><td className={tv}>{m(ttc)}</td></tr>
                )}
                {payment && !sale.isReturn && sale.total >= 0 && (
                  <>
                    <tr><td colSpan={span} className="border-0" /><th className={tl}>Versement</th><td className={tv}>{m(sale.payment.versement)}</td></tr>
                    {sale.payment.rendu > 0 && <tr><td colSpan={span} className="border-0" /><th className={tl}>Rendu</th><td className={tv}>{m(sale.payment.rendu)}</td></tr>}
                    {sale.payment.reste > 0 && <tr><td colSpan={span} className="border-0" /><th className={`${tl} font-bold`}>Reste</th><td className={`${tv} font-bold`}>{m(sale.payment.reste)}</td></tr>}
                  </>
                )}
              </tfoot>
            </table>

            {/* Montant en lettres à gauche, totaux à droite */}
            <section className="break-inside-avoid">
              <div className="space-y-[1em]">
                {words && (
                  <div>
                    <div className="text-[0.8em] font-bold uppercase tracking-[0.12em]">Montant en lettres</div>
                    <p className="mt-[0.3em] text-slate-700">{words}</p>
                  </div>
                )}
              </div>
            </section>

            {/* Signatures : BL = livreur + réception client ; autres = cachet */}
            {!payment && (
              <section className="mt-auto flex break-inside-avoid justify-between gap-[2em] pt-[1em]">
                {isBL
                  ? ["Signature du livreur", "Reçu par (nom, signature)"].map((l) => (
                    <div key={l} className="h-[7em] flex-1 pt-[0.4em] text-[0.9em] font-semibold text-slate-700">{l}</div>))
                  : <div className="ms-auto h-[7em] w-[40%] pt-[0.4em] text-center text-[0.9em] font-semibold text-slate-700">{T.signature}</div>}
              </section>
            )}
            {footer && <p className={`${payment ? "mt-auto" : ""} text-center text-[0.9em] text-slate-500`}>{footer}</p>}
          </div>

          {/* Pied sans aplat : filet + coordonnées */}
          <footer className={`shrink-0 pb-[1.6em] ${sheet.pad}`}>
            <div className="flex flex-col items-center gap-[0.15em] border-t border-black pt-[0.7em] text-center text-[0.85em] text-slate-700">
              <div>{[s.address && <><strong>Adresse :</strong> {s.address}</>, s.ice && <><strong>ICE :</strong> {s.ice}</>, phones.length > 0 && <span dir="ltr"><strong>Téléphone :</strong> {phones.join(" / ")}</span>]
                .filter(Boolean).map((x, k) => <span key={k}>{k > 0 && <span className="mx-[0.6em] text-slate-400">|</span>}{x}</span>)}</div>
            </div>
          </footer>
        </article>
      ))}
    </>
  );
}
