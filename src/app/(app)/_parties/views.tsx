import { Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Topbar } from "@/components/Topbar";
import { Badge, Notice, Pager, Stat, Table, Td, Th, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { getParty, listParties, partyLedger, type PartyKind } from "@/lib/parties";
import { PartyForm } from "./PartyForm";
import { PaymentForm } from "./PaymentForm";

const base = (k: PartyKind) => (k === "client" ? "/clients" : "/fournisseurs");

export async function PartyListView({ kind, sp }: { kind: PartyKind; sp: { q?: string; debt?: string; page?: string } }) {
  const { lang, t } = await getDict();
  const L = t.parties[kind];
  const { rows, total, page, pages, totalDebt } = await listParties(kind, { q: sp.q, debt: sp.debt === "1", page: Number(sp.page) || 1 });
  const m = (v: number) => formatMoney(v, lang);
  return (
    <>
      <Topbar title={L.title} lang={lang} t={t}><Link href={`${base(kind)}/new`} className="btn btn-primary">+ {L.new}</Link></Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl"><Stat icon={Users} accent="amber" label={L.debtTotal} value={m(totalDebt)} tone={totalDebt > 0 ? "red" : undefined} /></div>
        <form className="card flex flex-wrap items-center gap-3 p-3" role="search">
          <input name="q" defaultValue={sp.q} placeholder={t.parties.searchPh} aria-label={t.common.search} className="input min-w-0 flex-[1_1_260px]" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="debt" value="1" defaultChecked={sp.debt === "1"} className="size-4" /> {L.onlyDebt}</label>
          <button className="btn">{t.common.search}</button>
        </form>
        <section className="card overflow-hidden">
          <Table empty={rows.length === 0 && (sp.q || sp.debt ? t.common.noResult : t.common.empty)}
            head={<><Th>{t.parties.code}</Th><Th>{t.parties.name}</Th><Th>{t.parties.activity}</Th><Th>{t.parties.phone}</Th><Th end>{L.balance}</Th></>}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <Td muted>{r.code}</Td>
                <Td className="font-medium"><Link href={`${base(kind)}/${r.id}`} className="hover:text-brand-700 hover:underline">{r.name}</Link>{!r.active && <> <Badge tone="slate">{t.parties.inactive}</Badge></>}</Td>
                <Td>{r.activity}</Td>
                <Td><span dir="ltr">{r.phone}</span></Td>
                <Td end className={r.balance > 0 ? "font-semibold text-red-700" : ""}>{m(r.balance)}</Td>
              </tr>
            ))}
          </Table>
          <Pager t={t} page={page} pages={pages} total={total} href={qsBuilder({ q: sp.q, debt: sp.debt })} />
        </section>
      </main>
    </>
  );
}

export async function PartyFormView({ kind, id }: { kind: PartyKind; id: string | null }) {
  const { lang, t } = await getDict();
  const party = id ? await getParty(kind, id) : null;
  if (id && !party) notFound();
  const L = t.parties[kind];
  return (
    <>
      <Topbar title={party ? `${t.common.edit} — ${party.name}` : L.new} lang={lang} t={t}>
        <Link href={base(kind)} className="text-sm text-brand-700 hover:underline">{L.title}</Link>
      </Topbar>
      <main className="p-5 lg:p-7"><PartyForm t={t} kind={kind} party={party} /></main>
    </>
  );
}

export async function PartyDetailView({ kind, id, saved }: { kind: PartyKind; id: string; saved: boolean }) {
  const { lang, t } = await getDict();
  const party = await getParty(kind, id);
  if (!party) notFound();
  const ledger = await partyLedger(kind, id);
  const L = t.parties[kind];
  const m = (v: number) => formatMoney(v, lang);
  const docHref = (type: string, did?: string) => (did ? (type === "purchase" ? `/achats/${did}` : `/ventes/${did}`) : undefined);
  return (
    <>
      <Topbar title={party.name} lang={lang} t={t}>
        <Link href={base(kind)} className="text-sm text-brand-700 hover:underline">{L.title}</Link>
        <Link href={`${base(kind)}/${id}/edit`} className="btn">{t.common.edit}</Link>
      </Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        {saved && <Notice kind="ok">{t.common.saved}</Notice>}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            <section className="card grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-2">
              <Info k={t.parties.code} v={party.code} /><Info k={t.parties.activity} v={party.activity} />
              <Info k={t.parties.phone} v={party.phone} ltr /><Info k={t.parties.email} v={party.email} ltr />
              <Info k={t.parties.address} v={party.address} /><Info k={t.parties.taxIds} v={party.taxIds} />
              {party.notes && <p className="text-slate-600 sm:col-span-2">{party.notes}</p>}
            </section>
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <h2 className="font-semibold">{t.parties.ledger}</h2>
                <span className={`text-lg font-bold ${party.balance > 0 ? "text-red-700" : ""}`}>{L.balance} : {m(party.balance)}</span>
              </div>
              <Table empty={ledger.length === 0 && t.common.empty}
                head={<><Th>{t.common.date}</Th><Th>{t.common.details}</Th><Th end>{t.parties.debit}</Th><Th end>{t.parties.credit}</Th><Th end>{t.parties.runBalance}</Th></>}>
                {ledger.map((r, i) => {
                  const href = docHref(r.type, r.id);
                  return (
                    <tr key={i}>
                      <Td muted className="whitespace-nowrap">{dateFmt(r.date, lang)}</Td>
                      <Td>
                        {t.parties.types[r.type]} {href ? <Link href={href} className="text-brand-700 hover:underline">{r.number}</Link> : r.number}
                        {r.note && <span className="block text-xs text-slate-500">{r.note}</span>}
                      </Td>
                      <Td end>{r.debit ? m(r.debit) : ""}</Td>
                      <Td end>{r.credit ? m(r.credit) : ""}</Td>
                      <Td end className="font-semibold">{m(r.balance)}</Td>
                    </tr>
                  );
                })}
              </Table>
            </section>
          </div>
          <PaymentForm t={t} kind={kind} partyId={id} today={todayStr()} />
        </div>
      </main>
    </>
  );
}

function Info({ k, v, ltr }: { k: string; v: string; ltr?: boolean }) {
  return <div><span className="text-slate-500">{k} : </span><span dir={ltr ? "ltr" : undefined}>{v || "—"}</span></div>;
}
