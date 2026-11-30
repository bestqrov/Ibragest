import { CalendarRange, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { fmt } from "@/i18n/dictionaries";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { typeIcon } from "@/lib/expenseIcons";
import { Pager, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { categoryLabel } from "@/lib/expenseTypes";
import { listExpenses } from "@/lib/expenses";
import { formatMoney } from "@/lib/money";
import { deleteExpenseAction } from "../actions";

type SP = { from?: string; to?: string; category?: string; page?: string };

export default async function ExpenseListPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("manageExpenses");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const E = t.expenses;
  const from = sp.from ?? todayStr().slice(0, 8) + "01";
  const to = sp.to ?? todayStr();
  const r = await listExpenses({ from, to, category: sp.category, page: Number(sp.page) || 1 });
  const m = (v: number) => formatMoney(v, lang);
  const today = todayStr();
  const d = new Date();
  const lastStart = new Date(d.getFullYear(), d.getMonth() - 1, 1), lastEnd = new Date(d.getFullYear(), d.getMonth(), 0);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const presets = [
    [E.presets.today, today, today], [E.presets.month, today.slice(0, 8) + "01", today],
    [E.presets.last, iso(lastStart), iso(lastEnd)], [E.presets.year, today.slice(0, 5) + "01-01", today],
  ] as const;
  const fr = (x: string) => x.split("-").reverse().join("/");
  const top = r.byCategory[0]?.total || 1;

  return (
    <main className="flex flex-col gap-6 p-5 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-fuchsia-600 to-purple-800 text-white shadow-md"><Wallet className="size-8" aria-hidden /></span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{E.list}</h1>
            <p className="mt-1 text-slate-500">{E.listSub}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
        <Link href="/depenses" className="inline-flex h-14 items-center gap-2 rounded-xl bg-gradient-to-b from-fuchsia-600 to-purple-800 px-5 font-semibold text-white shadow-md transition hover:shadow-lg">
          <Plus className="size-5" aria-hidden />{E.newBtn}
        </Link>
        <div className="rounded-xl bg-gradient-to-br from-rose-500 to-red-700 px-5 py-3 text-white shadow-md">
          <div className="text-xs font-medium text-white/80">{E.sum}</div>
          <div className="text-2xl font-extrabold tabular-nums">{m(r.sum)}</div>
        </div>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2">
        {presets.map(([label, f, tt]) => (
          <Link key={label} href={`?${new URLSearchParams({ from: f, to: tt, ...(sp.category ? { category: sp.category } : {}) })}`}
            className={`h-10 rounded-full border px-5 text-sm font-semibold leading-10 transition ${from === f && to === tt ? "border-fuchsia-700 bg-fuchsia-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{label}</Link>
        ))}
      </nav>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarRange className="size-5 text-fuchsia-700" aria-hidden />
                <span dir="auto">{fmt(E.periodTitle, { from: fr(from), to: fr(to) })}</span></h2>
              <p className="text-sm text-slate-500">{fmt(E.count, { n: String(r.total) })}{sp.category && ` · ${categoryLabel(sp.category, lang)}`}</p>
            </div>
            <form className="flex flex-wrap items-center gap-2">
              <input type="date" name="from" defaultValue={from} aria-label={t.common.from} className="input h-9 w-auto text-sm" />
              <span className="text-slate-400">→</span>
              <input type="date" name="to" defaultValue={to} aria-label={t.common.to} className="input h-9 w-auto text-sm" />
              <select name="category" defaultValue={sp.category ?? ""} aria-label={E.category} className="input h-9 w-auto text-sm">
                <option value="">{t.common.all}</option>{r.categories.map((c) => <option key={c} value={c}>{categoryLabel(c, lang)}</option>)}
              </select>
              <button className="btn h-9">{t.common.filter}</button>
            </form>
          </div>
          {r.rows.length === 0 ? <p className="py-14 text-center text-slate-500">{t.common.empty}</p> : (
            <ul className="divide-y divide-slate-100">
              {r.rows.map((x) => {
                const { Icon, color } = typeIcon(x.category);
                return (
                  <li key={x.id} className={`flex items-center gap-3 px-5 py-3 hover:bg-slate-50 `}>
                    <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${color}`}><Icon className="size-5" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{categoryLabel(x.category, lang)}{x.label && <span className="font-normal text-slate-500"> · {x.label}</span>}</span>
                      <span className="block text-xs text-slate-500">
                        {x.date} · {t.common.methods[x.method as keyof typeof t.common.methods]}
                        {x.method === "check" && x.payRef && <> · N° <b dir="ltr">{x.payRef}</b>{x.payBank && ` · ${x.payBank}`}{x.payDue && <> · {E.pay.due} <span dir="ltr">{x.payDue}</span></>}</>}
                        {x.method === "transfer" && (x.payRef || x.payBank) && <> · {[x.payRef, x.payBank].filter(Boolean).join(" · ")}</>}
                        {x.method === "card" && (x.payRef || x.payLast4) && <> · {x.payLast4 && <span dir="ltr">•••• {x.payLast4}</span>}{x.payRef && ` ${x.payRef}`}</>}
                        {x.method === "other" && x.payRef && <> · {x.payRef}</>}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums text-red-700">−{m(x.amount)}</span>
                    <Link href={`/depenses?edit=${x.id}`} aria-label={t.common.edit} title={t.common.edit}
                      className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-700"><Pencil className="size-4" aria-hidden /></Link>
                    <form action={deleteExpenseAction.bind(null, x.id)}>
                      <ConfirmSubmit message={t.common.confirmDelete} className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600">
                        <Trash2 className="size-4" aria-label={t.common.remove} />
                      </ConfirmSubmit>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
          <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ from, to, category: sp.category })} />
        </section>

        <aside className="card flex flex-col gap-4 p-5">
          <h2 className="text-lg font-bold">{E.byCategory}</h2>
          {r.byCategory.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">{t.common.empty}</p> : (
            <ul className="flex flex-col gap-3">
              {r.byCategory.map((c) => {
                const { Icon, color } = typeIcon(c.category);
                return (
                  <li key={c.category} className="flex items-center gap-3">
                    <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${color}`}><Icon className="size-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2 text-sm"><span className="truncate">{categoryLabel(c.category, lang)}</span><b className="tabular-nums">{m(c.total)}</b></span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-fuchsia-600" style={{ width: `${(c.total / top) * 100}%` }} /></span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </main>
  );
}
