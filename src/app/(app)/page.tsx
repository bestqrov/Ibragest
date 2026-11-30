import { Barcode, CreditCard, Download, Landmark, LineChart, MonitorSmartphone, Settings, ShoppingCart, Store, Truck, Upload, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { dashboardData } from "@/lib/dashboard";
import { getDict } from "@/i18n/server";

export default async function Dashboard() {
  const user = await requireSession();
  const [{ t }, d] = await Promise.all([getDict(), dashboardData()]);
  const D = t.dash;

  const P = user.permissions;
  const admin = user.role === "admin";
  type Item = { href: string; label: string; icon: LucideIcon; bg: string; show: boolean };
  const tiles: (Item & { value: number })[] = [
    { href: "/clients", label: t.modules.clients, icon: Users, bg: "bg-gradient-to-br from-rose-500 to-red-600", value: d.counts.clients, show: true },
    { href: "/fournisseurs", label: t.modules.fournisseurs, icon: Truck, bg: "bg-gradient-to-br from-orange-400 to-orange-600", value: d.counts.suppliers, show: P.managePurchases },
    { href: "/ventes", label: t.modules.ventes, icon: ShoppingCart, bg: "bg-gradient-to-br from-emerald-500 to-green-700", value: d.counts.sales, show: true },
    { href: "/achats", label: t.modules.achats, icon: CreditCard, bg: "bg-gradient-to-br from-blue-500 to-blue-700", value: d.counts.purchases, show: P.managePurchases },
    { href: "/articles", label: t.modules.articles, icon: Barcode, bg: "bg-gradient-to-br from-violet-500 to-purple-700", value: d.counts.products, show: true },
  ];
  const bubbles: Item[] = [
    { href: "/caisse", label: D.sale, icon: ShoppingCart, bg: "bg-gradient-to-br from-violet-400 to-violet-600", show: true },
    { href: "/achats/new", label: t.modules.achats, icon: Store, bg: "bg-gradient-to-br from-amber-400 to-orange-500", show: P.managePurchases },
    { href: "/depenses", label: D.expense, icon: Landmark, bg: "bg-gradient-to-br from-fuchsia-700 to-purple-900", show: P.manageExpenses },
    { href: "/parametres", label: t.modules.parametres, icon: Settings, bg: "bg-gradient-to-br from-orange-500 to-red-500", show: admin },
    { href: "/sortie-stock", label: t.modules["sortie-stock"], icon: Upload, bg: "bg-gradient-to-br from-rose-400 to-red-600", show: P.manageStock },
    { href: "/entree-stock", label: t.modules["entree-stock"], icon: Download, bg: "bg-gradient-to-br from-teal-400 to-teal-600", show: P.manageStock },
    { href: "/ventes", label: D.cash, icon: MonitorSmartphone, bg: "bg-gradient-to-br from-yellow-400 to-amber-500", show: true },
    { href: "/statistiques", label: t.modules.statistiques, icon: LineChart, bg: "bg-gradient-to-br from-yellow-400 to-orange-400", show: P.viewStatistics },
  ];

  return (
    <>
      <main className="flex flex-1 flex-col p-5 lg:p-7">
        {/* Accueil façon menu principal : compteurs + grands boutons */}
        <section className="relative flex flex-1 flex-col justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100 px-5 py-6 sm:px-8">
          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {tiles.filter((x) => x.show).map((x) => (
              <Link key={x.href} href={x.href} className={`group overflow-hidden rounded-xl text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg ${x.bg}`}>
                <div className="bg-black/15 py-1.5 text-center text-sm font-semibold">{x.label}</div>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <x.icon className="size-9 opacity-90" strokeWidth={1.6} aria-hidden />
                  <span className="text-3xl font-bold tabular-nums">{x.value}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="mx-auto mt-6 flex max-w-4xl flex-wrap sm:max-w-[41rem] justify-center gap-x-6 gap-y-5">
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

