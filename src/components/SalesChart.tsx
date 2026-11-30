"use client";

import { useState } from "react";

type Day = { day: string; total: number; count: number };

/** Histogramme d'une seule série (ventes/jour) avec infobulle au survol et au clavier. */
export function SalesChart({ days, lang, salesLabel }: { days: Day[]; lang: "fr" | "ar"; salesLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.total));
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-MA" : "fr-MA", { maximumFractionDigits: 0, numberingSystem: "latn" });
  const money = (c: number) => `${nf.format(c / 100)} ${lang === "ar" ? "د.م" : "DH"}`;
  const dayLabel = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(lang === "ar" ? "ar-MA" : "fr-MA", { weekday: "short", day: "numeric", month: "short", numberingSystem: "latn" });
  const ticks = [1, 0.5, 0];

  return (
    <div className="relative" dir="ltr">
      <div className="relative flex h-60 gap-2">
        <div className="flex w-14 shrink-0 flex-col justify-between pb-6 text-end text-[0.6875rem] text-slate-500">
          {ticks.map((r) => <span key={r}>{nf.format((max * r) / 100)}</span>)}
        </div>
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {ticks.map((r) => <div key={r} className="border-t border-dashed border-slate-200" />)}
          </div>
          <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-[2px]">
            {days.map((d, i) => {
              const last = i === days.length - 1;
              return (
                <button
                  key={d.day} type="button"
                  className="group relative flex h-full flex-1 items-end justify-center outline-none"
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  aria-label={`${dayLabel(d.day)} : ${money(d.total)}, ${d.count} ${salesLabel}`}
                >
                  <span
                    className={`w-full max-w-9 rounded-t-[4px] transition-colors ${last ? "bg-brand-600" : hover === i ? "bg-blue-500" : "bg-blue-300"}`}
                    style={{ height: d.total ? `${Math.max(2, (d.total / max) * 100)}%` : "2px", opacity: d.total ? 1 : 0.4 }}
                  />
                </button>
              );
            })}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex h-6 items-end gap-[2px] text-[0.6875rem] text-slate-500">
            {days.map((d, i) => (
              <span key={d.day} className={`flex-1 text-center ${i % 2 && i !== days.length - 1 ? "invisible sm:visible" : ""}`}>{Number(d.day.slice(8))}</span>
            ))}
          </div>
          {hover !== null && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
              style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
            >
              <div className="font-semibold">{money(days[hover].total)}</div>
              <div className="text-slate-300">{dayLabel(days[hover].day)} · {days[hover].count} {salesLabel}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
