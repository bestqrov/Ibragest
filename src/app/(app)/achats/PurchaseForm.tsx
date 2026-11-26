"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Field, Notice } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { isValidQty, lineTotal } from "@/lib/saleCalc";
import { createPurchaseAction } from "./actions";

type Row = { p: LiteProduct; qty: string; cost: string; sell: string };

export function PurchaseForm({ t, lang, suppliers, today }: { t: Dict; lang: Lang; suppliers: { id: string; name: string; code: string }[]; today: string }) {
  const a = t.purchases;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [invoice, setInvoice] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState("");
  const [err, setErr] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const [pending, start] = useTransition();
  const m = (v: number) => formatMoney(v, lang);

  const add = (p: LiteProduct) => setRows((rs) => {
    const i = rs.findIndex((r) => r.p.productId === p.productId);
    if (i >= 0) return rs.map((r, j) => (j === i ? { ...r, qty: String(Number(r.qty.replace(",", ".")) + 1 || 1) } : r));
    return [...rs, { p, qty: "1", cost: centsToInput(p.purchasePrice), sell: "" }];
  });
  const upd = (i: number, k: keyof Omit<Row, "p">, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const total = rows.reduce((s, r) => {
    const q = Number(r.qty.replace(",", ".")), c = parseMoney(r.cost);
    return isValidQty(q) && c !== null ? s + lineTotal({ quantity: q, unitPrice: c }) : s;
  }, 0);
  const paidC = paid.trim() === "" ? total : parseMoney(paid);
  const remaining = paidC === null ? total : Math.max(0, total - paidC);

  const submit = () => {
    setErr("");
    const lines: { productId: string; quantity: number; unitCost: number; newSellingPrice: number | null }[] = [];
    for (const r of rows) {
      const q = Number(r.qty.replace(",", ".")), c = parseMoney(r.cost), s = r.sell.trim() ? parseMoney(r.sell) : null;
      if (!isValidQty(q) || c === null || (r.sell.trim() && s === null)) return setErr(a.err.invalidLine);
      lines.push({ productId: r.p.productId, quantity: q, unitCost: c, newSellingPrice: s });
    }
    if (paidC === null) return setErr(a.err.invalidPayment);
    start(async () => {
      const res = await createPurchaseAction({ supplierId: supplierId || null, supplierInvoice: invoice, date, note, paid: paidC, lines, key });
      if ("error" in res) return setErr((a.err as Record<string, string>)[res.error] ?? t.common.serverError);
      router.push(`/achats/${res.id}?created=1`);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {err && <Notice kind="err">{err}</Notice>}
      <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={a.supplier}>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input">
            <option value="">{a.noSupplier}</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
          </select>
        </Field>
        <Field label={a.supplierInvoice} hint={t.common.optional}><input value={invoice} onChange={(e) => setInvoice(e.target.value)} className="input" /></Field>
        <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
        <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
      </section>
      <section className="card">
        <div className="border-b border-slate-100 p-4"><ProductPicker placeholder={a.addPh} onPick={add} noResult={t.common.noResult} /></div>
        {rows.length === 0 ? <p className="px-6 py-10 text-center text-slate-500">{a.empty}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr><th className="px-4 py-3 text-start">{t.common.product}</th><th className="px-4 py-3 text-end">{t.common.quantity}</th>
                  <th className="px-4 py-3 text-end">{a.unitCost}</th><th className="px-4 py-3 text-end">{a.newSellingPrice}</th><th className="px-4 py-3 text-end">{t.common.total}</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const q = Number(r.qty.replace(",", ".")), c = parseMoney(r.cost);
                  return (
                    <tr key={r.p.productId} className="border-t border-slate-100">
                      <td className="px-4 py-2"><span className="font-medium">{r.p.name}</span><span className="block text-xs text-slate-500">{r.p.reference} · {m(r.p.sellingPrice)}</span></td>
                      <td className="px-4 py-2 text-end"><input aria-label={t.common.quantity} value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                      <td className="px-4 py-2 text-end"><input aria-label={a.unitCost} value={r.cost} onChange={(e) => upd(i, "cost", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-28 text-end" /></td>
                      <td className="px-4 py-2 text-end"><input aria-label={a.newSellingPrice} value={r.sell} onChange={(e) => upd(i, "sell", e.target.value)} placeholder={a.newSellingHint} inputMode="decimal" dir="ltr" className="input h-9 w-32 text-end" /></td>
                      <td className="whitespace-nowrap px-4 py-2 text-end font-semibold tabular-nums">{isValidQty(q) && c !== null ? m(lineTotal({ quantity: q, unitPrice: c })) : "—"}</td>
                      <td className="px-2 py-2"><button type="button" className="btn h-9 px-3 text-red-700" aria-label={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="card ms-auto flex w-full max-w-md flex-col gap-3 p-5">
        <div className="flex justify-between text-lg font-bold"><span>{t.common.total}</span><span className="tabular-nums">{m(total)}</span></div>
        <Field label={a.paidNow}><input value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={centsToInput(total)} inputMode="decimal" dir="ltr" className="input" /></Field>
        <div className={`flex justify-between text-sm ${remaining > 0 ? "font-semibold text-red-700" : "text-slate-500"}`}><span>{t.common.remaining}</span><span>{m(remaining)}</span></div>
        <button type="button" className="btn btn-primary h-12" onClick={submit} disabled={pending || !rows.length || (remaining > 0 && !supplierId)}>
          {pending ? t.common.saving : a.validate}
        </button>
        {remaining > 0 && !supplierId && <p className="text-xs text-amber-800">{a.err.supplierRequired}</p>}
      </section>
    </div>
  );
}
