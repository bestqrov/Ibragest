import { LangSwitch } from "./LangSwitch";
import { BrandLogo } from "./BrandLogo";
import type { Dict, Lang } from "@/i18n/dictionaries";

/** Connexion. Sur téléphone : écran d'application (en-tête bleu + feuille blanche arrondie). Sur PC : deux panneaux. */
export function AuthShell({ lang, t, children }: { lang: Lang; t: Dict; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-br from-[#0f2a5c] to-[#2447a8] lg:flex-row lg:bg-none lg:rtl:flex-row-reverse">
      <aside className="relative flex flex-col items-center justify-center gap-4 px-8 pb-12 pt-14 text-center text-slate-200 lg:w-[44%] lg:gap-8 lg:bg-ink lg:p-14">
        <BrandLogo />
        <p className="text-sm text-blue-100 lg:text-lg lg:text-slate-300">{t.app.tagline}</p>
        <p dir="ltr" className="hidden text-xs text-slate-500 lg:absolute lg:bottom-6 lg:block">© COPYRIGHT 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
      </aside>
      <main className="relative -mt-6 flex flex-1 flex-col rounded-t-[2rem] bg-white px-6 pb-8 pt-8 shadow-[0_-8px_30px_rgba(0,0,0,0.15)] lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:px-5 lg:py-12 lg:shadow-none">
        <div className="absolute end-5 top-5"><LangSwitch lang={lang} label={t.lang.label} /></div>
        <div className="w-full max-w-sm self-center">{children}</div>
        <p dir="ltr" className="mt-auto pt-8 text-center text-[0.65rem] text-slate-400 lg:hidden">© 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
      </main>
    </div>
  );
}
