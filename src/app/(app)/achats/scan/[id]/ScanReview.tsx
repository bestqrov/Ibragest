"use client";

import { AlertTriangle, Check, CheckCircle2, PackagePlus, Plus, Save, Sparkles, Trash2, TrendingUp, Wallet, X, ZoomIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { lookupProductsAction } from "@/app/(app)/lookup";
import { AppDialog } from "@/components/AppDialog";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Field, Notice } from "@/components/ui";
import { fmt, type Dict, type Lang } from "@/i18n/dictionaries";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { PAY_METHODS } from "@/lib/payMethods";
import { VAT_RATES, purchaseTotals } from "@/lib/purchaseCalc";
import { lineTotal } from "@/lib/saleCalc";
import { aiPerPage, type AiId } from "@/lib/aiProviders";
import { scanLine, type ScanLineState } from "@/lib/scanCalc";
import type { ScanDraft, ScanView } from "@/lib/scans";
import { NewProduct } from "../../../caisse/NewProduct";
import { aiReadAction, confirmScanAction, duplicateInvoiceAction, rematchAction, saveScanAction } from "../actions";

type Row = Omit<ScanView["lines"][number], "product"> & { id: number; product: LiteProduct | null };
let rowId = 0;
const toRows = (ls: ScanView["lines"]): Row[] => ls.map((l) => ({ ...l, id: ++rowId }));
const BAR: Record<ScanLineState, string> = { ok: "border-s-green-500", check: "border-s-amber-500 bg-amber-50/60", new: "border-s-red-500 bg-red-50/60" };
const TAG: Record<ScanLineState, string> = { ok: "bg-green-100 text-green-800", check: "bg-amber-100 text-amber-900", new: "bg-red-100 text-red-800" };

type ActiveAi = { id: AiId; name: string; model: string };

