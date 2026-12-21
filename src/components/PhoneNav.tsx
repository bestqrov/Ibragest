"use client";

import { Barcode, Coins, Home, LogOut, Wallet, Warehouse } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions";
import type { Dict } from "@/i18n/dictionaries";

const TITLES: [string, string][] = [
  ["/entree-stock", "Entrée de stock"], ["/stock", "Stock"], ["/articles", "Produits"], ["/recette", "Recette du jour"],
  ["/clients", "Clients"], ["/fournisseurs", "Fournisseurs"], ["/depenses", "Dépenses"], ["/mot-de-passe", "Mot de passe"],
];

/** Barre d'application + navigation du bas, façon application mobile (Material). Téléphone uniquement. */
export function PhoneNav({ t, user, logo }: { t: Dict; user: string; logo?: string }) {
  const path = usePathname();
  const title = TITLES.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? t.app.name;
  const tabs = [
    { href: "/", label: "Accueil", icon: Home },
    { href: "/stock", label: "Stock", icon: Warehouse },
    { href: "/articles", label: "Produits", icon: Barcode },
    { href: "/recette", label: "Recette", icon: Coins },
    { href: "/depenses", label: "Dépenses", icon: Wallet },
  ];
  return (
    <>
      <header className="theme-fixed sticky top-0 z-40 flex h-14 items-center gap-3 bg-gradient-to-r from-[#0f2a5c] to-[#2447a8] px-4 text-white shadow-md print:hidden">
        {logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={logo} alt="" className="size-8 rounded-lg bg-white object-contain p-0.5" />
          : <span className="grid size-8 place-items-center rounded-lg bg-white/15 text-xs font-bold">IG</span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[1.05rem] font-semibold leading-tight">{title}</p>
          <p className="truncate text-[0.7rem] text-blue-100/80">{user}</p>
        </div>
        <form action={logout}>
          <button aria-label={t.nav.logout} className="grid size-10 place-items-center rounded-full hover:bg-white/10 active:bg-white/20">
            <LogOut className="size-5 rtl:-scale-x-100" aria-hidden />
          </button>
        </form>
      </header>
      <nav aria-label={t.nav.menu} className="theme-fixed fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(0,0,0,0.06)] print:hidden">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex flex-col items-center gap-0.5 py-2 text-[0.7rem] font-medium">
              <span className={`grid h-8 w-14 place-items-center rounded-full transition ${active ? "bg-blue-100 text-blue-700" : "text-slate-500"}`}>
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} aria-hidden />
              </span>
              <span className={active ? "text-blue-700" : "text-slate-500"}>{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
