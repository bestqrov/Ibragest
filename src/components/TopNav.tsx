"use client";

import { KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions";
import { fmt, type Dict, type Lang, type ModuleKey } from "@/i18n/dictionaries";
import { MODULE_ICONS } from "./icons";
import { LangSwitch } from "./LangSwitch";
import { TopExtras } from "./TopExtras";
import { SyncStatus } from "./SyncStatus";

/** Dégradé de la tuile d'icône de chaque module (style barre d'outils de l'ancien Gesfots). */
export const MODULE_COLORS: Record<ModuleKey | "home", string> = {
  home: "from-sky-400 to-sky-700", caisse: "from-blue-400 to-blue-700", ventes: "from-emerald-400 to-emerald-700",
  achats: "from-indigo-400 to-indigo-700", depenses: "from-rose-400 to-rose-700", journal: "from-lime-500 to-green-800", articles: "from-violet-400 to-violet-700",
  stock: "from-amber-400 to-amber-700", "entree-stock": "from-teal-400 to-teal-700", "sortie-stock": "from-red-400 to-red-700",
  clients: "from-pink-400 to-pink-700", fournisseurs: "from-orange-400 to-orange-700", statistiques: "from-green-400 to-green-700",
  utilisateurs: "from-slate-400 to-slate-700", parametres: "from-orange-500 to-red-600", "a-propos": "from-yellow-300 to-yellow-600",
};

function Tile({ grad, children }: { grad: string; children: React.ReactNode }) {
  return (
    <span className={`relative grid size-9 place-items-center rounded-lg bg-gradient-to-b ${grad} text-white shadow-[0_2px_3px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.45)] ring-1 ring-black/10`}>
      <span className="pointer-events-none absolute inset-x-0.5 top-0.5 h-1/2 rounded-t-md bg-white/25" />
      {children}
    </span>
  );
}

const ITEM = "flex min-w-0 flex-1 basis-0 flex-col items-center justify-start gap-1 border-e border-slate-300/70 px-1 py-1.5 text-center text-[0.6875rem] leading-tight font-medium transition";

export function TopNav({ t, lang, user, role, modules, today, logo, city, theme }: { t: Dict; lang: Lang; user: string; role: string; modules: ModuleKey[]; today: string; logo?: string; city: string; theme: "light" | "dark" }) {
  const path = usePathname();
  const items: (ModuleKey | "home")[] = ["home", ...modules];
  if (path === "/caisse") return null; // la caisse s'affiche en plein écran, comme l'ancien logiciel

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur print:hidden">
      <div className="theme-fixed flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#0b1324] to-[#1e2a4a] px-4 py-1.5 text-white">
        <Link href="/" className="flex items-center gap-2">
          {logo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={logo} alt="" className="h-7 max-w-24 rounded bg-white object-contain p-0.5" />
            : <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-indigo-500 text-xs font-bold">IG</span>}
          <span className="text-sm font-bold">{t.app.name}</span>
          <span className="hidden text-xs text-slate-300 sm:inline">· {t.app.tagline}</span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm font-medium capitalize text-slate-200 md:inline">{today}</span>
          <SyncStatus lang={lang} />
          <TopExtras lang={lang} city={city} theme={theme} labels={t.theme} />
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-slate-300 sm:inline">{fmt(t.home.welcome, { name: user })}{(role === "admin" ? t.users.admin : t.users.user) !== user && ` · ${role === "admin" ? t.users.admin : t.users.user}`}</span>
          <Link href="/mot-de-passe" title="Changer mon mot de passe" aria-label="Changer mon mot de passe" className="grid size-8 place-items-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"><KeyRound className="size-4" aria-hidden /></Link>
          <LangSwitch lang={lang} label={t.lang.label} dark />
        </div>
      </div>
      <nav aria-label={t.nav.menu} className="flex items-stretch overflow-x-auto border-t border-white bg-gradient-to-b from-white via-slate-100 to-slate-200">
        {items.map((k) => {
          const href = k === "home" ? "/" : `/${k}`;
          const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
          const Icon = MODULE_ICONS[k];
          return (
            <Link
              key={k} href={href} aria-current={active ? "page" : undefined}
              className={`${ITEM} min-w-[68px] ${active ? "bg-gradient-to-b from-sky-100 to-sky-200 text-brand-700 shadow-[inset_0_0_0_1px_#7dd3fc]" : "text-slate-700 hover:bg-white/80"}`}
            >
              <Tile grad={MODULE_COLORS[k]}><Icon className="size-5 drop-shadow" strokeWidth={2} aria-hidden /></Tile>
              <span className="line-clamp-2">{k === "home" ? t.dash.board : t.modules[k]}</span>
            </Link>
          );
        })}
        <form action={logout} className="flex min-w-[68px] flex-1 basis-0">
          <button className={`${ITEM} w-full border-e-0 text-slate-700 hover:bg-rose-50`}>
            <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-red-400 to-red-700 text-white shadow-[0_2px_3px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.5)]">
              <LogOut className="size-4 rtl:-scale-x-100" strokeWidth={2.2} aria-hidden />
            </span>
            <span className="line-clamp-2">{t.nav.logout}</span>
          </button>
        </form>
      </nav>
    </header>
  );
}
