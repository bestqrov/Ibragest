import { CalendarClock, ArrowLeft, Building2, ClipboardList, FileUp, Mail, MapPin, Pencil, Phone, Plus, Search, Truck, UserRound, Users, Wallet, type LucideIcon } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Kpi, ListHead } from "@/components/PageHead";
import { Notice, Pager, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { getParty, listActivities, listParties, partyLedger, type PartyKind } from "@/lib/parties";
import { listPriceTypes } from "@/lib/priceTypes";
import { isPhone } from "@/lib/phone";
import { getSettings } from "@/lib/settings";
import { PartyForm } from "./PartyForm";
import { PartyRow } from "./PartyRow";
import { RedeemLoyalty } from "./RedeemLoyalty";
import { PaymentForm } from "./PaymentForm";

const base = (k: PartyKind) => (k === "client" ? "/clients" : "/fournisseurs");
/** Chaque module a sa couleur : rose pour les clients, orange pour les fournisseurs. */
const THEME = {
  client: { grad: "from-rose-500 to-red-600", soft: "bg-rose-50 text-rose-700", ring: "border-rose-600 bg-rose-600 text-white", Icon: Users },
  supplier: { grad: "from-orange-400 to-orange-600", soft: "bg-orange-50 text-orange-700", ring: "border-orange-600 bg-orange-600 text-white", Icon: Truck },
} as const;
/** Commandes fournisseur : seulement sur ordinateur, l'écran Achats n'existe pas sur téléphone. */
const canOrder = async (k: PartyKind) => k === "supplier" && !isPhone((await headers()).get("user-agent"));
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

export async function PartyListView({ kind, sp }: { kind: PartyKind; sp: { q?: string; debt?: string; page?: string; activity?: string } }) {
  const { lang, t } = await getDict();
  const L = t.parties[kind];
  const T = THEME[kind];
  const [r, activities] = await Promise.all([listParties(kind, { q: sp.q, debt: sp.debt === "1", activity: sp.activity, page: Number(sp.page) || 1 }), listActivities(kind)]);
  const m = (v: number) => formatMoney(v, lang);
  const q: Record<string, string> = sp.q ? { q: sp.q } : {};

  const btn = "btn h-10 text-sm";
  const order = await canOrder(kind);
  const BAR = { client: "border-s-rose-500", supplier: "border-s-orange-500" }[kind];

  return (
    <main className="flex flex-col gap-3 p-3 lg:p-5">
      <ListHead icon={T.Icon} grad={T.grad} title={L.title} sub={L.sub}
        kpis={<>
          <Kpi label={L.count} value={String(r.allCount)} bar="border-s-slate-500" />
          <Kpi label={L.debtTotal} value={m(r.totalDebt)} bar={BAR} tone="text-red-700" />
          <Kpi label={L.withDebt} value={String(r.debtCount)} bar="border-s-amber-500" href={`${base(kind)}?debt=1`} />
        </>}>
        {order && <Link href="/achats/commandes" className={btn}><ClipboardList className="size-4" aria-hidden />{t.purchases.orders}</Link>}
        <Link href={`/reglements?kind=${kind}`} className={btn}><Wallet className="size-4" aria-hidden />{t.parties.payments.title}</Link>
        <Link href={`/echeances?kind=${kind}`} className={btn}><CalendarClock className="size-4" aria-hidden />{t.dues.title}</Link>
        <Link href={`/import?type=${kind === "client" ? "clients" : "suppliers"}`} className={btn}><FileUp className="size-4" aria-hidden />{t.importer.button}</Link>
        <Link href={`${base(kind)}/new`} className={`inline-flex h-10 items-center gap-2 rounded-lg bg-gradient-to-b ${T.grad} px-4 text-sm font-semibold text-white shadow hover:shadow-md`}>
          <Plus className="size-4" aria-hidden />{L.new}
        </Link>
      </ListHead>

      <section className="card flex min-h-0 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/60 px-3 py-2">
          <nav className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm font-semibold">
            <Link href={`${base(kind)}?${new URLSearchParams(q)}`} className={`rounded-md px-3 py-1.5 ${sp.debt !== "1" ? T.ring : "text-slate-600 hover:bg-slate-50"}`}>{t.parties.all}</Link>
            <Link href={`${base(kind)}?${new URLSearchParams({ ...q, debt: "1" })}`} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 ${sp.debt === "1" ? T.ring : "text-slate-600 hover:bg-slate-50"}`}>{L.onlyDebt}
              <span className={`rounded-full px-1.5 text-xs ${sp.debt === "1" ? "bg-white/25" : "bg-amber-100 text-amber-900"}`}>{r.debtCount}</span></Link>
          </nav>
          <form className="ms-auto flex min-w-0 flex-[1_1_420px] gap-2" role="search">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input name="q" defaultValue={sp.q} placeholder={t.parties.searchPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
            </div>
            {sp.debt === "1" && <input type="hidden" name="debt" value="1" />}
            <select name="activity" defaultValue={sp.activity ?? ""} aria-label={t.parties.col.activity} className="input h-9 w-auto max-w-48 text-sm">
              <option value="">{t.parties.col.activity} : {t.parties.all}</option>{activities.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <button className="btn btn-primary h-9 px-4">{t.common.search}</button>
          </form>
        </div>

        {r.rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-slate-500">
            <T.Icon className="size-12 text-slate-300" strokeWidth={1.4} aria-hidden />
            <p>{sp.q || sp.debt ? t.common.noResult : L.empty}</p>
          </div>
        ) : (
          <div className="max-h-[calc(100dvh-17rem)] min-h-64 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[0.6875rem] uppercase tracking-wide text-slate-600 shadow-[0_1px_0_#e2e8f0]">
                <tr>
                  <th className="px-3 py-2.5 text-start font-semibold">{t.parties.col.name}</th>
                  <th className="px-3 py-2.5 text-start font-semibold">{t.parties.col.phone}</th>
                  <th className="hidden px-3 py-2.5 text-start font-semibold lg:table-cell">{t.parties.col.address}</th>
                  <th className="hidden px-3 py-2.5 text-start font-semibold xl:table-cell">{t.parties.col.createdBy}</th>
                  <th className="hidden px-3 py-2.5 text-start font-semibold xl:table-cell">{t.parties.col.updatedBy}</th>
                  <th className="px-3 py-2.5 text-end font-semibold">{t.parties.col.balance}</th>
                  {order && <th className="w-px"><span className="sr-only">{t.common.actions}</span></th>}
                </tr>
              </thead>
              <tbody>
                {r.rows.map((p) => (
                  <PartyRow key={p.id} kind={kind} id={p.id} name={p.name} className={`border-b border-slate-100 even:bg-slate-50/50 hover:bg-blue-50/60 ${!p.active ? "opacity-60" : ""}`}>
                    <td className="px-3 py-1.5">
                      <Link href={`${base(kind)}/${p.id}`} className="flex items-center gap-2.5 hover:text-brand-700">
                        <span className={`grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br ${T.grad} text-[0.6875rem] font-bold text-white`}>{initials(p.name)}</span>
                        <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span>
                          <span className="block truncate text-xs text-slate-500">{p.code}{p.activity && ` · ${p.activity}`}{!p.active && ` · ${t.parties.inactive}`}</span></span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5">{p.phone ? <a href={`tel:${p.phone}`} dir="ltr" className="inline-flex items-center gap-1.5 text-slate-600 hover:underline"><Phone className="size-3.5" aria-hidden />{p.phone}</a> : <span className="text-slate-300">—</span>}</td>
                    <td className="hidden max-w-72 truncate px-3 py-1.5 text-slate-600 lg:table-cell">{p.address || <span className="text-slate-300">—</span>}</td>
                    <td className="hidden px-3 py-1.5 text-slate-500 xl:table-cell">{p.createdBy || "—"}</td>
                    <td className="hidden px-3 py-1.5 text-slate-500 xl:table-cell">{p.updatedBy || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-end">
                      <span className={`inline-block rounded-md px-2 py-0.5 font-bold tabular-nums ${p.balance > 0 ? "bg-red-50 text-red-700" : "text-emerald-700"}`}>{m(p.balance)}</span>
                    </td>
                    {order && <td className="whitespace-nowrap px-3 py-1.5 text-end">
                      {p.active && <Link href={`/achats/commandes/new?supplier=${p.id}`} aria-label={`${t.purchases.orderFrom} : ${p.name}`} className="btn h-8 text-xs"><ClipboardList className="size-3.5 text-violet-600" aria-hidden />{t.purchases.orderFrom}</Link>}
                    </td>}
                  </PartyRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 ps-3">
          <span className="text-sm font-bold">{t.parties.col.sum} : <span className="tabular-nums" dir="ltr">{m(r.sumBalance)}</span></span>
          <div className="min-w-0 flex-1 [&>div]:border-0"><Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, debt: sp.debt, activity: sp.activity })} /></div>
        </div>
      </section>
    </main>
  );
}

export async function PartyFormView({ kind, id }: { kind: PartyKind; id: string | null }) {
  const { t } = await getDict();
  const [party, priceTypes] = await Promise.all([id ? getParty(kind, id) : null, listPriceTypes()]);
  if (id && !party) notFound();
  const L = t.parties[kind];
  return (
    <main className="flex min-h-[calc(100dvh-4rem)] flex-col gap-3 bg-slate-100 p-3 lg:p-5">
      <ListHead icon={THEME[kind].Icon} grad={THEME[kind].grad} title={party ? party.name : L.new} sub={party ? t.common.edit : L.sub}>
        <Link href={party ? `${base(kind)}/${party.id}` : base(kind)} className="btn h-10 text-sm"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.parties.back}</Link>
      </ListHead>
      <PartyForm t={t} kind={kind} party={party} priceTypes={priceTypes} />
    </main>
  );
}

export async function PartyDetailView({ kind, id, saved }: { kind: PartyKind; id: string; saved: boolean }) {
  const { lang, t } = await getDict();
  const party = await getParty(kind, id);
  if (!party) notFound();
  const [ledger, settings] = await Promise.all([partyLedger(kind, id), getSettings()]);
  const L = t.parties[kind];
  const T = THEME[kind];
  const m = (v: number) => formatMoney(v, lang);
  const order = party.active && await canOrder(kind);
  const docHref = (type: string, did?: string) => (did ? (type === "purchase" ? `/achats/${did}` : `/ventes/${did}`) : undefined);

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={base(kind)} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-700"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{L.title}</Link>
        <div className="flex gap-2">
          {order && <Link href={`/achats/commandes/new?supplier=${id}`} className="btn h-10"><ClipboardList className="size-4 text-violet-600" aria-hidden />{t.purchases.orderFrom}</Link>}
          <Link href={`${base(kind)}/${id}/edit`} className="btn h-10"><Pencil className="size-4" aria-hidden />{t.common.edit}</Link>
        </div>
      </div>
      {saved && <Notice kind="ok">{t.common.saved}</Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_360px]">
        {/* Profil */}
        <section className="card overflow-hidden">
          <div className={`flex flex-col items-center gap-2 bg-gradient-to-br ${T.grad} px-5 pb-5 pt-6 text-center text-white`}>
            <span className="grid size-20 place-items-center rounded-full bg-white/20 text-2xl font-extrabold ring-4 ring-white/30">{initials(party.name)}</span>
            <h1 className="text-xl font-bold">{party.name}</h1>
            <span className="text-sm text-white/80">{party.code}{party.activity && ` · ${party.activity}`}</span>
          </div>
          <div className={`flex flex-col items-center border-b border-slate-100 py-4 ${party.balance > 0 ? "bg-red-50" : "bg-emerald-50"}`}>
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{L.balance}</span>
            <span className={`text-3xl font-extrabold tabular-nums ${party.balance > 0 ? "text-red-700" : "text-emerald-700"}`}>{m(party.balance)}</span>
          </div>
          {party.loyalty && (
            <div className="flex flex-col gap-2 border-b border-slate-100 bg-amber-50 p-4 text-sm">
              <span className="font-bold text-amber-900">{t.parties.loyalty}</span>
              {settings.loyaltyThreshold > 0 && <>
                <div className="flex justify-between"><span className="text-slate-600">{t.parties.loyaltyProgress}</span><span className="tabular-nums">{m(party.loyaltyProgress)} / {m(settings.loyaltyThreshold)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-amber-100"><div className="h-full bg-amber-500" style={{ width: `${Math.min(100, (party.loyaltyProgress / settings.loyaltyThreshold) * 100)}%` }} /></div>
              </>}
              <div className="flex justify-between font-semibold"><span>{t.parties.loyaltyAvailable}</span><span className="tabular-nums">{m(party.loyaltyAvailable)}</span></div>
              {party.loyaltyAvailable > 0 && <RedeemLoyalty partyId={party.id} label={t.parties.loyaltyRedeem} confirm={t.parties.loyaltyConfirm} />}
              {settings.loyaltyThreshold === 0 && <span className="text-xs text-slate-500">{t.parties.loyaltyOff}</span>}
            </div>
          )}
          <ul className="flex flex-col gap-1 p-4 text-sm">
            <Line icon={Phone} v={party.phone} href={party.phone ? `tel:${party.phone}` : undefined} ltr />
            <Line icon={Mail} v={party.email} href={party.email ? `mailto:${party.email}` : undefined} ltr />
            <Line icon={MapPin} v={party.address} />
            <Line icon={Building2} v={party.taxIds} />
            {party.notes && <Line icon={UserRound} v={party.notes} />}
          </ul>
        </section>

        {/* Relevé */}
        <section className="card flex min-w-0 flex-col overflow-hidden lg:max-h-[calc(100vh-15rem)]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 className="text-lg font-bold">{t.parties.ledger}</h2>
            <span className="text-sm text-slate-500">{ledger.length}</span>
          </div>
          {ledger.length === 0 ? <p className="py-14 text-center text-slate-500">{t.common.empty}</p> : (
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-start font-semibold">{t.common.details}</th>
                    <th className="px-4 py-2.5 text-end font-semibold">{t.parties.debit}</th>
                    <th className="px-4 py-2.5 text-end font-semibold">{t.parties.credit}</th>
                    <th className="px-4 py-2.5 text-end font-semibold">{t.parties.runBalance}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...ledger].reverse().map((r, i) => {
                    const href = docHref(r.type, r.id);
                    return (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <span className="flex items-center gap-2">
                            <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${r.type === "payment" ? "bg-emerald-100 text-emerald-700" : r.type === "cancel" ? "bg-slate-100 text-slate-600" : T.soft}`}>{t.parties.types[r.type]}</span>
                            {href ? <Link href={href} className="font-medium text-brand-700 hover:underline">{r.number}</Link> : <span className="font-medium">{r.number}</span>}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">{dateFmt(r.date, lang)}{r.note && ` · ${r.note}`}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-end tabular-nums">{r.debit ? m(r.debit) : ""}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-end tabular-nums text-emerald-700">{r.credit ? m(r.credit) : ""}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-end font-bold tabular-nums">{m(r.balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Versement */}
        <div className="lg:col-span-2 xl:col-span-1"><PaymentForm t={t} kind={kind} partyId={id} today={todayStr()} /></div>
      </div>
    </main>
  );
}

function Line({ icon: Icon, v, href, ltr }: { icon: LucideIcon; v: string; href?: string; ltr?: boolean }) {
  const content = <><Icon className="size-4 shrink-0 text-slate-400" aria-hidden /><span dir={ltr ? "ltr" : undefined} className={v ? "" : "text-slate-400"}>{v || "—"}</span></>;
  return <li>{href ? <a href={href} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">{content}</a> : <div className="flex items-center gap-3 px-2 py-2">{content}</div>}</li>;
}
