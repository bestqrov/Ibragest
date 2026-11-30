"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "@/i18n/dictionaries";
import { CITIES, nextPrayer, type PrayerKey } from "@/lib/prayer";

const NAMES: Record<Lang, Record<PrayerKey, string>> = {
  fr: { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Icha" },
  ar: { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" },
};

/** Prochaine prière (calculée localement) + bouton mode sombre / clair, dans le bandeau du haut. */
export function TopExtras({ lang, city, theme, labels }: { lang: Lang; city: string; theme: "light" | "dark"; labels: { dark: string; light: string; next: string } }) {
  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState(theme);
  useEffect(() => {
    setNow(new Date());
    const h = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(h);
  }, []);

  function toggle() {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    document.getElementById("app-root")?.classList.toggle("dark", next === "dark");
  }

  const c = CITIES[city] ?? CITIES.casablanca;
  const np = now ? nextPrayer(now, c.lat, c.lng) : null;
  const left = np ? Math.max(0, Math.round((np.at.getTime() - now!.getTime()) / 60000)) : 0;
  const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  return (
    <div className="flex items-center gap-2">
      {np && (
        <span className="hidden items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs sm:inline-flex" title={`${labels.next} · ${lang === "ar" ? c.ar : c.fr}`}>
          <span aria-hidden>🕌</span>
          <span className="font-semibold text-amber-300">{NAMES[lang][np.key]}</span>
          <span dir="ltr" className="font-mono tabular-nums">{hhmm(np.at)}</span>
          <span dir="ltr" className="text-slate-400">({left >= 60 ? `${Math.floor(left / 60)}h${String(left % 60).padStart(2, "0")}` : `${left} min`})</span>
        </span>
      )}
      <button type="button" onClick={toggle} aria-label={mode === "dark" ? labels.light : labels.dark} title={mode === "dark" ? labels.light : labels.dark}
        className="grid size-8 place-items-center rounded-lg bg-white/10 text-amber-300 transition hover:bg-white/20">
        {mode === "dark" ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
