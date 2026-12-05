import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/** En-tête commun des modules : tuile d'icône colorée, grand titre, sous-titre, actions. */
export function PageHead({ icon: Icon, grad, title, sub, children }: { icon: LucideIcon; grad: string; title: string; sub: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-start gap-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b ${grad} text-white shadow-md`}><Icon className="size-8" aria-hidden /></span>
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-1 text-slate-500">{sub}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function ColorTile({ icon: Icon, grad, label, value, href }: { icon: LucideIcon; grad: string; label: string; value: string; href?: string }) {
  const body = (
    <div className={`flex items-center gap-4 rounded-xl bg-gradient-to-br ${grad} p-4 text-white shadow-md transition ${href ? "hover:-translate-y-0.5 hover:shadow-lg" : ""}`}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/20"><Icon className="size-6" aria-hidden /></span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white/85">{label}</span>
        <span className="block truncate text-2xl font-extrabold tabular-nums">{value}</span>
      </span>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function MainButton({ href, grad, icon: Icon, children }: { href: string; grad: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <Link href={href} className={`inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b ${grad} px-5 font-semibold text-white shadow-md transition hover:shadow-lg`}>
      <Icon className="size-5" aria-hidden />{children}
    </Link>
  );
}

export function Pill({ href, on, active, children }: { href: string; on: boolean; active: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={on ? "true" : undefined}
      className={`inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition ${on ? active : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{children}</Link>
  );
}

/** Périodes rapides (aujourd'hui, ce mois, mois dernier, cette année) au format AAAA-MM-JJ. */
export function periodPresets(today: string) {
  const d = new Date(`${today}T12:00:00`);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  return {
    today: [today, today], month: [today.slice(0, 8) + "01", today],
    last: [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 0))],
    year: [today.slice(0, 5) + "01-01", today],
  } as const;
}

/** Période compacte : deux dates dans un même cadre (filtres des listes). */
export function DateRange({ from, to, fromLabel, toLabel, fromName = "from", toName = "to" }: {
  from?: string; to?: string; fromLabel: string; toLabel: string; fromName?: string; toName?: string;
}) {
  const cls = "h-full w-[8.5rem] bg-transparent px-2 text-sm outline-none";
  return (
    <div className="flex h-9 items-center rounded-lg border border-slate-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-100">
      <input type="date" name={fromName} defaultValue={from} aria-label={fromLabel} className={cls} />
      <span className="text-slate-400" aria-hidden>→</span>
      <input type="date" name={toName} defaultValue={to} aria-label={toLabel} className={cls} />
    </div>
  );
}
