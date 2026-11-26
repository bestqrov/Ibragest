import { LangSwitch } from "./LangSwitch";
import type { Dict, Lang } from "@/i18n/dictionaries";

export function AuthShell({ lang, t, children }: { lang: Lang; t: Dict; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="flex flex-col justify-between gap-10 bg-ink p-8 text-slate-200 lg:w-[44%] lg:p-14">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-brand-600 font-bold text-white">IG</span>
          <span className="text-xl font-bold text-white">{t.app.name}</span>
        </div>
        <p className="hidden text-3xl font-bold leading-snug text-white lg:block">{t.app.tagline}</p>
        <span className="hidden text-sm text-slate-400 lg:block">{t.about.body}</span>
      </aside>
      <main className="relative flex flex-1 items-center justify-center bg-white px-5 py-12">
        <div className="absolute end-5 top-5"><LangSwitch lang={lang} label={t.lang.label} /></div>
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
