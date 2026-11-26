"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import { centsToInput } from "@/lib/money";
import { PAY_METHODS } from "@/lib/payMethods";
import { saveExpenseAction } from "./actions";

type Exp = { id: string; date: string; category: string; label: string; amount: number; method: string };

export function ExpenseForm({ t, categories, today, edit }: { t: Dict; categories: string[]; today: string; edit: Exp | null }) {
  const [state, action, pending] = useActionState(saveExpenseAction, undefined);
  const e = state?.errors ?? {};
  const err = (k: keyof typeof e) => (e[k] ? t.common.err[e[k]!] : undefined);
  return (
    <form action={action} key={`${edit?.id}-${state?.ok}`} className="card flex flex-col gap-3 p-5">
      <h2 className="font-semibold">{edit ? t.common.edit : t.expenses.new}</h2>
      {edit && <input type="hidden" name="id" value={edit.id} />}
      {state?.ok && <Notice kind="ok">{t.common.saved}</Notice>}
      {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={t.common.date} error={err("date")}><input type="date" name="date" defaultValue={edit?.date ?? today} className="input" /></Field>
        <Field label={t.expenses.category} error={err("category")}>
          <input name="category" list="cats" defaultValue={edit?.category} placeholder={t.expenses.categoryPh} className="input" />
          <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label={t.expenses.label} hint={t.common.optional}><input name="label" defaultValue={edit?.label} className="input" /></Field>
        <Field label={t.common.amount} error={err("amount")}><input name="amount" inputMode="decimal" dir="ltr" defaultValue={edit ? centsToInput(edit.amount) : ""} placeholder="0,00" className="input" /></Field>
        <Field label={t.common.method}>
          <select name="method" defaultValue={edit?.method ?? "cash"} className="input">{PAY_METHODS.map((m) => <option key={m} value={m}>{t.common.methods[m]}</option>)}</select>
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        {edit && <Link href="/depenses" className="btn">{t.common.cancel}</Link>}
        <button className="btn btn-primary" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </div>
    </form>
  );
}
