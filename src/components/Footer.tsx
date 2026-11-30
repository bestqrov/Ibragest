"use client";

import { usePathname } from "next/navigation";
import type { Dict } from "@/i18n/dictionaries";

/** Pied de page : logo + droits d'auteur, visible sur toutes les pages (sauf la caisse plein écran et l'impression). */
export function Footer({ t }: { t: Dict }) {
  const path = usePathname();
  if (path === "/caisse") return null;
  return (
    <footer className="sticky bottom-0 z-30 mt-auto border-t border-slate-200 bg-white/95 px-4 py-1.5 backdrop-blur print:hidden">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-md bg-gradient-to-br from-brand-600 to-indigo-500 text-[0.625rem] font-bold text-white shadow">IG</span>
          <span className="font-semibold text-slate-700">{t.app.name}</span>
        </span>
        <span dir="ltr">© {new Date().getFullYear()}</span>
        <span>· {t.about.rights}</span>
        <span>· {t.about.version} 1.0.0</span>
      </div>
    </footer>
  );
}
