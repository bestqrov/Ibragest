"use client";

import { MoreHorizontal, Search } from "lucide-react";
import { useState } from "react";
import { EXPENSE_GROUPS } from "@/lib/expenseTypes";
import { COLORS, ICONS } from "@/lib/expenseIcons";

/** Choix du type de charge : onglets par groupe, recherche globale, saisie libre. Contrôlé par le parent. */
export function ExpenseTypePicker({ lang, value, onChange, extra, labels }: {
  lang: "fr" | "ar"; value: string; onChange: (v: string) => void; extra: string[];
  labels: { search: string; other: string; custom: string };
}) {
  const known = new Set(EXPENSE_GROUPS.flatMap((g) => g.items.map((i) => i.fr)));
  const mine = extra.filter((c) => !known.has(c));
  const startGroup = Math.max(0, EXPENSE_GROUPS.findIndex((g) => g.items.some((i) => i.fr === value)));
  const [group, setGroup] = useState(startGroup);
  const [q, setQ] = useState("");
  const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const match = (fr: string, ar: string) => n(fr).includes(n(q)) || ar.includes(q);
  const custom = value !== "" && !known.has(value) && !mine.includes(value);
  const MINE = EXPENSE_GROUPS.length;

  const items = q
    ? EXPENSE_GROUPS.flatMap((g) => g.items.filter((i) => match(i.fr, i.ar)).map((i) => ({ ...i, color: g.color })))
    : group < MINE ? EXPENSE_GROUPS[group].items.map((i) => ({ ...i, color: EXPENSE_GROUPS[group].color })) : [];
  const mineShown = q ? mine.filter((c) => n(c).includes(n(q))) : group === MINE ? mine : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="input ps-9" />
      </div>
      {!q && (
        <div role="tablist" className="flex flex-wrap gap-1.5">
          {EXPENSE_GROUPS.map((g, k) => (
            <button key={g.fr} type="button" role="tab" aria-selected={group === k} onClick={() => setGroup(k)}
              className={`h-8 rounded-full px-3.5 text-xs font-semibold transition ${group === k ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
              {lang === "ar" ? g.ar : g.fr}
            </button>
          ))}
          {mine.length > 0 && (
            <button type="button" role="tab" aria-selected={group === MINE} onClick={() => setGroup(MINE)}
              className={`h-8 rounded-full px-3.5 text-xs font-semibold transition ${group === MINE ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{labels.other}</button>
          )}
        </div>
      )}
      <div className="grid min-h-[9.5rem] content-start grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-4">
        {items.map((i) => {
          const Icon = ICONS[i.icon] ?? MoreHorizontal;
          const on = value === i.fr;
          return (
            <button key={i.fr} type="button" aria-pressed={on} onClick={() => onChange(i.fr)}
              className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-start text-sm font-medium transition ${on ? "border-brand-600 bg-brand-50 text-brand-700 ring-2 ring-brand-100" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"}`}>
              <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${COLORS[i.color]}`}><Icon className="size-[18px]" aria-hidden /></span>
              <span className="min-w-0 leading-tight">{lang === "ar" ? i.ar : i.fr}</span>
            </button>
          );
        })}
        {mineShown.map((c) => (
          <button key={c} type="button" aria-pressed={value === c} onClick={() => onChange(c)}
            className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-start text-sm font-medium ${value === c ? "border-brand-600 bg-brand-50 text-brand-700 ring-2 ring-brand-100" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${COLORS.slate}`}><MoreHorizontal className="size-[18px]" aria-hidden /></span>{c}
          </button>
        ))}
      </div>
      <input value={custom ? value : ""} onChange={(e) => onChange(e.target.value)} placeholder={labels.custom} aria-label={labels.custom} maxLength={60} className="input" />
    </div>
  );
}
