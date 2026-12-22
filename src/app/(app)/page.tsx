import { Boxes, Coins, Barcode, CreditCard, Download, Landmark, LineChart, MonitorSmartphone, Settings, ShoppingCart, Store, Truck, Upload, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { can, requireSession } from "@/lib/auth";
import { dashboardData } from "@/lib/dashboard";
import { getDict } from "@/i18n/server";
import { InstallBanner } from "@/components/InstallBanner";
import { activeInstall, isLocalServer } from "@/lib/installs";
import { headers } from "next/headers";
import { isPhone } from "@/lib/phone";
import { todaySummary } from "@/lib/stats";
import { formatMoney } from "@/lib/money";

export default async function Dashboard() {
  const user = await requireSession();
  if (isPhone((await headers()).get("user-agent"))) return <PhoneHome />;
  const [{ t }, d] = await Promise.all([getDict(), dashboardData()]);
  const D = t.dash;

  const P = user.permissions;
  const admin = user.role === "admin";
  // Site en ligne seulement : proposer l'installation sur PC, ou montrer le PC déjà installé
  const offerInstall = admin && !isLocalServer();
  const installed = offerInstall ? await activeInstall().catch(() => null) : null;
  type Item = { href: string; label: string; icon: LucideIcon; bg: string; show: boolean };
  const tiles: (Item & { value: number })[] = [
    { href: "/clients", label: t.modules.clients, icon: Users, bg: "bg-gradient-to-br from-rose-500 to-red-600", value: d.counts.clients, show: P.manageClients },
    { href: "/fournisseurs", label: t.modules.fournisseurs, icon: Truck, bg: "bg-gradient-to-br from-orange-400 to-orange-600", value: d.counts.suppliers, show: P.managePurchases },
    { href: "/ventes", label: t.modules.ventes, icon: ShoppingCart, bg: "bg-gradient-to-br from-emerald-500 to-green-700", value: d.counts.sales, show: P.viewSales },
    { href: "/achats", label: t.modules.achats, icon: CreditCard, bg: "bg-gradient-to-br from-blue-500 to-blue-700", value: d.counts.purchases, show: P.managePurchases },
    { href: "/articles", label: t.modules.articles, icon: Barcode, bg: "bg-gradient-to-br from-violet-500 to-purple-700", value: d.counts.products, show: P.viewProducts },
  ];
  const bubbles: Item[] = [
    { href: "/ventes", label: D.sale, icon: ShoppingCart, bg: "bg-gradient-to-br from-violet-400 to-violet-600", show: P.viewSales },
    { href: "/achats/new", label: t.modules.achats, icon: Store, bg: "bg-gradient-to-br from-amber-400 to-orange-500", show: P.managePurchases },
    { href: "/depenses", label: D.expense, icon: Landmark, bg: "bg-gradient-to-br from-fuchsia-700 to-purple-900", show: P.manageExpenses },
    { href: "/parametres", label: t.modules.parametres, icon: Settings, bg: "bg-gradient-to-br from-orange-500 to-red-500", show: admin },
    { href: "/sortie-stock", label: t.modules["sortie-stock"], icon: Upload, bg: "bg-gradient-to-br from-rose-400 to-red-600", show: P.manageStock },
    { href: "/entree-stock", label: t.modules["entree-stock"], icon: Download, bg: "bg-gradient-to-br from-teal-400 to-teal-600", show: P.manageStock },
    { href: "/caisse", label: D.cash, icon: MonitorSmartphone, bg: "bg-gradient-to-br from-yellow-400 to-amber-500", show: P.accessCaisse },
    { href: "/statistiques", label: t.modules.statistiques, icon: LineChart, bg: "bg-gradient-to-br from-yellow-400 to-orange-400", show: P.viewStatistics },
  ];

  return (
    <>
      <main className="flex flex-1 flex-col p-5 lg:p-7">
        {offerInstall && <InstallBanner active={installed} />}
        {/* Accueil façon menu principal : compteurs + grands boutons */}
        <section className="relative flex flex-1 flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 px-5 py-6 sm:px-8">
          {/* Décor : halos flous derrière le contenu */}
          <div className="pointer-events-none absolute -start-24 -top-24 size-72 rounded-full bg-blue-400/25 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-28 -end-20 size-80 rounded-full bg-indigo-400/25 blur-3xl" aria-hidden />

          {/* Logo de la société */}
          <div className="relative mx-auto mb-7 flex flex-col items-center">
            <div className="logo-halo absolute inset-x-6 inset-y-2 rounded-[2rem] bg-gradient-to-r from-sky-400 via-blue-600 to-indigo-600 blur-2xl" aria-hidden />
            <div className="logo-hero logo-shine relative overflow-hidden rounded-3xl p-[2px] shadow-[0_20px_45px_-15px_rgba(22,69,107,0.55)]"
              style={{ background: "linear-gradient(135deg,#7cc4ff,#16456b 45%,#6366f1)" }}>
              <div className="rounded-[calc(1.5rem-2px)] px-7 py-3" style={{ background: "#ffffff" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/biblio-logo.jpg" alt="Biblio Pro" className="h-24 w-auto object-contain mix-blend-multiply sm:h-28" />
              </div>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-5xl flex-wrap items-stretch justify-center gap-4">
            {tiles.filter((x) => x.show).map((x) => (
              <Link key={x.href} href={x.href} className={`group w-[calc(50%-0.5rem)] overflow-hidden rounded-xl text-white shadow-md sm:w-48 transition hover:-translate-y-0.5 hover:shadow-lg ${x.bg}`}>
                <div className="bg-black/15 py-1.5 text-center text-sm font-semibold">{x.label}</div>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <x.icon className="size-9 opacity-90" strokeWidth={1.6} aria-hidden />
                  <span className="text-3xl font-bold tabular-nums">{x.value}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="relative mx-auto mt-8 flex w-full max-w-4xl flex-wrap justify-center gap-x-8 gap-y-5">
            {bubbles.filter((b) => b.show).map((b) => (
              <Link key={b.href} href={b.href} className="group flex w-24 flex-col items-center gap-2 text-center sm:w-28">
                <span className={`grid size-20 place-items-center rounded-full text-white shadow-lg ring-4 ring-white/70 transition group-hover:scale-105 sm:size-24 ${b.bg}`}>
                  <b.icon className="size-10" strokeWidth={1.7} aria-hidden />
                </span>
                <span className="text-sm font-semibold text-slate-700">{b.label}</span>
              </Link>
            ))}
          </div>
        </section>

      </main>
    </>
  );
}


/** Accueil sur téléphone, façon application mobile : en-tête avec la recette du jour, puis cartes. */
async function PhoneHome() {
  const user = await requireSession();
  const [{ t, lang }, today] = await Promise.all([getDict(), todaySummary()]);
  const P = user.permissions, admin = user.role === "admin";
  const items = [
    { href: "/entree-stock", label: t.modules["entree-stock"], sub: "Ajouter du stock", icon: Download, c: "bg-teal-100 text-teal-700", show: P.manageStock },
    { href: "/stock", label: t.modules.stock, sub: "Vérifier les quantités", icon: Boxes, c: "bg-amber-100 text-amber-700", show: P.viewStock },
    { href: "/articles", label: t.modules.articles, sub: "Modifier un article", icon: Barcode, c: "bg-violet-100 text-violet-700", show: P.viewProducts },
    { href: "/recette", label: "Recette", sub: "Par date", icon: Coins, c: "bg-emerald-100 text-emerald-700", show: P.viewSales },
    { href: "/clients", label: t.modules.clients, sub: "Liste et soldes", icon: Users, c: "bg-rose-100 text-rose-700", show: P.manageClients },
    { href: "/fournisseurs", label: t.modules.fournisseurs, sub: "Liste et soldes", icon: Truck, c: "bg-orange-100 text-orange-700", show: P.managePurchases },
    { href: "/depenses", label: t.modules.depenses, sub: "Saisir une dépense", icon: Landmark, c: "bg-fuchsia-100 text-fuchsia-700", show: P.manageExpenses },
  ].filter((x) => x.show || admin);
  const name = user.fullName || user.username;
  return (
    <main className="flex flex-1 flex-col bg-slate-100">
      <section className="theme-fixed rounded-b-[2rem] bg-gradient-to-br from-[#0f2a5c] to-[#2447a8] px-5 pb-8 pt-5 text-white">
        <p className="text-sm text-blue-100">Bonjour,</p>
        <p className="text-xl font-bold">{name}</p>
        {(P.viewSales || admin) && (
          <Link href="/recette" className="mt-4 flex items-center justify-between rounded-2xl bg-white/12 p-4 ring-1 ring-white/20 backdrop-blur active:bg-white/20">
            <span>
              <span className="block text-xs text-blue-100">Recette d&apos;aujourd&apos;hui</span>
              <span className="block text-2xl font-bold tabular-nums" dir="ltr">{formatMoney(today.total, lang)}</span>
            </span>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">{today.count} vente(s)</span>
          </Link>
        )}
        {/* Bénéfice : réservé à ceux qui voient les prix d'achat */}
        {can(user, "viewPurchasePrices") && (
          <Link href="/statistiques" className="mt-3 flex items-center justify-between rounded-2xl bg-emerald-500/25 p-4 ring-1 ring-emerald-300/40 backdrop-blur active:bg-emerald-500/35">
            <span>
              <span className="block text-xs text-emerald-100">Bénéfice d&apos;aujourd&apos;hui</span>
              <span className={`block text-2xl font-bold tabular-nums ${today.profit < 0 ? "text-red-200" : ""}`} dir="ltr">{formatMoney(today.profit, lang)}</span>
            </span>
            <LineChart className="size-7 text-emerald-100" aria-hidden />
          </Link>
        )}
      </section>
      <div className="-mt-4 grid grid-cols-2 gap-3 px-4 pb-4">
        {items.map((x) => (
          <Link key={x.href} href={x.href} className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition active:scale-[0.98] active:bg-slate-50">
            <span className={`grid size-12 place-items-center rounded-2xl ${x.c}`}><x.icon className="size-6" strokeWidth={2} aria-hidden /></span>
            <span>
              <span className="block font-semibold text-slate-900">{x.label}</span>
              <span className="block text-xs text-slate-500">{x.sub}</span>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
