import { Fragment } from "react";
import type { Dict } from "@/i18n/dictionaries";
import type { getSale } from "@/lib/sales";
import type { SettingsData } from "@/models/Settings";

/** Nom importé d'un CSV avec ses guillemets ("CARTABLE 16""") : guillemets d'export retirés à l'impression. */
const cleanName = (n: string) => (/^".*"$/.test(n) ? n.slice(1, -1).replace(/"+/g, '"') : n).trim();

/**
 * Ticket de caisse. Haut comme Gesfots (logo, coordonnées, client, N° / date / heure), puis tableau
 * Qté · Articles · PU · RM · Total et totaux alignés. Tout en noir franc et en pt, pour l'imprimante thermique.
 */
export function TicketPaper({ t, sale, s, width }: {
  t: Dict; sale: NonNullable<Awaited<ReturnType<typeof getSale>>>; s: SettingsData; width: string;
}) {
  const T = t.ticket;
  const n = (v: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v / 100);
  const d = new Date(sale.date);
  const zone = { timeZone: "Africa/Casablanca" } as const;
  const date = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", ...zone });
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", ...zone });
  // Rouleau étroit (50 / 58 mm) : la désignation prend toute la largeur, les chiffres passent dessous
  const narrow = width !== "80mm";
  // Adresse et contact tiennent chacun sur une ligne : la taille s'adapte à la longueur (7 pt au moins, sinon retour à la ligne)
  const usable = (parseInt(width) - 8) * 2.835;
  const oneLine = (text: string): React.CSSProperties => {
    const pt = Math.min(narrow ? 8 : 9.5, usable / (text.length * 0.54));
    return pt >= 7 ? { fontSize: `${pt.toFixed(2)}pt`, whiteSpace: "nowrap" } : {};
  };
  const contact = [s.phone && `Tél : ${s.phone}`, s.email].filter(Boolean).join(" · ");
  const numCell = "whitespace-nowrap py-[0.35em] ps-[0.6em] text-end align-top tabular-nums";
  const th = "py-[0.35em] font-bold";
  const sum = (label: string, v: number, cls = "") => (
    <div className={`flex items-baseline justify-between gap-2 ${cls}`}><span>{label}</span><span className="whitespace-nowrap tabular-nums" dir="ltr">{n(v)} DH</span></div>
  );
  const stamp = (text: string) => <div className="mt-[0.8em] border-[1.5px] border-black py-[0.2em] text-center text-[1.25em] font-bold tracking-wide">{text}</div>;
  const line = "border-t-[1.5px] border-black";
  // Articles repris dans un bon de vente : après les articles livrés, sous un titre « RETOUR »
  const back = sale.isReturn ? [] : sale.items.filter((i) => i.quantity < 0);
  const out = back.length ? sale.items.filter((i) => i.quantity >= 0) : sale.items;
  const refund = back.length > 0 && sale.total < 0;
  const label = (i: (typeof sale.items)[number]) => cleanName(i.name) + (i.condition === "damaged" ? " (abîmé)" : "");
  return (
    <article style={{ width, fontFamily: "Arial, Helvetica, sans-serif", fontSize: narrow ? "8pt" : "9.5pt" }}
      className="break-after-page bg-white px-[4mm] py-[4mm] font-medium leading-snug text-black shadow last:break-after-auto print:shadow-none">
      <header className="text-center">
        {s.logoOnTicket
          // Contraste poussé : un logo en couleur sort en noir net au lieu d'une trame grise
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={s.logo || "/logo.png"} alt={s.companyName} style={{ filter: "grayscale(1) brightness(0.85) contrast(4)" }} className={`mx-auto mb-[0.8em] object-contain ${narrow ? "max-h-[16mm] max-w-[34mm]" : "max-h-[22mm] max-w-[48mm]"}`} />
          : s.companyName && <div className="mb-[0.3em] text-[1.6em] font-bold leading-tight">{s.companyName}</div>}
        <div className="space-y-[0.15em]">
          {s.address && <div style={oneLine(s.address)} className="text-balance">{s.address}</div>}
          {(s.phone || s.email) && (
            <div style={oneLine(contact)} className="text-balance">
              {s.phone && <span className="whitespace-nowrap"><b>Tél :</b> <bdi dir="ltr">{s.phone}</bdi></span>}
              {s.phone && s.email && " · "}
              {s.email && <bdi dir="ltr" className="[overflow-wrap:anywhere]">{s.email}</bdi>}
            </div>
          )}
        </div>
      </header>

      <section className={`mt-[0.9em] space-y-[0.25em] pt-[0.7em] ${line}`}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[1.2em] font-bold" dir="ltr">N° {sale.saleNumber}</span>
          <span className="whitespace-nowrap">{T.day} : <bdi dir="ltr" className="font-bold tabular-nums">{date}</bdi></span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 [overflow-wrap:anywhere]">{T.client} : <b>{sale.clientName || t.caisse.counter}</b></span>
          <span className="whitespace-nowrap">{T.time} : <bdi dir="ltr" className="font-bold tabular-nums">{time}</bdi></span>
        </div>
      </section>
      {sale.isReturn && stamp(T.returnStamp)}
      {sale.status === "cancelled" && stamp(T.cancelledStamp)}

      <table className="mt-[0.8em] w-full border-collapse">
        <thead>
          <tr className="border-y-[1.5px] border-black">
            <th className={`${th} pe-[0.6em] text-start`}>{T.cols.qty}</th>
            {!narrow && <th className={`${th} w-full text-start`}>{T.cols.item}</th>}
            <th className={`${th} ps-[0.6em] text-end`}>{T.cols.price}</th>
            <th className={`${th} ps-[0.6em] text-end`}>{T.cols.discount}</th>
            <th className={`${th} ps-[0.6em] text-end`}>{T.cols.total}</th>
          </tr>
        </thead>
        {[...out, ...back].map((i, k) => (
          <Fragment key={k}>
          {back.length > 0 && k === out.length && <tbody className="break-after-avoid"><tr><td colSpan={narrow ? 4 : 5} className={`pt-[0.5em] font-bold ${line}`}>{T.returnStamp}</td></tr></tbody>}
          <tbody className="break-inside-avoid">
            {narrow && <tr><td colSpan={4} className="pt-[0.35em] [overflow-wrap:anywhere]">{label(i)}</td></tr>}
            <tr>
              <td className="whitespace-nowrap py-[0.35em] pe-[0.6em] align-top font-bold tabular-nums">{String(i.quantity).replace(".", ",")}</td>
              {!narrow && <td className="py-[0.35em] align-top [overflow-wrap:anywhere]">{label(i)}</td>}
              <td className={numCell}>{n(i.unitPrice)}</td><td className={numCell}>{n(i.discount)}</td><td className={`${numCell} font-bold`}>{n(i.lineTotal)}</td>
            </tr>
          </tbody>
          </Fragment>
        ))}
      </table>

      <section className={`mt-[0.3em] space-y-[0.2em] pt-[0.6em] ${line}`}>
        {back.length > 0 && sum(t.caisse.v.delivered, out.reduce((a, i) => a + i.lineTotal, 0))}
        {back.length > 0 && sum(t.caisse.v.returned, back.reduce((a, i) => a + i.lineTotal, 0))}
        {sum(t.common.total, sale.total, "pb-[0.2em] text-[1.45em] font-bold")}
        {sum(`${t.sales.versement}${sale.payment.method === "cash" ? "" : ` (${t.common.methods[sale.payment.method as keyof typeof t.common.methods] ?? ""})`}`, sale.payment.versement)}
        {sum(t.sales.rendu, sale.payment.rendu)}
        {refund && sale.payment.reste < 0
          ? sum("Déduit du compte", -sale.payment.reste, "font-bold")
          : sum(t.common.remaining, sale.payment.reste, sale.payment.reste > 0 ? "font-bold" : "")}
      </section>
      {sale.payment.reste > 0 && !sale.isReturn && sale.status !== "cancelled" && stamp(T.credit)}

      <footer className={`mt-[0.9em] pt-[0.6em] text-center ${line}`}>
        {sale.by && <div>{T.seller} : <b>{sale.by}</b></div>}
        {s.ticketFooter && <p className="mt-[0.3em] font-bold">{s.ticketFooter}</p>}
      </footer>
    </article>
  );
}
