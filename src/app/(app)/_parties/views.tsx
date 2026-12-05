import { CalendarClock, ArrowLeft, Building2, FileUp, Mail, MapPin, Pencil, Phone, Plus, Receipt, Search, Truck, UserRound, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, Pager, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { formatMoney } from "@/lib/money";
import { getParty, listActivities, listParties, partyLedger, type PartyKind } from "@/lib/parties";
import { listPriceTypes } from "@/lib/priceTypes";
import { getSettings } from "@/lib/settings";
import { PartyForm } from "./PartyForm";
import { RedeemLoyalty } from "./RedeemLoyalty";
import { PaymentForm } from "./PaymentForm";

const base = (k: PartyKind) => (k === "client" ? "/clients" : "/fournisseurs");
/** Chaque module a sa couleur : rose pour les clients, orange pour les fournisseurs. */
const THEME = {
  client: { grad: "from-rose-500 to-red-600", soft: "bg-rose-50 text-rose-700", ring: "border-rose-600 bg-rose-600 text-white", Icon: Users },
  supplier: { grad: "from-orange-400 to-orange-600", soft: "bg-orange-50 text-orange-700", ring: "border-orange-600 bg-orange-600 text-white", Icon: Truck },
} as const;
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

function Header({ kind, title, sub, children }: { kind: PartyKind; title: string; sub: string; children?: React.ReactNode }) {
  const T = THEME[kind];
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-start gap-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b ${T.grad} text-white shadow-md`}><T.Icon className="size-8" aria-hidden /></span>
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-1 text-slate-500">{sub}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  );
}

export async function PartyListView({ kind, sp }: { kind: PartyKind; sp: { q?: string; debt?: string; page?: string; activity?: string } }) {
  const { lang, t } = await getDict();
  const L = t.parties[kind];
  const T = THEME[kind];
  const [r, activities] = await Promise.all([listParties(kind, { q: sp.q, debt: sp.debt === "1", activity: sp.activity, page: Number(sp.page) || 1 }), listActivities(kind)]);
  const m = (v: number) => formatMoney(v, lang);
  const pill = (on: boolean) => `inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${on ? T.ring : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`;
  const q: Record<string, string> = sp.q ? { q: sp.q } : {};

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <Header kind={kind} title={L.title} sub={L.sub}>
        <Link href={`/reglements?kind=${kind}`} className="btn h-12"><Wallet className="size-4" aria-hidden />{t.parties.payments.title}</Link>
        <Link href={`/echeances?kind=${kind}`} className="btn h-12"><CalendarClock className="size-4" aria-hidden />{t.dues.title}</Link>
        <Link href={`/import?type=${kind === "client" ? "clients" : "suppliers"}`} className="btn h-12"><FileUp className="size-4" aria-hidden />{t.importer.button}</Link>
        <Link href={`${base(kind)}/new`} className={`inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b ${T.grad} px-5 font-semibold text-white shadow-md transition hover:shadow-lg`}>
          <Plus className="size-5" aria-hidden />{L.new}
        </Link>
      </Header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Tile icon={T.Icon} grad="from-slate-600 to-slate-800" label={L.count} value={String(r.allCount)} />
        <Tile icon={Wallet} grad={T.grad} label={L.debtTotal} value={m(r.totalDebt)} />
        <Tile icon={Receipt} grad="from-amber-400 to-amber-600" label={L.withDebt} value={String(r.debtCount)} href={`${base(kind)}?debt=1`} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form className="flex min-w-0 flex-[1_1_320px] gap-2" role="search">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={sp.q} placeholder={t.parties.searchPh} aria-label={t.common.search} className="input h-9 ps-8 text-sm" />
          </div>
          {sp.debt === "1" && <input type="hidden" name="debt" value="1" />}
          <select name="activity" defaultValue={sp.activity ?? ""} aria-label={t.parties.col.activity} className="input h-9 w-auto text-sm max-w-56">
            <option value="">{t.parties.col.activity} : {t.parties.all}</option>{activities.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          <button className="btn btn-primary h-9 px-4">{t.common.search}</button>
        </form>
        <nav className="flex gap-2">
          <Link href={`${base(kind)}?${new URLSearchParams(q)}`} className={pill(sp.debt !== "1")}>{t.parties.all}</Link>
          <Link href={`${base(kind)}?${new URLSearchParams({ ...q, debt: "1" })}`} className={pill(sp.debt === "1")}>{L.onlyDebt}
            <span className={`rounded-full px-1.5 text-xs ${sp.debt === "1" ? "bg-white/25" : "bg-amber-100 text-amber-900"}`}>{r.debtCount}</span></Link>
        </nav>
      </div>

      {r.rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-16 text-slate-500">
          <T.Icon className="size-12 text-slate-300" strokeWidth={1.4} aria-hidden />
          <p>{sp.q || sp.debt ? t.common.noResult : L.empty}</p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">{t.parties.col.name}</th>
                <th className="px-4 py-3 text-end font-semibold">{t.parties.col.balance}</th>
                <th className="hidden px-4 py-3 text-start font-semibold lg:table-cell">{t.parties.col.address}</th>
                <th className="px-4 py-3 text-start font-semibold">{t.parties.col.phone}</th>
                <th className="hidden px-4 py-3 text-start font-semibold md:table-cell">{t.parties.col.createdBy}</th>
                <th className="hidden px-4 py-3 text-start font-semibold md:table-cell">{t.parties.col.updatedBy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {r.rows.map((p) => (
                <tr key={p.id} className={`hover:bg-slate-50 ${!p.active ? "opacity-60" : ""}`}>
                  <td className="px-4 py-2.5">
                    <Link href={`${base(kind)}/${p.id}`} className="flex items-center gap-3 hover:text-brand-700">
                      <span className={`grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${T.grad} text-xs font-bold text-white`}>{initials(p.name)}</span>
                      <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span>
                        <span className="block truncate text-xs text-slate-500">{p.code}{p.activity && ` · ${p.activity}`}{!p.active && ` · ${t.parties.inactive}`}</span></span>
                    </Link>
                  </td>
                  <td className={`whitespace-nowrap px-4 py-2.5 text-end font-bold tabular-nums ${p.balance > 0 ? "text-red-700" : "text-emerald-700"}`}>{m(p.balance)}</td>
                  <td className="hidden max-w-64 truncate px-4 py-2.5 text-slate-600 lg:table-cell">{p.address}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{p.phone ? <a href={`tel:${p.phone}`} dir="ltr" className="inline-flex items-center gap-1.5 text-slate-600 hover:underline"><Phone className="size-3.5" aria-hidden />{p.phone}</a> : "—"}</td>
                  <td className="hidden px-4 py-2.5 text-slate-600 md:table-cell">{p.createdBy || "—"}</td>
                  <td className="hidden px-4 py-2.5 text-slate-600 md:table-cell">{p.updatedBy || "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold">
              <tr><td className="px-4 py-3">{t.parties.col.sum}</td><td className="px-4 py-3 text-end tabular-nums">{m(r.sumBalance)}</td><td colSpan={4} /></tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="card overflow-hidden"><Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ q: sp.q, debt: sp.debt, activity: sp.activity })} /></div>
    </main>
  );
}

export async function PartyFormView({ kind, id }: { kind: PartyKind; id: string | null }) {
  const { t } = await getDict();
  const [party, priceTypes] = await Promise.all([id ? getParty(kind, id) : null, listPriceTypes()]);
  if (id && !party) notFound();
  const L = t.parties[kind];
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <Header kind={kind} title={party ? party.name : L.new} sub={party ? t.common.edit : L.sub}>
        <Link href={party ? `${base(kind)}/${party.id}` : base(kind)} className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.parties.back}</Link>
      </Header>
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
  const docHref = (type: string, did?: string) => (did ? (type === "purchase" ? `/achats/${did}` : `/ventes/${did}`) : undefined);

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={base(kind)} className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-700"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{L.title}</Link>
        <Link href={`${base(kind)}/${id}/edit`} className="btn h-10"><Pencil className="size-4" aria-hidden />{t.common.edit}</Link>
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

function Tile({ icon: Icon, grad, label, value, href }: { icon: LucideIcon; grad: string; label: string; value: string; href?: string }) {
  const body = (
    <div className={`flex items-center gap-4 rounded-xl bg-gradient-to-br ${grad} p-4 text-white shadow-md transition ${href ? "hover:-translate-y-0.5 hover:shadow-lg" : ""}`}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/20"><Icon className="size-6" aria-hidden /></span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white/85">{label}</span>
        <span className="block truncate text-2xl font-extrabold tabular-nums">{value}</span>
      </span>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Line({ icon: Icon, v, href, ltr }: { icon: LucideIcon; v: string; href?: string; ltr?: boolean }) {
  const content = <><Icon className="size-4 shrink-0 text-slate-400" aria-hidden /><span dir={ltr ? "ltr" : undefined} className={v ? "" : "text-slate-400"}>{v || "—"}</span></>;
  return <li>{href ? <a href={href} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">{content}</a> : <div className="flex items-center gap-3 px-2 py-2">{content}</div>}</li>;
}
