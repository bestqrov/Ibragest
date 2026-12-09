import Link from "next/link";
import {
  Banknote, CalendarClock, ClipboardList, FilePlus2, FileText, HandCoins, List, ListChecks, MonitorSmartphone,
  Receipt, RotateCcw, ScrollText, ShoppingCart, UserPlus, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { dateFmt } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { Invoice } from "@/models/Invoice";
import { Party } from "@/models/Party";
import { Quote } from "@/models/Quote";
import { Sale } from "@/models/Sale";

// Écran « Vente » copié de Gesfots : compteurs en haut, panneau d'infos à gauche, blocs Client (bleu) et Vente (rouge).
async function hubData() {
  await connectDB();
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const [clients, today, invoices, devis, commandes, debt, last] = await Promise.all([
    Party.countDocuments({ kind: "client" }),
    Sale.aggregate([{ $match: { status: "completed", kind: "sale", date: { $gte: day } } }, { $group: { _id: null, n: { $sum: 1 }, t: { $sum: "$total" } } }]),
    Invoice.countDocuments({}),
    Quote.countDocuments({ kind: "devis" }),
    Quote.countDocuments({ kind: "commande" }),
    Party.aggregate([{ $match: { kind: "client", balance: { $gt: 0 } } }, { $group: { _id: null, n: { $sum: 1 }, s: { $sum: "$balance" } } }]),
    Sale.findOne({ status: "completed" }, "saleNumber clientName date total").sort({ date: -1 }).lean(),
  ]);
  return {
    clients, salesToday: today[0]?.n ?? 0, totalToday: today[0]?.t ?? 0, invoices, devis, commandes,
    debtors: debt[0]?.n ?? 0, debt: debt[0]?.s ?? 0,
    last: last ? { number: last.saleNumber ?? "", client: last.clientName ?? "", date: last.date.toISOString(), total: last.total } : null,
  };
}

function Tile({ label, value, color, icon: Icon, href }: { label: string; value: string; color: string; icon: LucideIcon; href: string }) {
  return (
    <Link href={href} className="flex min-w-0 flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm hover:shadow-md">
      <span className={`${color} truncate px-2 py-1 text-center text-xs font-semibold text-white`}>{label}</span>
      <span className="flex items-center justify-between gap-2 px-3 py-2">
        <Icon className="size-7 text-slate-500" aria-hidden />
        <span className="truncate text-xl font-bold tabular-nums" dir="ltr">{value}</span>
      </span>
    </Link>
  );
}

function Action({ label, href, icon: Icon }: { label: string; href: string; icon: LucideIcon }) {
  return (
    <Link href={href} className="flex h-12 items-center justify-between gap-2 rounded-sm border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-400 hover:bg-slate-50">
      <span className="truncate">{label}</span><Icon className="size-5 shrink-0 text-slate-600" aria-hidden />
    </Link>
  );
}

export default async function VentesHub() {
  const user = await requirePermission("viewSales");
  const { lang } = await getDict();
  const m = (v: number) => formatMoney(v, lang);
  const d = await hubData();
  const P = user.permissions;

  const clientActions: [string, string, LucideIcon, boolean][] = [
    ["Ajouter client", "/clients/new", UserPlus, P.manageClients],
    ["Liste clients", "/clients", Users, P.manageClients],
    ["Situation", "/clients?debt=1", Wallet, P.manageClients],
    ["Règlement", "/reglements", HandCoins, true],
    ["Échéance", "/echeances", CalendarClock, true],
    ["Dettes", "/clients?debt=1", Banknote, P.manageClients],
    ["Commande client", "/ventes/documents/new?kind=commande", ClipboardList, true],
    ["Liste commandes", "/ventes/documents?kind=commande", ListChecks, true],
  ];
  const venteActions: [string, string, LucideIcon, boolean][] = [
    ["Point de vente", "/caisse", MonitorSmartphone, P.accessCaisse],
    ["Liste des ventes", "/ventes/liste", List, true],
    ["Devis", "/ventes/documents/new?kind=devis", FilePlus2, true],
    ["Liste devis", "/ventes/documents?kind=devis", ScrollText, true],
    ["Facture", "/factures/new", FileText, true],
    ["Liste factures", "/factures", Receipt, true],
    ["Retours", "/ventes/liste?q=R-", RotateCcw, true],
    ["Ventes annulées", "/ventes/liste?status=cancelled", ShoppingCart, true],
  ];

  return (
    <main className="flex min-h-[calc(100dvh-4rem)] flex-col gap-4 bg-slate-100 p-4 lg:p-6">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Ventes du jour" value={String(d.salesToday)} color="bg-emerald-700" icon={ShoppingCart} href="/ventes/liste" />
        <Tile label="Total du jour" value={m(d.totalToday)} color="bg-blue-600" icon={Banknote} href="/ventes/liste" />
        <Tile label="Clients" value={String(d.clients)} color="bg-rose-700" icon={Users} href="/clients" />
        <Tile label="Factures" value={String(d.invoices)} color="bg-red-500" icon={Receipt} href="/factures" />
        <Tile label="Devis" value={String(d.devis)} color="bg-violet-600" icon={ScrollText} href="/ventes/documents?kind=devis" />
        <Tile label="Commandes" value={String(d.commandes)} color="bg-red-600" icon={ClipboardList} href="/ventes/documents?kind=commande" />
      </div>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3 rounded-sm border border-slate-200 bg-white p-4 text-sm shadow-sm">
          <h1 className="text-2xl font-semibold">Vente</h1>
          <p className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-500">Clients</span><b className="tabular-nums">{d.clients}</b></p>
          <p className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-500">Clients débiteurs</span><b className="tabular-nums">{d.debtors}</b></p>
          <p className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-500">Total dettes</span><b className="tabular-nums" dir="ltr">{m(d.debt)}</b></p>
          <div className="border-b border-slate-100 pb-2">
            <span className="text-slate-500">Dernière vente</span>
            {d.last ? (
              <p className="mt-1 font-semibold">{d.last.number} · {m(d.last.total)}<span className="block text-xs font-normal text-slate-500">{d.last.client || "Comptoir"} · {dateFmt(d.last.date, lang)}</span></p>
            ) : <p className="mt-1 text-slate-400">—</p>}
          </div>
        </aside>

        <section className="flex flex-col gap-2">
          <h2 className="bg-blue-600 py-2.5 text-center text-lg font-semibold text-white">Client</h2>
          <div className="grid grid-cols-2 gap-2">
            {clientActions.filter((a) => a[3]).map(([l, h, i]) => <Action key={l} label={l} href={h} icon={i} />)}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="bg-red-600 py-2.5 text-center text-lg font-semibold text-white">Vente</h2>
          <div className="grid grid-cols-2 gap-2">
            {venteActions.filter((a) => a[3]).map(([l, h, i]) => <Action key={l} label={l} href={h} icon={i} />)}
          </div>
        </section>
      </div>
    </main>
  );
}
