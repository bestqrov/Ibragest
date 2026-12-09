"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import { centsToInput, formatMoney } from "@/lib/money";
import { BANKS_MA, PAY_METHODS } from "@/lib/payMethods";
import { CreditCard, FileCheck2, Landmark, MoreHorizontal } from "lucide-react";
import { categoryLabel } from "@/lib/expenseTypes";
import { ExpenseTypePicker } from "@/components/ExpenseTypePicker";
import { typeIcon } from "@/lib/expenseIcons";
import { saveExpenseAction } from "./actions";

type Recent = { id: string; date: string; category: string; label: string; amount: number };
type Exp = { id: string; date: string; category: string; label: string; amount: number; method: string; payRef: string; payBank: string; payDue: string; payLast4: string };

export function ExpenseForm(props: { t: Dict; lang: "fr" | "ar"; categories: string[]; today: string; edit: Exp | null; recent: Recent[] }) {
  const [state, action, pending] = useActionState(saveExpenseAction, undefined);
  // Remonte le formulaire après chaque enregistrement réussi pour le vider.
  const [round, setRound] = useState(0);
  useEffect(() => { if (state?.ok) setRound((r) => r + 1); }, [state]);
  return <Inner key={`${props.edit?.id}-${round}`} {...props} state={state} action={action} pending={pending} />;
}

