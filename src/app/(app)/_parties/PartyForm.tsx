"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import { centsToInput } from "@/lib/money";
import type { PartyKind, PartyView } from "@/lib/parties";
import { savePartyAction } from "./actions";

export function PartyForm({ t, kind, party, priceTypes }: { t: Dict; kind: PartyKind; party: PartyView | null; priceTypes: { id: string; name: string }[] }) {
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
        <Field label={p.openingBalance} error={err("openingBalance")} hint={p.openingHint}>
          <input name="openingBalance" inputMode="decimal" dir="ltr" defaultValue={party ? centsToInput(party.openingBalance) : ""} placeholder="0,00" className="input" />
        </Field>
        <Field label={p.creditLimit} error={err("creditLimit")} hint={p.creditLimitHint}>
          <input name="creditLimit" inputMode="decimal" dir="ltr" defaultValue={party?.creditLimit ? centsToInput(party.creditLimit) : ""} placeholder="0,00" className="input" />
        </Field>
        <Field label={p.termDays} hint={p.termDaysHint}>
          <input name="termDays" type="number" min={0} dir="ltr" defaultValue={party?.termDays ?? 30} className="input" />
        </Field>
        <Field label={t.parties.priceType}>
          <select name="priceTypeId" defaultValue={party?.priceTypeId ?? ""} className="input">
            <option value="">{t.parties.noPriceType}</option>{priceTypes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="loyalty" defaultChecked={party?.loyalty} className="size-4" /> {t.parties.loyalty}</label>
        <Field label={p.notes} className="sm:col-span-2"><textarea name="notes" defaultValue={party?.notes} rows={3} className="input h-auto py-2" /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={party?.active ?? true} className="size-4" /> {p.active}</label>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-3">
        <h3 className="font-semibold sm:col-span-3">{p.fiscal}</h3>
        <Field label="RC"><input name="rc" dir="ltr" defaultValue={party?.rc} className="input" /></Field>
        <Field label="ICE"><input name="ice" dir="ltr" defaultValue={party?.ice} className="input" /></Field>
        <Field label="IF / AI"><input name="fiscalId" dir="ltr" defaultValue={party?.fiscalId} className="input" /></Field>
        <Field label="NIS"><input name="nis" dir="ltr" defaultValue={party?.nis} className="input" /></Field>
        <Field label="RIB" className="sm:col-span-2"><input name="rib" dir="ltr" defaultValue={party?.rib} className="input" /></Field>
        {party?.taxIds && <p className="text-xs text-muted sm:col-span-3">{p.taxIds}: {party.taxIds}<input type="hidden" name="taxIds" value={party.taxIds} /></p>}
      </section>
      <div className="flex justify-end gap-3">
        <Link href={party ? `${back}/${party.id}` : back} className="btn">{t.common.cancel}</Link>
        <button className="btn btn-primary min-w-32" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </div>
    </form>
  );
}
