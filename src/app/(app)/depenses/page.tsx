import { List, Wallet } from "lucide-react";
import Link from "next/link";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getExpense, listExpenses } from "@/lib/expenses";
import { formatMoney } from "@/lib/money";
import { ExpenseForm } from "./ExpenseForm";

export default async function DepensesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requirePermission("manageExpenses");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const E = t.expenses;
  const month = await listExpenses({ from: todayStr().slice(0, 8) + "01", to: todayStr(), page: 1 });
  const edit = sp.edit ? await getExpense(sp.edit) : null;
  return (
    <main className="flex flex-col gap-6 p-5 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-fuchsia-600 to-purple-800 text-white shadow-md"><Wallet className="size-8" aria-hidden /></span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{E.title}</h1>
            <p className="mt-1 text-slate-500">{E.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/depenses/liste" className="inline-flex h-14 items-center gap-2 rounded-xl border-2 border-fuchsia-600 bg-white px-5 font-semibold text-fuchsia-700 shadow-sm transition hover:bg-fuchsia-50">
            <List className="size-5" aria-hidden />{E.listBtn}
          </Link>
          <Link href="/depenses/liste" className="rounded-xl bg-gradient-to-br from-rose-500 to-red-700 px-5 py-2 text-white shadow-md">
            <div className="text-xs font-medium text-white/80">{E.presets.month}</div>
            <div className="text-xl font-extrabold tabular-nums">{formatMoney(month.sum, lang)}</div>
          </Link>
        </div>
      </header>
      <ExpenseForm t={t} lang={lang} categories={month.categories} today={todayStr()} edit={edit} />
    </main>
  );
}
