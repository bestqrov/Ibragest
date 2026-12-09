import { List, Wallet } from "lucide-react";
import Link from "next/link";
import { todayStr } from "@/components/ui";
import { Kpi, ListHead } from "@/components/PageHead";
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
  const m = (v: number) => formatMoney(v, lang);
  return (
    <main className="flex min-h-[calc(100dvh-4rem)] flex-col gap-3 bg-slate-100 p-3 lg:p-5">
      <ListHead icon={Wallet} grad="from-fuchsia-600 to-purple-800" title={E.title} sub={E.subtitle}
        kpis={<>
          <Kpi label={E.presets.month} value={m(month.sum)} bar="border-s-fuchsia-600" href="/depenses/liste" tone="text-fuchsia-800" />
          <Kpi label={E.countLbl} value={String(month.total)} bar="border-s-slate-500" href="/depenses/liste" />
        </>}>
        <Link href="/depenses/liste" className="btn h-10 text-sm"><List className="size-4" aria-hidden />{E.listBtn}</Link>
      </ListHead>
      <ExpenseForm t={t} lang={lang} categories={month.categories} today={todayStr()} edit={edit}
        recent={month.rows.slice(0, 8).map((r) => ({ id: r.id, date: r.date, category: r.category, label: r.label, amount: r.amount }))} />
    </main>
  );
}