function Inner({ t, lang, categories, today, edit, recent, state, action, pending }: {
  t: Dict; lang: "fr" | "ar"; categories: string[]; today: string; edit: Exp | null; recent: Recent[];
  state: Awaited<ReturnType<typeof saveExpenseAction>> | undefined; action: (fd: FormData) => void; pending: boolean;
}) {
  const E = t.expenses;
  const P = E.pay;
  const [cat, setCat] = useState(edit?.category ?? "");
  const [method, setMethod] = useState(edit?.method ?? "cash");
  const e = state?.errors ?? {};
  const err = (k: keyof typeof e) => (e[k] ? t.common.err[e[k]!] : undefined);
  const { Icon, color } = typeIcon(cat);

  return (
    <form action={action} className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_22rem_20rem]">
      {edit && <input type="hidden" name="id" value={edit.id} />}
      <input type="hidden" name="category" value={cat} />
      <input type="hidden" name="method" value={method} />

      {/* 1. Type */}
      <Panel n={1} title={E.chooseType} color="bg-fuchsia-700">
        <ExpenseTypePicker lang={lang} value={cat} onChange={setCat} extra={categories}
          labels={{ search: E.typeSearch, other: E.typeOther, custom: E.typeCustom }} />
      </Panel>

      {/* 2. Détails */}
      <Panel n={2} title={edit ? t.common.edit : E.amountPay} color="bg-purple-800">
        {state?.ok && <Notice kind="ok">{t.common.saved}</Notice>}
        {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}

        <div className={`flex items-center gap-3 rounded-xl border p-3 ${cat ? "border-brand-100 bg-brand-50" : "border-dashed border-slate-300"} ${err("category") ? "border-red-400" : ""}`}>
          <span className={`grid size-11 shrink-0 place-items-center rounded-lg ${cat ? color : "bg-slate-100 text-slate-400"}`}><Icon className="size-5" aria-hidden /></span>
          <span className="min-w-0">
            <span className="block text-xs text-slate-500">{E.category}</span>
            <span className={`block truncate font-semibold ${cat ? "" : "text-slate-400"}`}>{cat ? categoryLabel(cat, lang) : E.noType}</span>
          </span>
        </div>
        {err("category") && <p role="alert" className="-mt-2 text-sm text-red-700">{err("category")}</p>}

        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">{t.common.amount}
          <span className="relative">
            <input name="amount" inputMode="decimal" dir="ltr" defaultValue={edit ? centsToInput(edit.amount) : ""} placeholder="0,00" autoComplete="off"
              className={`input h-14 pe-14 text-end text-2xl font-bold ${err("amount") ? "border-red-400" : ""}`} />
            <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">DH</span>
          </span>
          {err("amount") && <span role="alert" className="text-sm text-red-700">{err("amount")}</span>}
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-700">{t.common.method}</span>
          <div role="radiogroup" aria-label={t.common.method} className="grid grid-cols-3 gap-1.5">
            {PAY_METHODS.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                className={`h-9 rounded-lg border text-xs font-semibold transition ${method === m ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{t.common.methods[m]}</button>
            ))}
          </div>
        </div>

        {method !== "cash" && (
          <fieldset className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <legend className="flex items-center gap-2 px-1 text-sm font-semibold text-amber-900">
              {method === "check" ? <FileCheck2 className="size-4" aria-hidden /> : method === "transfer" ? <Landmark className="size-4" aria-hidden /> : method === "card" ? <CreditCard className="size-4" aria-hidden /> : <MoreHorizontal className="size-4" aria-hidden />}
              {method === "check" ? P.checkInfo : method === "transfer" ? P.transferInfo : method === "card" ? P.cardInfo : P.otherInfo}
            </legend>
            {method === "check" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Small label={`${P.checkNo} *`} error={err("payRef")}><input name="payRef" defaultValue={edit?.payRef} dir="ltr" required className="input" /></Small>
                  <Small label={P.due} error={err("payDue")}><input type="date" name="payDue" defaultValue={edit?.payDue} className="input" /></Small>
                </div>
                <Small label={P.bank}><input name="payBank" list="banks-ma" defaultValue={edit?.payBank} className="input" /></Small>
              </>
            )}
            {method === "transfer" && (
              <div className="grid grid-cols-2 gap-3">
                <Small label={P.transferRef}><input name="payRef" defaultValue={edit?.payRef} dir="ltr" className="input" /></Small>
                <Small label={P.bank}><input name="payBank" list="banks-ma" defaultValue={edit?.payBank} className="input" /></Small>
              </div>
            )}
            {method === "card" && (
              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <Small label={P.cardRef}><input name="payRef" defaultValue={edit?.payRef} dir="ltr" className="input" /></Small>
                <Small label={P.last4}><input name="payLast4" defaultValue={edit?.payLast4} inputMode="numeric" maxLength={4} pattern="\d{0,4}" dir="ltr" placeholder="••••" className="input text-center tracking-widest" /></Small>
              </div>
            )}
            {method === "other" && <Small label={P.otherRef}><input name="payRef" defaultValue={edit?.payRef} className="input" /></Small>}
            <datalist id="banks-ma">{BANKS_MA.map((b) => <option key={b} value={b} />)}</datalist>
          </fieldset>
        )}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">{t.common.date}
            <input type="date" name="date" defaultValue={edit?.date ?? today} className="input" />
            {err("date") && <span role="alert" className="text-sm text-red-700">{err("date")}</span>}
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">{E.label}
            <input name="label" defaultValue={edit?.label} placeholder={t.common.optional} className="input" />
          </label>
        </div>

        <div className="flex gap-2 pt-1">
          {edit && <Link href="/depenses" className="btn h-12 flex-1">{t.common.cancel}</Link>}
          <button className="h-12 flex-[2] rounded-xl bg-gradient-to-b from-fuchsia-600 to-purple-800 text-base font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-50" disabled={pending}>
            {pending ? t.common.saving : t.common.save}
          </button>
        </div>
      </Panel>

      <section className="flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm lg:col-span-2 2xl:col-span-1">
        <h2 className="flex items-center bg-slate-700 px-4 py-2 font-semibold text-white">{E.recentExp}
          <Link href="/depenses/liste" className="ms-auto text-xs font-normal text-white/80 hover:text-white hover:underline">{E.listBtn} →</Link></h2>
        {recent.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">{E.noRecent}</p> : (
          <ul className="divide-y divide-slate-100">
            {recent.map((r) => {
              const ti = typeIcon(r.category);
              return (
                <li key={r.id}>
                  <Link href={`/depenses?edit=${r.id}`} className="flex items-center gap-3 px-3 py-2 hover:bg-fuchsia-50/60">
                    <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${ti.color}`}><ti.Icon className="size-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{categoryLabel(r.category, lang)}</span>
                      <span className="block truncate text-xs text-slate-500">{r.date.split("-").reverse().join("/")}{r.label && ` · ${r.label}`}</span></span>
                    <span className="whitespace-nowrap text-sm font-bold tabular-nums" dir="ltr">{formatMoney(r.amount, lang)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </form>
  );
}

/** Bloc à bandeau coloré numéroté (étape 1, 2), comme l'écran Vente. */
function Panel({ n, title, color, children }: { n: number; title: string; color: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm">
      <h2 className={`${color} flex items-center gap-2.5 px-4 py-2 font-semibold text-white`}>
        <span className="grid size-6 place-items-center rounded-full bg-white/25 text-xs font-bold">{n}</span>{title}</h2>
      <div className="flex flex-col gap-4 p-4">{children}</div>
    </section>
  );
}

function Small({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">{label}{children}
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </label>
  );
}
