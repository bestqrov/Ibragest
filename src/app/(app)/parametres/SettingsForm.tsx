"use client";

import { useActionState } from "react";
import { Field, Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import type { SettingsData } from "@/models/Settings";
import { saveSettingsAction } from "./actions";

export function SettingsForm({ t, s }: { t: Dict; s: SettingsData }) {
  const p = t.settings;
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  return (
    <form action={action} className="flex max-w-3xl flex-col gap-4">
      {state?.ok && <Notice kind="ok">{t.common.saved}</Notice>}
      {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">{p.company}</h2>
        <Field label={p.companyName}><input name="companyName" defaultValue={s.companyName} className="input" /></Field>
        <Field label={p.activity}><input name="activity" defaultValue={s.activity} className="input" /></Field>
        <Field label={p.address}><input name="address" defaultValue={s.address} className="input" /></Field>
        <Field label={p.phone}><input name="phone" dir="ltr" defaultValue={s.phone} className="input" /></Field>
        <Field label={p.taxIds}><input name="taxIds" defaultValue={s.taxIds} className="input" /></Field>
        <Field label={p.ticketFooter}><input name="ticketFooter" defaultValue={s.ticketFooter} className="input" /></Field>
      </section>
      <section className="card flex flex-col gap-4 p-5">
        <h2 className="font-semibold">{p.sales}</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="allowNegativeStock" defaultChecked={s.allowNegativeStock} className="mt-0.5 size-4" />
          <span><span className="font-medium">{p.allowNegativeStock}</span><span className="block text-xs text-slate-500">{p.allowNegativeHint}</span></span>
        </label>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="autoPrintTicket" defaultChecked={s.autoPrintTicket} className="size-4" /> {p.autoPrintTicket}</label>
        <Field label={p.ticketWidth} className="max-w-48">
          <select name="ticketWidth" defaultValue={s.ticketWidth} className="input"><option value="80">80 mm</option><option value="58">58 mm</option></select>
        </Field>
        <Field label={p.stockReasons} hint={p.stockReasonsHint}>
          <textarea name="stockReasons" rows={6} defaultValue={s.stockReasons.join("\n")} className="input h-auto py-2" />
        </Field>
      </section>
      <button className="btn btn-primary self-end" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
    </form>
  );
}