export function ScanReview({ t, lang, scan, today, suppliers, families, isAdmin, canAddProduct, showCost, ai }: {
  t: Dict; lang: Lang; scan: ScanView; today: string; suppliers: { id: string; name: string; code: string }[]; families: string[];
  isAdmin: boolean; canAddProduct: boolean; showCost: boolean; ai: ActiveAi | null;
}) {
  const s = t.purchases.scan, a = t.purchases;
  const free = ai !== null && aiPerPage(ai.id, ai.model) === 0;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => toRows(scan.lines));
  const [h, setH] = useState({ supplierId: scan.supplierId, invoice: scan.invoice, date: scan.date || today, vatRate: scan.vatRate, priceMode: scan.priceMode });
  const [doc, setDoc] = useState({ ht: scan.docHT, ttc: scan.docTTC, aiCost: scan.aiCost });
  const [paid, setPaid] = useState("");
  const [method, setMethod] = useState("cash");
  const [page, setPage] = useState(0);
  const [big, setBig] = useState(false);
  const [edit, setEdit] = useState<number | null>(null); // ligne dont on cherche l'article
  const [create, setCreate] = useState<Row | null>(null);
  const [dlg, setDlg] = useState<"ai" | "confirm" | null>(null);
  const [dup, setDup] = useState<{ id: string; number: string } | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(scan.status === "pending" && !scan.lines.length ? { kind: "err", text: s.err.nothing } : null);
  const [aiBusy, setAiBusy] = useState(false);
  const [pending, start] = useTransition();
  const busy = pending || aiBusy, locked = scan.status !== "pending";
  const m = (v: number) => formatMoney(v, lang);
  const errText = (k = "server") => (s.err as Record<string, string>)[k] ?? (a.err as Record<string, string>)[k] ?? s.err.server;

  // Facture déjà enregistrée ?
  useEffect(() => {
    if (locked || !h.supplierId || !h.invoice.trim()) return setDup(null);
    let off = false;
    const id = setTimeout(() => duplicateInvoiceAction(h.supplierId, h.invoice).then((d) => { if (!off) setDup(d); }).catch(() => {}), 400);
    return () => { off = true; clearTimeout(id); };
  }, [h.supplierId, h.invoice, locked]);

  const set = (id: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const calc = rows.map((r) => scanLine(r, h.priceMode, h.vatRate));
  const lineHT = calc.map((c) => (c ? lineTotal({ quantity: c.quantity, unitPrice: c.unitCost }) : null));
  const tt = purchaseTotals(lineHT.reduce<number>((x, v) => x + (v ?? 0), 0), h.vatRate, 0);
  // Comparaison avec le total imprimé ; quelques centimes d'arrondi par ligne sont normaux
  const printed = doc.ttc !== null && (h.priceMode === "ttc" || doc.ht === null) ? { v: doc.ttc, mine: tt.ttc, k: s.ttc } : doc.ht !== null ? { v: doc.ht, mine: tt.ht, k: s.ht } : null;
  const gap = printed ? printed.mine - printed.v : 0, bad = printed !== null && Math.abs(gap) > 5 + rows.length * 3;
  const todo = rows.filter((r) => r.state !== "ok").length;
  const paidC = paid.trim() === "" ? null : parseMoney(paid);

  const changeSupplier = (supplierId: string) => {
    setH({ ...h, supplierId });
    const open = rows.filter((r) => r.state !== "ok" && r.text);
    if (!supplierId || !open.length) return;
    start(async () => {
      const f = await rematchAction(supplierId, open.map(({ ref, text }) => ({ ref, text }))).catch(() => null);
      if (f) setRows((rs) => rs.map((r) => { const i = open.findIndex((o) => o.id === r.id), x = f[i]; return x?.product && r.state !== "ok" ? { ...r, product: x.product, state: x.state, pack: x.pack } : r; }));
    });
  };
  const draft = (): ScanDraft => ({ ...h, lines: rows.map(({ ref, text, qty, price, pack, sell, ok, state, product }) => ({ ref, text, qty, price, pack, sell, ok, state, productId: product?.productId ?? null })) });

  const save = () => { setMsg(null); start(async () => {
    const r = await saveScanAction(scan.id, draft()).catch(() => ({ error: "server" as const }));
    setMsg("error" in r ? { kind: "err", text: errText(r.error) } : { kind: "ok", text: s.saved });
  }); };
  const askConfirm = () => {
    setMsg(null);
    const e = !rows.length ? a.err.empty : todo ? s.err.unmatched : calc.some((c) => !c) || rows.some((r) => r.sell.trim() && parseMoney(r.sell) === null) ? a.err.invalidLine
      : paid.trim() === "" ? s.err.paidMissing : paidC === null ? a.err.invalidPayment : paidC < tt.total && !h.supplierId ? a.err.supplierRequired : "";
    if (e) return setMsg({ kind: "err", text: e });
    setDlg("confirm");
  };
  const confirm = () => start(async () => {
    const r = await confirmScanAction(scan.id, draft(), { paid: paidC ?? 0, method }).catch(() => ({ error: "server" as const }));
    setDlg(null);
    if ("error" in r) return setMsg({ kind: "err", text: errText(r.error) });
    router.push(`/achats/${r.id}?created=1`);
  });
  const runAi = async () => {
    setDlg(null); setMsg(null); setAiBusy(true);
    const r = await aiReadAction(scan.id).catch(() => ({ error: "server" as const }));
    setAiBusy(false);
    if ("error" in r && r.error) {
      const cost = "cost" in r && r.cost ? r.cost : 0;
      if (cost) setDoc((d) => ({ ...d, aiCost: d.aiCost + cost }));
      return setMsg({ kind: "err", text: errText(r.error) + (cost ? ` ${fmt(s.err.charged, { p: m(cost) })}` : "") });
    }
    if (!("scan" in r) || !r.scan) return setMsg({ kind: "err", text: s.err.server });
    const n = r.scan;
    setRows(toRows(n.lines)); setEdit(null);
    setH({ supplierId: n.supplierId || h.supplierId, invoice: n.invoice || h.invoice, date: n.date || h.date, vatRate: n.vatRate, priceMode: n.priceMode });
    setDoc({ ht: n.docHT, ttc: n.docTTC, aiCost: n.aiCost });
    const done = !r.cost ? s.ai.doneFree : fmt(s.ai.done, { p: m(r.cost) });
    setMsg(r.missing ? { kind: "err", text: `${done} ${fmt(s.ai.missing, { n: String(r.missing) })}` } : { kind: "ok", text: done });
  };

  const src = (n: number) => `/achats/scan/image/${scan.id}/${n}`;
  const small = "input h-9 px-2 text-end tabular-nums";

  if (locked) return (
    <div className="flex flex-col gap-4">
      <Notice kind="ok">{s.already} {scan.purchaseId && <Link href={`/achats/${scan.purchaseId}`} className="font-semibold underline">{s.openPurchase}</Link>}</Notice>
      <div className="flex flex-wrap gap-4">{Array.from({ length: scan.pages }, (_, n) => (
        // eslint-disable-next-line @next/next/no-img-element
        <a key={n} href={src(n)} target="_blank" rel="noreferrer"><img src={src(n)} alt={fmt(s.page, { n: String(n + 1) })} className="max-h-[75vh] rounded-lg border border-slate-200 shadow" /></a>))}
      </div>
    </div>
  );

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(17rem,26rem)_minmax(0,1fr)]">
      {/* Image du document */}
      <section className="card flex flex-col gap-2 p-2 xl:sticky xl:top-4">
        <button type="button" onClick={() => setBig(true)} aria-label={s.zoom} title={s.zoom} className="group relative overflow-auto rounded-lg bg-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(page)} alt={fmt(s.page, { n: String(page + 1) })} className="mx-auto max-h-[38vh] xl:max-h-[68vh]" />
          <span className="absolute end-2 top-2 grid size-9 place-items-center rounded-lg bg-slate-900/70 text-white"><ZoomIn className="size-5" aria-hidden /></span>
        </button>
        {scan.pages > 1 && <div className="flex flex-wrap gap-1.5">{Array.from({ length: scan.pages }, (_, n) => (
          <button key={n} type="button" onClick={() => setPage(n)} aria-pressed={n === page} className={`btn h-9 px-3 ${n === page ? "border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-600" : ""}`}>{fmt(s.page, { n: String(n + 1) })}</button>))}
        </div>}
        <button type="button" onClick={() => setDlg("ai")} disabled={busy} className="btn h-10 border-violet-300 bg-violet-50 font-semibold text-violet-800 hover:bg-violet-100">
          <Sparkles className={`size-4 ${aiBusy ? "animate-pulse" : ""}`} aria-hidden />{s.ai.button}<span className="rounded-full bg-violet-200 px-2 py-0.5 text-xs">{free ? s.ai.freeTag : s.ai.paidTag}</span>
        </button>
        {doc.aiCost > 0 && <p className="text-center text-xs text-slate-500">{fmt(s.ai.spent, { p: m(doc.aiCost) })}</p>}
      </section>

      <div className="flex min-w-0 flex-col gap-3">
        {aiBusy && <Notice kind="info">{s.ai.running}</Notice>}
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {dup && <p role="alert" className="flex items-center gap-2 rounded-lg bg-amber-100 px-4 py-2.5 text-sm font-semibold text-amber-900"><AlertTriangle className="size-5 shrink-0" aria-hidden /><Link href={`/achats/${dup.id}`} target="_blank" className="underline">{fmt(s.duplicate, { i: h.invoice, n: dup.number })}</Link></p>}

        <section className="card grid grid-cols-2 gap-3 p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_9.5rem_5.5rem_7rem]">
          <div className="col-span-2 md:col-span-1"><Field label={s.supplier}>
            <select value={h.supplierId} onChange={(e) => changeSupplier(e.target.value)} disabled={busy} className={`input h-10 ${h.supplierId ? "" : "border-amber-500"}`}>
              <option value="">{s.choose}</option>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}
            </select>
          </Field></div>
          <Field label={s.invoice}><input value={h.invoice} maxLength={40} onChange={(e) => setH({ ...h, invoice: e.target.value })} dir="ltr" className="input h-10" /></Field>
          <Field label={s.date}><input type="date" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} className="input h-10 px-2" /></Field>
          <Field label={s.vat}><select value={h.vatRate} onChange={(e) => setH({ ...h, vatRate: Number(e.target.value) })} className="input h-10 px-2">{VAT_RATES.map((v) => <option key={v} value={v}>{v} %</option>)}</select></Field>
          <Field label={s.prices}><select value={h.priceMode} onChange={(e) => setH({ ...h, priceMode: e.target.value as "ht" | "ttc" })} className="input h-10 px-2"><option value="ht">{s.ht}</option><option value="ttc">{s.ttc}</option></select></Field>
        </section>

        <section className={`card min-w-0 ${aiBusy ? "pointer-events-none opacity-50" : ""}`}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 px-3 py-2 text-xs text-slate-600">
            {(["ok", "check", "new"] as const).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={`rounded-full px-2 py-0.5 font-bold tabular-nums ${TAG[k]}`}>{rows.filter((r) => r.state === k).length}</span>{s.legend[k]}</span>)}
          </div>
          <div className="max-h-[52vh] min-h-64 overflow-y-auto">
            {rows.map((r, i) => {
              const c = calc[i], up = r.state === "ok" && r.product && c && r.product.purchasePrice > 0 && c.unitCost > r.product.purchasePrice;
              return (
                <div key={r.id} className={`grid gap-x-3 gap-y-2 border-b border-s-4 border-b-slate-100 px-3 py-2 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_25.5rem] ${BAR[r.state]}`}>
                  <div className="min-w-0 self-center">
                    <span className="block break-words text-slate-700">{r.text || "—"}</span>
                    {r.ref && <span className="block text-xs text-slate-500" dir="ltr">{r.ref}</span>}
                    {!r.ok && r.text && <span className="mt-0.5 flex items-start gap-1 text-xs font-semibold text-amber-800"><AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />{s.badLine}</span>}
                  </div>
                  <div className="min-w-0 self-center">
                    {edit === r.id ? (
                      <div className="flex items-center gap-1"><div className="min-w-0 flex-1"><ProductPicker placeholder={s.search} noResult={s.noResult} autoFocus onPick={(p) => { set(r.id, { product: p, state: "ok" }); setEdit(null); }} /></div>
                        <button type="button" onClick={() => setEdit(null)} aria-label={t.common.cancel} className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-slate-100"><X className="size-4" aria-hidden /></button></div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${TAG[r.state]}`}>{s.state[r.state]}</span>
                        {r.product && <button type="button" onClick={() => setEdit(r.id)} title={s.change} className="min-w-0 break-words text-start font-semibold hover:text-indigo-700 hover:underline">{r.product.name}</button>}
                        {r.state === "check" && <button type="button" onClick={() => set(r.id, { state: "ok" })} className="btn h-8 border-green-600 bg-green-600 px-2.5 text-xs text-white hover:bg-green-700"><Check className="size-4" aria-hidden />{s.accept}</button>}
                        {!r.product && <button type="button" onClick={() => setEdit(r.id)} className="btn h-8 px-2.5 text-xs">{s.search}</button>}
                        {r.state !== "ok" && canAddProduct && <button type="button" onClick={() => setCreate(r)} className="btn h-8 px-2.5 text-xs"><PackagePlus className="size-4 text-indigo-600" aria-hidden />{s.create}</button>}
                        {up && <span title={fmt(s.priceUp, { p: m(r.product!.purchasePrice) })} className="flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800"><TrendingUp className="size-3.5" aria-hidden />{fmt(s.priceUp, { p: m(r.product!.purchasePrice) })}</span>}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-[1fr_.9fr_1.3fr_1.3fr_1.4fr_2rem] lg:grid-cols-[3.6rem_3.4rem_5rem_5rem_minmax(0,1fr)_2rem] items-end gap-1.5">
                    {([["qty", s.col.qty, ""], ["pack", s.col.pack, s.packHint], ["price", `${s.col.price} ${s[h.priceMode]}`, ""], ["sell", s.col.sell, r.product ? centsToInput(r.product.sellingPrice) : ""]] as const).map(([k, label, hint]) => (
                      <label key={k} className="min-w-0" title={k === "pack" ? hint : label}><span className="block truncate text-[0.6875rem] text-slate-500">{label}</span>
                        <input value={r[k]} maxLength={12} onChange={(e) => set(r.id, { [k]: e.target.value, ...(k === "qty" || k === "price" ? { ok: true } : {}) })} placeholder={k === "sell" ? hint : ""} inputMode="decimal" dir="ltr" aria-invalid={k !== "sell" && !c} className={`${small} ${!c && k !== "sell" && k !== "pack" && !r[k].trim() ? "border-red-400" : ""}`} /></label>
                    ))}
                    <span className="min-w-0 text-end"><span className="block truncate text-[0.6875rem] text-slate-500">{s.col.total}</span><span className="block h-9 truncate pt-2 font-bold tabular-nums" dir="ltr">{lineHT[i] === null ? "—" : centsToInput(lineHT[i])}</span></span>
                    <button type="button" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} aria-label={s.remove} title={s.remove} className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" aria-hidden /></button>
                  </div>
                </div>
              );
            })}
            <button type="button" className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
              onClick={() => { const id = ++rowId; setRows([...rows, { id, ref: "", text: "", qty: "1", price: "", pack: "1", sell: "", ok: false, product: null, state: "new" }]); setEdit(id); }}><Plus className="size-4" aria-hidden />{s.addLine}</button>
          </div>
        </section>

        <div className="grid gap-3 lg:grid-cols-2">
          <section className="card flex flex-col gap-1.5 p-3 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">{s.sumHT}</span><span className="tabular-nums">{m(tt.ht)}</span></div>
            <div className="flex justify-between text-base font-bold"><span>{s.sumTTC}</span><span className="tabular-nums">{m(tt.ttc)}</span></div>
            {printed && <div className="flex justify-between"><span className="text-slate-500">{s.docTotal} ({printed.k})</span><span className="tabular-nums">{m(printed.v)}</span></div>}
            <p className={`mt-auto flex items-center gap-2 rounded-lg px-3 py-2 font-semibold ${!printed ? "bg-slate-100 text-slate-700" : bad ? "bg-red-50 text-red-800" : "bg-green-50 text-green-800"}`}>
              {printed && !bad ? <CheckCircle2 className="size-5 shrink-0" aria-hidden /> : <AlertTriangle className="size-5 shrink-0" aria-hidden />}{!printed ? s.noDocTotal : bad ? fmt(s.diff, { d: m(gap) }) : s.match}
            </p>
          </section>
          <section className="card flex flex-col gap-2 p-3">
            {isAdmin ? <>
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold"><Wallet className="size-5 text-indigo-600" aria-hidden />{s.payment}
                <button type="button" onClick={() => setPaid("0")} className="btn ms-auto h-8 px-3 text-xs">{s.payNone}</button>
                <button type="button" onClick={() => setPaid(centsToInput(tt.total))} className="btn h-8 px-3 text-xs">{s.payAll}</button></div>
              <div className="grid grid-cols-2 gap-2">
                <input value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={s.paidPh} aria-label={s.paid} inputMode="decimal" dir="ltr" className="input h-10" />
                <select value={method} onChange={(e) => setMethod(e.target.value)} aria-label={s.method} className="input h-10">{PAY_METHODS.map((k) => <option key={k} value={k}>{t.common.methods[k]}</option>)}</select>
              </div>
            </> : <Notice kind="info">{s.adminOnly}</Notice>}
            <div className="mt-auto flex flex-wrap gap-2">
              <button type="button" onClick={save} disabled={busy} className="btn h-12 flex-1"><Save className="size-4" aria-hidden />{s.save}</button>
              {isAdmin && <button type="button" onClick={askConfirm} disabled={busy} className="inline-flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-green-700 px-3 text-sm font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-50"><CheckCircle2 className="size-5" aria-hidden />{s.confirm}</button>}
            </div>
          </section>
        </div>
      </div>

      {big && <Zoom src={src(page)} label={t.common.cancel} onClose={() => setBig(false)} />}
      {create && <NewProduct t={t} term={create.text || create.ref || "?"} families={families} suppliers={suppliers} showCost={showCost} purchase
        preset={{ name: create.text, barcode: /^\d{8,14}$/.test(create.ref) ? create.ref : "", supplierId: h.supplierId, quantity: create.qty || "1", purchasePrice: centsToInput(calc[rows.findIndex((r) => r.id === create.id)]?.unitCost ?? 0) }}
        onClose={() => setCreate(null)}
        onCreated={async (p, qty) => {
          const row = create; setCreate(null);
          const lite = (await lookupProductsAction(p.reference)).find((x) => x.productId === p.productId);
          if (lite) set(row.id, { product: lite, state: "ok", qty: String(qty).replace(".", ",") });
        }} />}
      {dlg === "confirm" && <AppDialog tone="info" title={s.confirmTitle} confirmLabel={s.confirm} cancelLabel={t.common.cancel} busy={pending} onClose={() => setDlg(null)} onConfirm={confirm}
        message={<>{fmt(s.confirmBody, { n: String(rows.length), t: m(tt.total) })}{dup && <p className="mt-2 font-semibold text-red-700">{fmt(s.duplicateWarn, { n: dup.number })}</p>}{bad && <p className="mt-2 font-semibold text-red-700">{s.diffWarn}</p>}</>} />}
      {dlg === "ai" && (ai
        ? <AppDialog tone="info" title={free ? s.ai.titleFree : s.ai.title} confirmLabel={s.ai.run} cancelLabel={t.common.cancel} onClose={() => setDlg(null)} onConfirm={runAi} message={<AiCost t={t} ai={ai} pages={scan.pages} m={m} />} />
        : <AppDialog tone="info" title={s.ai.offTitle} cancelLabel={t.common.cancel} confirmLabel={s.ai.settings} onConfirm={isAdmin ? () => router.push("/parametres?tab=ai") : undefined} onClose={() => setDlg(null)} message={<><p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{s.ai.off}</p></>} />)}
    </div>
  );
}

