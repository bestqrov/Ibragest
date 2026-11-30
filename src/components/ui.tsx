import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { fmt, type Dict } from "@/i18n/dictionaries";

export function Pager({ t, page, pages, total, href }: { t: Dict; page: number; pages: number; total: number; href: (p: number) => string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
      <span>{fmt(t.common.results, { n: String(total) })} · {fmt(t.common.pageOf, { p: String(page), n: String(pages) })}</span>
      <div className="flex gap-2">
        {page > 1 ? <Link className="btn h-9" href={href(page - 1)}>{t.common.prev}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{t.common.prev}</span>}
        {page < pages ? <Link className="btn h-9" href={href(page + 1)}>{t.common.next}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{t.common.next}</span>}
      </div>
    </div>
  );
}

/** Construit une URL de liste en conservant les filtres. */
export function qsBuilder(base: Record<string, string | undefined>) {
  return (p: number) => `?${new URLSearchParams(Object.fromEntries(Object.entries({ ...base, page: String(p) }).filter(([, v]) => v)) as Record<string, string>)}`;
}

export function Notice({ kind, children }: { kind: "ok" | "err" | "info"; children: React.ReactNode }) {
  const cls = kind === "ok" ? "bg-green-50 text-green-800" : kind === "err" ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-700";
  return <p role={kind === "err" ? "alert" : "status"} className={`rounded-lg px-4 py-3 text-sm ${cls}`}>{children}</p>;
}

const ACCENTS = {
  blue: "bg-blue-50 text-blue-600", green: "bg-emerald-50 text-emerald-600", amber: "bg-amber-50 text-amber-600",
  red: "bg-rose-50 text-rose-600", violet: "bg-violet-50 text-violet-600", cyan: "bg-cyan-50 text-cyan-700", slate: "bg-slate-100 text-slate-600",
} as const;
export type Accent = keyof typeof ACCENTS;

export function Stat({ label, value, tone, icon: Icon, accent = "slate", sub }: {
  label: string; value: string; tone?: "red" | "green" | "amber"; icon?: LucideIcon; accent?: Accent; sub?: React.ReactNode;
}) {
  const c = tone === "red" ? "text-rose-700" : tone === "green" ? "text-emerald-700" : tone === "amber" ? "text-amber-700" : "text-ink";
  return (
    <div className="card flex items-start gap-3 p-4 transition hover:shadow-md hover:shadow-slate-200/60">
      {Icon && <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${ACCENTS[accent]}`}><Icon className="size-5" strokeWidth={2} aria-hidden /></span>}
      <div className="min-w-0 flex-1">
        <div className="text-[0.8125rem] font-medium text-slate-500">{label}</div>
        <div className={`mt-0.5 truncate text-2xl font-bold tabular-nums tracking-tight ${c}`}>{value}</div>
        {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
      </div>
    </div>
  );
}

export function Badge({ tone, children }: { tone: "green" | "amber" | "red" | "slate" | "blue"; children: React.ReactNode }) {
  const m = { green: "bg-green-100 text-green-800", amber: "bg-amber-100 text-amber-900", red: "bg-red-100 text-red-800", slate: "bg-slate-100 text-slate-700", blue: "bg-brand-50 text-brand-700" };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${m[tone]}`}>{children}</span>;
}

export function Field({ label, error, hint, className = "", children }: { label: string; error?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-1.5 text-sm font-medium text-slate-700 ${className}`}>
      {label}
      {children}
      {error ? <span role="alert" className="text-xs font-normal text-red-700">{error}</span> : hint ? <span className="text-xs font-normal text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function Th({ children, end }: { children?: React.ReactNode; end?: boolean }) {
  return <th className={`whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600 ${end ? "text-end" : "text-start"}`}>{children}</th>;
}
export function Td({ children, end, muted, className = "" }: { children?: React.ReactNode; end?: boolean; muted?: boolean; className?: string }) {
  return <td className={`px-4 py-3 ${end ? "text-end tabular-nums whitespace-nowrap" : ""} ${muted ? "text-slate-500" : ""} ${className}`}>{children}</td>;
}

export function Table({ head, children, empty }: { head: React.ReactNode; children: React.ReactNode; empty?: string | false }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50"><tr>{head}</tr></thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-slate-100">{children}</tbody>
      </table>
      {empty && <p className="px-6 py-12 text-center text-slate-500">{empty}</p>}
    </div>
  );
}

export function dateFmt(iso: string, lang: "fr" | "ar", withTime = true) {
  return new Date(iso).toLocaleString(lang === "ar" ? "ar-MA" : "fr-MA", withTime
    ? { dateStyle: "short", timeStyle: "short", numberingSystem: "latn" }
    : { dateStyle: "short", numberingSystem: "latn" });
}

export function todayStr(offsetDays = 0) {
  const d = new Date(); d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
