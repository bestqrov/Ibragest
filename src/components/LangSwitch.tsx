"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLanguage } from "@/app/actions";
import { ARABIC_ENABLED, LANGS, type Lang } from "@/i18n/dictionaries";

const LABEL: Record<Lang, string> = { fr: "FR", ar: "ع" };

export function LangSwitch(props: { lang: Lang; label: string; dark?: boolean }) {
  if (!ARABIC_ENABLED) return null;
  return <LangSwitchInner {...props} />;
}

function LangSwitchInner({ lang, label, dark = false }: { lang: Lang; label: string; dark?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={label} className={`inline-flex rounded-lg p-1 ${dark ? "bg-slate-800" : "bg-slate-100"}`}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={l === lang}
          onClick={() => start(async () => { await setLanguage(l); router.refresh(); })}
          className={`h-8 min-w-10 rounded-md px-2 text-sm font-semibold transition ${
            l === lang ? (dark ? "bg-slate-600 text-white" : "bg-white text-ink shadow-sm") : dark ? "text-slate-300" : "text-slate-600"
          }`}
        >
          {LABEL[l]}
        </button>
      ))}
    </div>
  );
}