/** Explication et prix estimé, avant toute dépense. */
function AiCost({ t, ai, pages, m }: { t: Dict; ai: ActiveAi; pages: number; m: (v: number) => string }) {
  const s = t.purchases.scan.ai, cents = aiPerPage(ai.id, ai.model);
  const line = (label: string, n: number, strong = false) => (
    <tr className={strong ? "bg-violet-100 font-bold text-violet-900" : "border-t border-slate-200"}><td className="px-3 py-1.5">{label}</td><td className="px-3 py-1.5 text-end tabular-nums">{fmt(s.about, { p: m(n * (cents ?? 0)) })}</td></tr>
  );
  return (
    <div className="flex flex-col gap-2.5 text-sm">
      <p>{s.intro}</p>
      {!cents ? <p className="rounded-lg bg-violet-100 px-3 py-2 font-semibold text-violet-900">{cents === 0 ? s.priceFree : s.priceUnknown}</p> : <div className="overflow-hidden rounded-lg border border-slate-200"><table className="w-full" aria-label={s.priceTitle}><tbody>{line(fmt(s.thisDoc, { n: String(pages) }), pages, true)}{line(s.perPage, 1)}{line(s.tenPages, 10)}{line(s.hundredPages, 100)}</tbody></table></div>}
      <p className="text-slate-600">{!cents ? s.howUnknown : s.how}</p>
      <p className="text-slate-600">{fmt(s.privacy, { s: ai.name })} {s.replace}</p>
    </div>
  );
}

function Zoom({ src, label, onClose }: { src: string; label: string; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-auto bg-black/80 p-4" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="mx-auto w-full max-w-[100rem] min-w-[60rem]" />
      <button ref={ref} type="button" aria-label={label} className="fixed end-4 top-4 grid size-11 place-items-center rounded-full bg-white text-slate-900 shadow-lg"><X className="size-6" aria-hidden /></button>
    </div>
  );
}
