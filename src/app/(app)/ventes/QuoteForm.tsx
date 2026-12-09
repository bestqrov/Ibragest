"use client";

import { CheckCircle2, PackageSearch, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Field, Notice } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import type { QuoteKind, QuoteView } from "@/lib/quotes";
import { isValidQty, lineTotal } from "@/lib/saleCalc";
import { saveQuoteAction } from "./quoteActions";

type Row = { productId: string; name: string; reference: string; qty: string; price: string; disc: string };

export function QuoteForm({ t, lang, kind, clients, today, quote, vatRate }: { t: Dict; lang: Lang; kind: QuoteKind; vatRate: number; clients: { id: string; name: string; code: string }[]; today: string; quote: QuoteView | null }) {
  const Q = t.quotes;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => quote?.items.map((i) => ({ productId: i.productId, name: i.name, reference: i.reference, qty: String(i.quantity), price: centsToInput(i.unitPrice), disc: i.discount ? centsToInput(i.discount) : "" })) ?? []);
  const [clientId, setClientId] = useState(quote?.clientId ?? "");
  const [freeMode, setFreeMode] = useState(kind === "devis" && !quote?.clientId && Boolean(quote?.clientName || quote?.clientIce || quote?.clientAddress));
  const [free, setFree] = useState({ name: quote?.clientId ? "" : quote?.clientName ?? "", ice: quote?.clientIce ?? "", address: quote?.clientAddress ?? "", phone: quote?.clientPhone ?? "" });
  const [date, setDate] = useState(quote?.date.slice(0, 10) ?? today);
  const [validUntil, setValidUntil] = useState(quote?.validUntil ?? "");
  const [note, setNote] = useState(quote?.note ?? "");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const m = (v: number) => formatMoney(v, lang);

  const add = (p: LiteProduct) => setRows((rs) => {
    const i = rs.findIndex((r) => r.productId === p.productId);
    if (i >= 0) return rs.map((r, j) => (j === i ? { ...r, qty: String(Number(r.qty.replace(",", ".")) + 1 || 1) } : r));
    return [...rs, { productId: p.productId, name: p.name, reference: p.reference, qty: "1", price: centsToInput(p.sellingPrice), disc: "" }];
  });
  const upd = (i: number, k: "qty" | "price" | "disc", v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const parse = (r: Row) => {
    const q = Number(r.qty.replace(",", ".")), p = parseMoney(r.price), d = r.disc.trim() ? parseMoney(r.disc) : 0;
    return isValidQty(q) && p !== null && d !== null ? { productId: r.productId, quantity: q, unitPrice: p, discount: d } : null;
  };
  const total = rows.reduce((s, r) => { const l = parse(r); return l ? s + lineTotal(l) : s; }, 0);
  // Prix saisis TTC (comme à l'impression) : H.T = TTC / (1 + taux)
  const ht = vatRate ? Math.round(total / (1 + vatRate / 100)) : total;
  const totalDisc = rows.reduce((s, r) => { const l = parse(r); return l ? s + (l.discount ?? 0) : s; }, 0);

  const submit = () => {
    setErr("");
    const lines = rows.map(parse);
    if (lines.some((l) => !l)) return setErr(Q.err.invalidLine);
    if (!lines.length) return setErr(Q.err.empty);
    if (kind === "commande" && (freeMode || !clientId)) return setErr(Q.err.clientRequired);
    start(async () => {
      const res = await saveQuoteAction(kind, quote?.id ?? null, { clientId: freeMode ? null : clientId || null, free: freeMode ? free : undefined, date, validUntil, note, lines: lines as NonNullable<(typeof lines)[number]>[] });
      if ("error" in res) return setErr((Q.err as Record<string, string>)[res.error] ?? t.common.serverError);
      router.push(`/ventes/documents/${res.id}`);
    });
  };

  const seg = (on: boolean) => `flex-1 rounded-md px-3 py-1.5 text-sm font-semibold ${on ? "bg-blue-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"}`;
  const P = t.parties;
  return (
    <div className="flex flex-col gap-3">
      {err && <Notice kind="err">{err}</Notice>}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title={Q.client} color="bg-blue-600">
          {kind === "devis" && (
            <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1" role="radiogroup">
              <button type="button" role="radio" aria-checked={!freeMode} className={seg(!freeMode)} onClick={() => setFreeMode(false)}>{Q.regClient}</button>
              <button type="button" role="radio" aria-checked={freeMode} className={seg(freeMode)} onClick={() => setFreeMode(true)}>{Q.freeClient}</button>
            </div>
          )}
          {!freeMode ? (
            <Field label={Q.client}>
              <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
                <option value="">{Q.noClient}</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            </Field>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={Q.clientName} className="sm:col-span-2"><input value={free.name} onChange={(e) => setFree({ ...free, name: e.target.value })} maxLength={150} autoFocus className="input" /></Field>
              <Field label="ICE"><input value={free.ice} onChange={(e) => setFree({ ...free, ice: e.target.value })} maxLength={30} dir="ltr" className="input" /></Field>
              <Field label={P.phone}><input value={free.phone} onChange={(e) => setFree({ ...free, phone: e.target.value })} maxLength={40} type="tel" dir="ltr" className="input" /></Field>
              <Field label={P.address} hint={Q.freeHint} className="sm:col-span-2"><input value={free.address} onChange={(e) => setFree({ ...free, address: e.target.value })} maxLength={300} className="input" /></Field>
            </div>
          )}
        </Panel>

        <Panel title={`${Q.one[kind]}${quote ? ` ${quote.number}` : ""}`} color="bg-red-600">
          {!quote && <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">{Q.numberAuto}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
            {kind === "devis" && <Field label={Q.validUntil}><input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="input" /></Field>}
          </div>
          <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
        </Panel>
      </div>

      <section className="flex min-h-[22rem] flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm">
        <h2 className="flex items-center gap-2 bg-emerald-700 px-4 py-2 font-semibold text-white"><PackageSearch className="size-5" aria-hidden />{Q.lines}
          <span className="ms-auto rounded-full bg-white/20 px-2.5 py-0.5 text-xs">{rows.length}</span></h2>
        <div className="border-b border-slate-200 bg-slate-50 p-3"><ProductPicker placeholder={Q.addPh} onPick={add} noResult={t.common.noResult} /></div>
        {rows.length === 0 ? <p className="flex-1 px-6 py-12 text-center text-slate-500">{Q.empty}</p> : (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[0.6875rem] uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="w-10 px-3 py-2.5 text-start">#</th>
                  <th className="px-3 py-2.5 text-start">{t.common.product}</th>
                  <th className="px-3 py-2.5 text-end">{t.common.quantity}</th>
                  <th className="px-3 py-2.5 text-end">{Q.unitPrice}</th>
                  <th className="px-3 py-2.5 text-end">{Q.discount}</th>
                  <th className="px-3 py-2.5 text-end">{t.common.total}</th><th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const l = parse(r);
                  return (
                    <tr key={r.productId} className="border-b border-slate-100 even:bg-slate-50/50">
                      <td className="px-3 py-1.5 text-slate-400 tabular-nums">{i + 1}</td>
                      <td className="px-3 py-1.5"><span className="font-semibold">{r.name}</span><span className="block text-xs text-slate-500" dir="ltr">{r.reference}</span></td>
                      <td className="px-3 py-1.5 text-end"><input aria-label={t.common.quantity} value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} inputMode="decimal" dir="ltr" className={`input h-9 w-20 text-end ${l ? "" : "border-red-400"}`} /></td>
                      <td className="px-3 py-1.5 text-end"><input aria-label={Q.unitPrice} value={r.price} onChange={(e) => upd(i, "price", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-28 text-end" /></td>
                      <td className="px-3 py-1.5 text-end"><input aria-label={Q.discount} value={r.disc} onChange={(e) => upd(i, "disc", e.target.value)} placeholder="0,00" inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                      <td className="whitespace-nowrap px-3 py-1.5 text-end font-bold tabular-nums">{l ? m(lineTotal(l)) : "—"}</td>
                      <td className="px-2 py-1.5"><button type="button" className="grid size-9 place-items-center rounded-md text-red-600 hover:bg-red-50" aria-label={t.common.remove} title={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="size-4" aria-hidden /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-stretch justify-end gap-1.5 border-t border-slate-200 bg-slate-50 px-3 py-2">
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">{Q.itemsCount}</span><b className="text-sm tabular-nums">{rows.length}</b></span>
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">{Q.totalDiscount}</span><b className="text-sm tabular-nums" dir="ltr">{m(totalDisc)}</b></span>
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">Total H.T</span><b className="text-sm tabular-nums" dir="ltr">{m(ht)}</b></span>
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">TVA {vatRate} %</span><b className="text-sm tabular-nums" dir="ltr">{m(total - ht)}</b></span>
          <span className="flex min-w-36 flex-col rounded bg-emerald-700 px-3 py-1 text-end text-white shadow-sm"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-white/80">Total TTC</span><b className="text-base tabular-nums" dir="ltr">{m(total)}</b></span>
        </div>
      </section>

      <div className="flex justify-end gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <Link href={quote ? `/ventes/documents/${quote.id}` : `/ventes/documents?kind=${kind}`} className="btn h-11">{t.common.cancel}</Link>
        <button type="button" onClick={submit} disabled={pending || !rows.length}
          className="inline-flex h-11 min-w-44 items-center justify-center gap-2 rounded-md bg-emerald-600 px-5 font-semibold text-white shadow hover:bg-emerald-700 disabled:opacity-50">
          <CheckCircle2 className="size-5" aria-hidden />{pending ? t.common.saving : Q.save}
        </button>
      </div>
    </div>
  );
}

function Panel({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm">
      <h2 className={`${color} py-2 text-center font-semibold text-white`}>{title}</h2>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
    </section>
  );
}
