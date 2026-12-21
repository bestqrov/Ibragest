import { LangSwitch } from "./LangSwitch";
import { BrandLogo } from "./BrandLogo";
import type { Dict, Lang } from "@/i18n/dictionaries";

/**
 * Connexion. Téléphone : panneau bleu nuit (titre + champs soulignés) avec bouton rond dans une encoche,
 * partie blanche avec le logo et des disques jaunes. PC : deux panneaux, inchangé.
 */
export function AuthShell({ lang, t, children }: { lang: Lang; t: Dict; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-white lg:flex-row lg:rtl:flex-row-reverse">
      {/* Décor téléphone : disques jaunes */}
      <span className="pointer-events-none absolute -bottom-24 -start-20 size-72 rounded-full bg-amber-400 lg:hidden" aria-hidden />
      <span className="pointer-events-none absolute -end-16 bottom-40 size-36 rounded-full bg-amber-400/90 lg:hidden" aria-hidden />

      <aside className="hidden flex-col items-center justify-center gap-8 bg-ink p-14 text-center text-slate-200 lg:relative lg:flex lg:w-[44%]">
        <BrandLogo />
        <p className="text-lg text-slate-300">{t.app.tagline}</p>
        <p dir="ltr" className="absolute bottom-6 text-xs text-slate-500">© COPYRIGHT 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
      </aside>

      <main className="relative z-10 flex flex-col lg:flex-1 lg:items-center lg:justify-center lg:bg-white lg:px-5 lg:py-12">
        <div className="absolute end-4 top-4 z-20 rounded-lg lg:end-5 lg:top-5"><LangSwitch lang={lang} label={t.lang.label} /></div>
        <div className="auth-panel relative rounded-ee-[3.5rem] bg-[#0b2257] px-7 pb-16 pt-20 text-white lg:w-full lg:max-w-sm lg:rounded-none lg:bg-transparent lg:p-0 lg:text-ink">
          {children}
        </div>
      </main>

      <div className="relative z-10 flex flex-1 flex-col items-center gap-3 px-8 pb-10 pt-20 lg:hidden">
        <BrandLogo />
        <p className="text-center text-sm font-medium italic text-[#0b2257]">{t.app.tagline}</p>
        <p dir="ltr" className="mt-2 text-[0.65rem] font-medium text-[#0b2257]/70">© 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
      </div>
    </div>
  );
}
