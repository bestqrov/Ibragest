import type { Dict } from "@/i18n/dictionaries";
import type { getSale } from "@/lib/sales";
import type { SettingsData } from "@/models/Settings";

/** Nom importé d'un CSV avec ses guillemets ("CARTABLE 16""") : guillemets d'export retirés à l'impression. */
const cleanName = (n: string) => (/^".*"$/.test(n) ? n.slice(1, -1).replace(/"+/g, '"') : n).trim();

/** Ticket de caisse, disposition Gesfots : en-tête court, puis tableau Qté · Articles · PU · RM · Total. Les mentions fiscales restent sur la facture. */
export function TicketPaper({ t, sale, s, width }: {
  t: Dict; sale: NonNullable<Awaited<ReturnType<typeof getSale>>>; s: SettingsData; width: string;
}) {
  const n = (v: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v / 100);
  const d = new Date(sale.date);
  const date = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  // Rouleau étroit (50 / 58 mm) : la désignation prend toute la largeur, les chiffres passent dessous
  const narrow = width !== "80mm";
  const numCell = "whitespace-nowrap py-1 ps-2 text-end align-top tabular-nums";
  const rule = <hr className="my-2 border-t border-black" />;
  const sum = (label: string, v: number, cls = "") => (
    <div className={`flex items-baseline justify-between gap-2 ${cls}`}><span>{label}</span><span className="whitespace-nowrap tabular-nums" dir="ltr">{n(v)} DH</span></div>
  );
  return (
    <article style={{ width, fontFamily: "Arial, Helvetica, sans-serif" }}
      className={`break-after-page bg-white p-3 leading-snug text-black shadow last:break-after-auto print:shadow-none ${narrow ? "text-[0.6875rem]" : "text-[0.75rem]"}`}>
      <header className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.logo && s.logoOnTicket && <img src={s.logo} alt="" className="mx-auto mb-1 max-h-16 max-w-[70%] object-contain grayscale" />}
        {s.companyName && <div className="text-[1.125rem] font-bold leading-tight">{s.companyName}</div>}
        {s.address && <div className="mt-0.5 text-[0.6875rem]">{s.address}</div>}
        {s.phone && <div className="text-[0.6875rem]">{t.settings.phone} : <bdi dir="ltr">{s.phone}</bdi></div>}
      </header>
      {rule}
      <div className="flex items-baseline justify-between gap-2"><span className="font-bold" dir="ltr">N° {sale.saleNumber}</span><span className="whitespace-nowrap tabular-nums" dir="ltr">{date} {time}</span></div>
      {sale.clientName && <div className="mt-0.5">{t.ticket.client} : <b>{sale.clientName}</b></div>}
      {sale.isReturn && <div className="my-1 border border-black text-center font-bold">{t.ticket.returnStamp}</div>}
      {sale.status === "cancelled" && <div className="my-1 border border-black text-center font-bold">{t.ticket.cancelledStamp}</div>}
      <table className="mt-2 w-full border-collapse">
        <thead>
          <tr className="border-y border-black">
            <th className="py-1 pe-2 text-start">{t.ticket.cols.qty}</th>
            {!narrow && <th className="w-full py-1 text-start">{t.ticket.cols.item}</th>}
            <th className="py-1 ps-2 text-end">{t.ticket.cols.price}</th>
            <th className="py-1 ps-2 text-end">{t.ticket.cols.discount}</th>
            <th className="py-1 ps-2 text-end">{t.ticket.cols.total}</th>
          </tr>
        </thead>
        {sale.items.map((i, k) => (
          <tbody key={k} className="break-inside-avoid">
            {narrow && <tr><td colSpan={4} className="pt-1 [overflow-wrap:anywhere]">{cleanName(i.name)}</td></tr>}
            <tr>
              <td className="whitespace-nowrap py-1 pe-2 align-top tabular-nums">{String(i.quantity).replace(".", ",")}</td>
              {!narrow && <td className="py-1 align-top [overflow-wrap:anywhere]">{cleanName(i.name)}</td>}
              <td className={numCell}>{n(i.unitPrice)}</td><td className={numCell}>{n(i.discount)}</td><td className={numCell}>{n(i.lineTotal)}</td>
            </tr>
          </tbody>
        ))}
      </table>
      <div className="mt-1 border-t border-black pt-1.5">
        {sum(t.common.total, sale.total, "mb-1 text-[1rem] font-bold")}
        {sum(`${t.sales.versement}${sale.payment.method === "cash" ? "" : ` (${t.common.methods[sale.payment.method as keyof typeof t.common.methods] ?? ""})`}`, sale.payment.versement)}
        {sale.payment.rendu > 0 && sum(t.sales.rendu, sale.payment.rendu)}
        {sale.payment.reste > 0 && sum(t.common.remaining, sale.payment.reste, "font-bold")}
      </div>
      {s.ticketFooter && <>{rule}<p className="text-center">{s.ticketFooter}</p></>}
    </article>
  );
}
