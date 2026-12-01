import { LangSwitch } from "./LangSwitch";
import { BrandLogo } from "./BrandLogo";
import type { Dict, Lang } from "@/i18n/dictionaries";

export function AuthShell({ lang, t, children }: { lang: Lang; t: Dict; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row lg:rtl:flex-row-reverse">
      <aside className="relative flex flex-col items-center justify-center gap-8 bg-ink p-8 text-center text-slate-200 lg:w-[44%] lg:p-14">
        <BrandLogo size={88} />
        <p className="hidden text-lg text-slate-300 lg:block">{t.app.tagline}</p>
        <span className="hidden text-sm text-slate-500 lg:block">{t.app.name}</span>
        <p dir="ltr" className="text-xs text-slate-500 lg:absolute lg:bottom-6">© COPYRIGHT 2026 IBRAGEST — AIT MELLOUL, AGADIR</p>
      </aside>
      <main className="relative flex flex-1 items-center justify-center bg-white px-5 py-12">
        <div className="absolute end-5 top-5"><LangSwitch lang={lang} label={t.lang.label} /></div>
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
