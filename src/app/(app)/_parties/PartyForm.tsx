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
    <form action={action} className="flex flex-col gap-3">
      {party && <input type="hidden" name="id" value={party.id} />}
      {state?.errors && <Notice kind="err">{t.common.formError}</Notice>}
      {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title={p.secIdentity} color="bg-blue-600" className="lg:col-span-1">
          <Field label={p.name} error={err("name")}><input name="name" defaultValue={party?.name} required autoFocus className="input" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={p.code} error={err("code")} hint={p.codeHint}><input name="code" defaultValue={party?.code} className="input" /></Field>
            <Field label={p.activity}><input name="activity" defaultValue={party?.activity} className="input" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={p.phone}><input name="phone" type="tel" dir="ltr" defaultValue={party?.phone} className="input" /></Field>
            <Field label={p.email}><input name="email" type="email" dir="ltr" defaultValue={party?.email} className="input" /></Field>
          </div>
          <Field label={p.address}><input name="address" defaultValue={party?.address} className="input" /></Field>
        </Panel>

        <Panel title={p.secCredit} color="bg-red-600">
          <div className="grid grid-cols-2 gap-3">
            <Field label={p.openingBalance} error={err("openingBalance")} hint={p.openingHint}>
              <input name="openingBalance" inputMode="decimal" dir="ltr" defaultValue={party ? centsToInput(party.openingBalance) : ""} placeholder="0,00" className="input text-end" />
            </Field>
            <Field label={p.creditLimit} error={err("creditLimit")} hint={p.creditLimitHint}>
              <input name="creditLimit" inputMode="decimal" dir="ltr" defaultValue={party?.creditLimit ? centsToInput(party.creditLimit) : ""} placeholder="0,00" className="input text-end" />
            </Field>
            <Field label={p.termDays} hint={p.termDaysHint}>
              <input name="termDays" type="number" min={0} dir="ltr" defaultValue={party?.termDays ?? 30} className="input text-end" />
            </Field>
            <Field label={t.parties.priceType}>
              <select name="priceTypeId" defaultValue={party?.priceTypeId ?? ""} className="input">
                <option value="">{t.parties.noPriceType}</option>{priceTypes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 rounded-sm border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium">
            <label className="flex items-center gap-2"><input type="checkbox" name="loyalty" defaultChecked={party?.loyalty} className="size-4" /> {t.parties.loyalty}</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={party?.active ?? true} className="size-4" /> {p.active}</label>
          </div>
          <Field label={p.notes}><textarea name="notes" defaultValue={party?.notes} rows={2} className="input h-auto py-2" /></Field>
        </Panel>

        <Panel title={p.fiscal} color="bg-violet-600">
          <div className="grid grid-cols-2 gap-3">
            <Field label="RC"><input name="rc" dir="ltr" defaultValue={party?.rc} className="input" /></Field>
            <Field label="ICE"><input name="ice" dir="ltr" defaultValue={party?.ice} className="input" /></Field>
            <Field label="IF / AI"><input name="fiscalId" dir="ltr" defaultValue={party?.fiscalId} className="input" /></Field>
            <Field label="NIS"><input name="nis" dir="ltr" defaultValue={party?.nis} className="input" /></Field>
          </div>
          <Field label="RIB"><input name="rib" dir="ltr" defaultValue={party?.rib} className="input" /></Field>
          {party?.taxIds && <p className="text-xs text-muted">{p.taxIds}: {party.taxIds}<input type="hidden" name="taxIds" value={party.taxIds} /></p>}
        </Panel>
      </div>
      <div className="flex justify-end gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <Link href={party ? `${back}/${party.id}` : back} className="btn h-10">{t.common.cancel}</Link>
        <button className="btn h-10 min-w-36 border-emerald-700 bg-emerald-600 font-semibold text-white hover:bg-emerald-700" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </div>
    </form>
  );
}

/** Bloc à bandeau coloré, comme l'écran Vente. */
function Panel({ title, color, className = "", children }: { title: string; color: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm ${className}`}>
      <h2 className={`${color} py-2 text-center font-semibold text-white`}>{title}</h2>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
    </section>
  );
}
