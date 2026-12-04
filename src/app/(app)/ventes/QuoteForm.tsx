"use client";

import { CheckCircle2, FileText, PackageSearch } from "lucide-react";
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

export function QuoteForm({ t, lang, kind, clients, today, quote }: { t: Dict; lang: Lang; kind: QuoteKind; clients: { id: string; name: string; code: string }[]; today: string; quote: QuoteView | null }) {
  const Q = t.quotes;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => quote?.items.map((i) => ({ productId: i.productId, name: i.name, reference: i.reference, qty: String(i.quantity), price: centsToInput(i.unitPrice), disc: i.discount ? centsToInput(i.discount) : "" })) ?? []);
  const [clientId, setClientId] = useState(quote?.clientId ?? "");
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

  const submit = () => {
    setErr("");
    const lines = rows.map(parse);
    if (lines.some((l) => !l)) return setErr(Q.err.invalidLine);
    if (!lines.length) return setErr(Q.err.empty);
    if (kind === "commande" && !clientId) return setErr(Q.err.clientRequired);
    start(async () => {
      const res = await saveQuoteAction(kind, quote?.id ?? null, { clientId: clientId || null, date, validUntil, note, lines: lines as NonNullable<(typeof lines)[number]>[] });
      if ("error" in res) return setErr((Q.err as Record<string, string>)[res.error] ?? t.common.serverError);
      router.push(`/ventes/documents/${res.id}`);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {err && <Notice kind="err">{err}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="card flex min-h-[28rem] min-w-0 flex-col overflow-hidden">
          <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 pt-4 pb-3 font-bold"><PackageSearch className="size-5 text-emerald-600" aria-hidden />{Q.lines}<span className="ms-auto rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">{rows.length}</span></h2>
          <div className="border-b border-slate-100 p-4"><ProductPicker placeholder={Q.addPh} onPick={add} noResult={t.common.noResult} /></div>
          {rows.length === 0 ? <p className="px-6 py-10 text-center text-slate-500">{Q.empty}</p> : (
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr><th className="px-4 py-3 text-start">{t.common.product}</th><th className="px-4 py-3 text-end">{t.common.quantity}</th><th className="px-4 py-3 text-end">{Q.unitPrice}</th><th className="px-4 py-3 text-end">{Q.discount}</th><th className="px-4 py-3 text-end">{t.common.total}</th><th /></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const l = parse(r);
                    return (
                      <tr key={r.productId} className="border-t border-slate-100">
                        <td className="px-4 py-2"><span className="font-medium">{r.name}</span><span className="block text-xs text-slate-500">{r.reference}</span></td>
                        <td className="px-4 py-2 text-end"><input aria-label={t.common.quantity} value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-20 text-end" /></td>
                        <td className="px-4 py-2 text-end"><input aria-label={Q.unitPrice} value={r.price} onChange={(e) => upd(i, "price", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-28 text-end" /></td>
                        <td className="px-4 py-2 text-end"><input aria-label={Q.discount} value={r.disc} onChange={(e) => upd(i, "disc", e.target.value)} placeholder="0,00" inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                        <td className="whitespace-nowrap px-4 py-2 text-end font-semibold tabular-nums">{l ? m(lineTotal(l)) : "—"}</td>
                        <td className="px-2 py-2"><button type="button" className="btn h-9 px-3 text-red-700" aria-label={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <aside className="card flex flex-col gap-3 p-5">
          <h2 className="flex items-center gap-2 font-bold"><FileText className="size-5 text-emerald-600" aria-hidden />{Q.one[kind]}</h2>
          <Field label={Q.client}>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="input">
              <option value="">{Q.noClient}</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
            {kind === "devis" && <Field label={Q.validUntil}><input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="input" /></Field>}
          </div>
          <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
          <div className="flex items-center justify-between rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 px-4 py-3 text-white shadow-md">
            <span className="font-medium">{t.common.total}</span><span className="text-2xl font-extrabold tabular-nums">{m(total)}</span>
          </div>
          <button type="button" onClick={submit} disabled={pending || !rows.length}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-green-700 font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-50">
            <CheckCircle2 className="size-5" aria-hidden />{pending ? t.common.saving : Q.save}
          </button>
        </aside>
      </div>
    </div>
  );
}
