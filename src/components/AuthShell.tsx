import { LangSwitch } from "./LangSwitch";
import { BrandLogo } from "./BrandLogo";
import type { Dict, Lang } from "@/i18n/dictionaries";

/**
 * Connexion. Téléphone : écran blanc, grande forme bleue arrondie en haut (titre), champs encadrés, bouton pilule.
 * PC : deux panneaux, inchangé.
 */
export function AuthShell({ lang, t, children }: { lang: Lang; t: Dict; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-white lg:flex-row lg:rtl:flex-row-reverse">
      {/* Téléphone : forme bleue du haut */}
      <svg viewBox="0 0 400 300" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-64 w-full drop-shadow-[0_12px_20px_rgba(59,74,240,0.35)] lg:hidden" aria-hidden>
        <defs>
          <linearGradient id="auth-blob" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4f7bff" /><stop offset="1" stopColor="#3a2ee8" />
          </linearGradient>
        </defs>
        <path d="M0 0H400V70C400 110 372 128 340 122C300 114 290 150 300 185C312 228 280 262 230 255C175 247 150 290 95 292C50 294 18 272 0 250Z" fill="url(#auth-blob)" />
      </svg>

      <aside className="hidden flex-col items-center justify-center gap-8 bg-ink p-14 text-center text-slate-200 lg:relative lg:flex lg:w-[44%]">
        <BrandLogo />
        <p className="text-lg text-slate-300">{t.app.tagline}</p>
        <p dir="ltr" className="absolute bottom-6 text-xs text-slate-500">© COPYRIGHT 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
      </aside>

      <main className="relative z-10 flex flex-1 flex-col px-8 pb-8 pt-16 lg:items-center lg:justify-center lg:px-5 lg:py-12">
        <div className="absolute end-4 top-4 z-20 lg:end-5 lg:top-5"><LangSwitch lang={lang} label={t.lang.label} /></div>
        <div className="w-full lg:max-w-sm">{children}</div>
        <div className="mt-auto flex flex-col items-center gap-2 pt-10 lg:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="BiblioPro" className="h-12 w-auto opacity-90" />
          <p dir="ltr" className="text-[0.65rem] text-slate-400">© 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
        </div>
      </main>
    </div>
  );
}
