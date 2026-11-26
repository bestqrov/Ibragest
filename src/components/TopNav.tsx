"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions";
import type { Dict, Lang, ModuleKey } from "@/i18n/dictionaries";
import { MODULE_ICONS } from "./icons";
import { LangSwitch } from "./LangSwitch";

/** Couleur de l'icône de chaque module dans la barre d'outils. */
export const MODULE_COLORS: Record<ModuleKey | "home", string> = {
  home: "text-sky-600", caisse: "text-blue-600", ventes: "text-emerald-600", achats: "text-indigo-600", depenses: "text-rose-600",
  articles: "text-violet-600", stock: "text-amber-600", "entree-stock": "text-teal-600", "sortie-stock": "text-red-500",
  clients: "text-rose-500", fournisseurs: "text-orange-500", statistiques: "text-green-600", utilisateurs: "text-slate-600",
  parametres: "text-orange-600", "a-propos": "text-yellow-500",
};

export function TopNav({ t, lang, user, role, modules }: { t: Dict; lang: Lang; user: string; role: string; modules: ModuleKey[] }) {
  const path = usePathname();
  const items: (ModuleKey | "home")[] = ["home", ...modules];
  if (path === "/caisse") return null; // la caisse s'affiche en plein écran, comme l'ancien logiciel

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur print:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#0b1324] to-[#1e2a4a] px-4 py-1.5 text-white">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-indigo-500 text-xs font-bold">IG</span>
          <span className="text-sm font-bold">{t.app.name}</span>
          <span className="hidden text-xs text-slate-300 sm:inline">· {t.app.tagline}</span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-slate-300 sm:inline">{user}{(role === "admin" ? t.users.admin : t.users.user) !== user && ` · ${role === "admin" ? t.users.admin : t.users.user}`}</span>
          <LangSwitch lang={lang} label={t.lang.label} dark />
        </div>
      </div>
      <nav aria-label={t.nav.menu} className="flex items-stretch gap-0.5 overflow-x-auto px-2 py-1.5 xl:flex-wrap xl:justify-center xl:overflow-visible">
        {items.map((k) => {
          const href = k === "home" ? "/" : `/${k}`;
          const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
          const Icon = MODULE_ICONS[k];
          return (
            <Link
              key={k} href={href} aria-current={active ? "page" : undefined}
              className={`flex min-w-[76px] shrink-0 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-center text-[11.5px] font-medium transition ${
                active ? "bg-brand-50 text-brand-700 ring-1 ring-brand-100" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className={`size-7 ${MODULE_COLORS[k]}`} strokeWidth={1.7} aria-hidden />
              <span className="whitespace-nowrap">{k === "home" ? t.dash.board : t.modules[k]}</span>
            </Link>
          );
        })}
        <form action={logout} className="flex shrink-0">
          <button className="flex min-w-[76px] flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-slate-600 hover:bg-rose-50">
            <LogOut className="size-7 text-red-600 rtl:-scale-x-100" strokeWidth={1.7} aria-hidden />
            <span className="whitespace-nowrap">{t.nav.logout}</span>
          </button>
        </form>
      </nav>
    </header>
  );
}
