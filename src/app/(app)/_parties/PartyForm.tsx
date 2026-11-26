"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import { centsToInput } from "@/lib/money";
import type { PartyKind, PartyView } from "@/lib/parties";
import { savePartyAction } from "./actions";

export function PartyForm({ t, kind, party }: { t: Dict; kind: PartyKind; party: PartyView | null }) {
  const p = t.parties;
  const [state, action, pending] = useActionState(savePartyAction.bind(null, kind), undefined);
  const e = state?.errors ?? {};
  const err = (k: keyof typeof e) => (e[k] ? t.common.err[e[k]!] : undefined);
  const back = kind === "client" ? "/clients" : "/fournisseurs";
  return (
    <form action={action} className="flex max-w-3xl flex-col gap-4">
      {party && <input type="hidden" name="id" value={party.id} />}
      {state?.errors && <Notice kind="err">{t.common.formError}</Notice>}
      {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <Field label={p.name} error={err("name")} className="sm:col-span-2"><input name="name" defaultValue={party?.name} required className="input" /></Field>
        <Field label={p.code} error={err("code")} hint={p.codeHint}><input name="code" defaultValue={party?.code} className="input" /></Field>
        <Field label={p.activity}><input name="activity" defaultValue={party?.activity} className="input" /></Field>
        <Field label={p.phone}><input name="phone" type="tel" dir="ltr" defaultValue={party?.phone} className="input" /></Field>
        <Field label={p.email}><input name="email" type="email" dir="ltr" defaultValue={party?.email} className="input" /></Field>
        <Field label={p.address} className="sm:col-span-2"><input name="address" defaultValue={party?.address} className="input" /></Field>
        <Field label={p.taxIds}><input name="taxIds" defaultValue={party?.taxIds} className="input" /></Field>
        <Field label={p.openingBalance} error={err("openingBalance")} hint={p.openingHint}>
          <input name="openingBalance" inputMode="decimal" dir="ltr" defaultValue={party ? centsToInput(party.openingBalance) : ""} placeholder="0,00" className="input" />
        </Field>
        <Field label={p.notes} className="sm:col-span-2"><textarea name="notes" defaultValue={party?.notes} rows={3} className="input h-auto py-2" /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={party?.active ?? true} className="size-4" /> {p.active}</label>
      </section>
      <div className="flex justify-end gap-3">
        <Link href={party ? `${back}/${party.id}` : back} className="btn">{t.common.cancel}</Link>
        <button className="btn btn-primary min-w-32" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </div>
    </form>
  );
}
