import { Wallet } from "lucide-react";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Topbar } from "@/components/Topbar";
import { Pager, Stat, Table, Td, Th, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { listExpenses } from "@/lib/expenses";
import { formatMoney } from "@/lib/money";
import { deleteExpenseAction } from "./actions";
import { ExpenseForm } from "./ExpenseForm";

type SP = { from?: string; to?: string; category?: string; page?: string; edit?: string };

export default async function DepensesPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("manageExpenses");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const from = sp.from ?? todayStr().slice(0, 8) + "01";
  const to = sp.to ?? todayStr();
  const r = await listExpenses({ from, to, category: sp.category, page: Number(sp.page) || 1 });
  const m = (v: number) => formatMoney(v, lang);
  const edit = sp.edit ? r.rows.find((x) => x.id === sp.edit) ?? null : null;
  return (
    <>
      <Topbar title={t.expenses.title} lang={lang} t={t} />
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <ExpenseForm t={t} categories={r.categories} today={todayStr()} edit={edit} />
        <form className="card flex flex-wrap items-end gap-3 p-3">
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.from}<input type="date" name="from" defaultValue={from} className="input" /></label>
          <label className="flex flex-col gap-1 text-xs text-slate-600">{t.common.to}<input type="date" name="to" defaultValue={to} className="input" /></label>
          <select name="category" defaultValue={sp.category ?? ""} aria-label={t.expenses.category} className="input w-auto">
            <option value="">{t.common.all}</option>{r.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className="btn">{t.common.filter}</button>
        </form>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="card overflow-hidden">
            <Table empty={r.rows.length === 0 && t.common.empty}
              head={<><Th>{t.common.date}</Th><Th>{t.expenses.category}</Th><Th>{t.expenses.label}</Th><Th>{t.common.method}</Th><Th end>{t.common.amount}</Th><Th /></>}>
              {r.rows.map((x) => (
                <tr key={x.id}>
                  <Td muted>{x.date}</Td><Td className="font-medium">{x.category}</Td><Td>{x.label}</Td>
                  <Td>{t.common.methods[x.method as keyof typeof t.common.methods]}</Td><Td end className="font-semibold">{m(x.amount)}</Td>
                  <Td className="whitespace-nowrap">
                    <Link href={`?${new URLSearchParams({ from, to, edit: x.id })}`} className="text-brand-700 hover:underline">{t.common.edit}</Link>
                    <form action={deleteExpenseAction.bind(null, x.id)} className="ms-3 inline">
                      <ConfirmSubmit message={t.common.confirmDelete} className="text-red-700 hover:underline">{t.common.remove}</ConfirmSubmit>
                    </form>
                  </Td>
                </tr>
              ))}
            </Table>
            <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ from, to, category: sp.category })} />
          </section>
          <aside className="flex flex-col gap-3">
            <Stat icon={Wallet} accent="red" label={t.expenses.sum} value={m(r.sum)} />
            <section className="card p-4">
              <h2 className="mb-2 font-semibold">{t.expenses.byCategory}</h2>
              <ul className="flex flex-col gap-1.5 text-sm">
                {r.byCategory.map((c) => <li key={c.category} className="flex justify-between gap-2"><span>{c.category}</span><span className="tabular-nums">{m(c.total)}</span></li>)}
              </ul>
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
