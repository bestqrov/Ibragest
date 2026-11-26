"use client";

import { useActionState } from "react";
import { Field, Notice } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import type { PartyKind } from "@/lib/parties";
import { PAY_METHODS } from "@/lib/payMethods";
import { paymentAction } from "./actions";

export function PaymentForm({ t, kind, partyId, today }: { t: Dict; kind: PartyKind; partyId: string; today: string }) {
  const [state, action, pending] = useActionState(paymentAction.bind(null, kind), undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} key={state?.ok} className="card flex flex-col gap-3 p-5">
      <h2 className="font-semibold">{t.parties.payment}</h2>
      <input type="hidden" name="partyId" value={partyId} />
      {state?.ok && <Notice kind="ok">{fmt(t.parties.paymentDone, { n: state.ok })}</Notice>}
      {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}
      <Field label={t.common.amount} error={e.amount && t.common.err[e.amount]}>
        <input name="amount" inputMode="decimal" dir="ltr" required placeholder="0,00" className="input text-lg font-semibold" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t.common.method}>
          <select name="method" className="input">{PAY_METHODS.map((m) => <option key={m} value={m}>{t.common.methods[m]}</option>)}</select>
        </Field>
        <Field label={t.common.date}><input name="date" type="date" defaultValue={today} className="input" /></Field>
      </div>
      <Field label={t.common.reference} hint={t.common.optional}><input name="reference" className="input" /></Field>
      <Field label={t.common.note} hint={t.common.optional}><input name="note" className="input" /></Field>
      <button className="btn btn-primary" disabled={pending}>{pending ? t.common.saving : t.parties.payment}</button>
    </form>
  );
}
