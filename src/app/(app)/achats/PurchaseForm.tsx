"use client";

import { CheckCircle2, FileText, ListChecks, PackageSearch, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Field, Notice } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { isValidQty, lineTotal } from "@/lib/saleCalc";
import { PAY_METHODS } from "@/lib/payMethods";
import { VAT_RATES, purchaseTotals, suggestedStamp } from "@/lib/purchaseCalc";
import { createPurchaseAction } from "./actions";
import { LowStockDialog } from "./commandes/LowStockDialog";
import { saveSupplierOrderAction } from "./commandes/actions";

export type PurchaseInit = {
  orderId: string; orderNumber: string; supplierId: string; vatRate: number; lines: { p: LiteProduct; quantity: number }[];
  /** Modification d'une commande en cours (orderId = commande modifiée). */
  orderEdit?: { date: string; note: string };
  /** Modification d'un bon existant. */
  edit?: { id: string; number: string; supplierInvoice: string; date: string; note: string; paid: number; stamp: number; payMethod: string };
};

type Row = { p: LiteProduct; qty: string; cost: string; sell: string };

export function PurchaseForm({ t, lang, suppliers, today, defaultVat, mode = "purchase", init, supplier = "" }: { t: Dict; lang: Lang; suppliers: { id: string; name: string; code: string }[]; today: string; defaultVat: number; mode?: "purchase" | "order"; init?: PurchaseInit | null; /** Fournisseur choisi d'avance (bouton « Commander »). */ supplier?: string }) {
  const a = t.purchases;
  const router = useRouter();
  const isOrder = mode === "order";
  const [rows, setRows] = useState<Row[]>(() => (init?.lines ?? []).map((l) => ({ p: l.p, qty: String(l.quantity), cost: centsToInput(l.p.purchasePrice), sell: "" })));
  const [supplierId, setSupplierId] = useState(init?.supplierId ?? supplier);
  const [invoice, setInvoice] = useState(init?.edit?.supplierInvoice ?? "");
  const [date, setDate] = useState(init?.edit?.date ?? init?.orderEdit?.date ?? today);
  const [note, setNote] = useState(init?.edit?.note ?? init?.orderEdit?.note ?? "");
  const [paid, setPaid] = useState(init?.edit ? centsToInput(init.edit.paid) : "");
  const [vatRate, setVatRate] = useState(init?.vatRate ?? defaultVat);
  const [method, setMethod] = useState(init?.edit?.payMethod ?? "cash");
  const [stampIn, setStampIn] = useState(init?.edit ? centsToInput(init.edit.stamp) : "");
  const [err, setErr] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const [lowOpen, setLowOpen] = useState(false);
  const [pending, start] = useTransition();
  const m = (v: number) => formatMoney(v, lang);

  const add = (p: LiteProduct) => setRows((rs) => {
    const i = rs.findIndex((r) => r.p.productId === p.productId);
    if (i >= 0) return rs.map((r, j) => (j === i ? { ...r, qty: String(Number(r.qty.replace(",", ".")) + 1 || 1) } : r));
    return [...rs, { p, qty: "1", cost: centsToInput(p.purchasePrice), sell: "" }];
  });
  /** Articles à commander : ceux déjà dans la liste gardent leur quantité. */
  const addMany = (list: { p: LiteProduct; quantity: number }[]) => setRows((rs) => {
    const have = new Set(rs.map((r) => r.p.productId));
    return [...rs, ...list.filter((l) => !have.has(l.p.productId)).map((l) => ({ p: l.p, qty: String(l.quantity), cost: centsToInput(l.p.purchasePrice), sell: "" }))];
  });
  const upd = (i: number, k: keyof Omit<Row, "p">, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const ht = rows.reduce((s, r) => {
    const q = Number(r.qty.replace(",", ".")), c = parseMoney(r.cost);
    return isValidQty(q) && c !== null ? s + lineTotal({ quantity: q, unitPrice: c }) : s;
  }, 0);
  const autoStamp = isOrder ? 0 : suggestedStamp(ht + Math.round((ht * vatRate) / 100), method);
  const stampC = stampIn.trim() === "" ? autoStamp : parseMoney(stampIn);
  const tt = purchaseTotals(ht, vatRate, stampC ?? 0);
  const total = tt.total;
  const paidC = isOrder ? 0 : paid.trim() === "" ? total : parseMoney(paid);
  const remaining = paidC === null ? total : Math.max(0, total - paidC);

  const submit = () => {
    setErr("");
    const lines: { productId: string; quantity: number; unitCost: number; newSellingPrice: number | null }[] = [];
    for (const r of rows) {
      const q = Number(r.qty.replace(",", ".")), c = parseMoney(r.cost), s = r.sell.trim() ? parseMoney(r.sell) : null;
      if (!isValidQty(q) || c === null || (r.sell.trim() && s === null)) return setErr(a.err.invalidLine);
      lines.push({ productId: r.p.productId, quantity: q, unitCost: c, newSellingPrice: s });
    }
    if (paidC === null || stampC === null) return setErr(a.err.invalidPayment);
    if (isOrder) {
      if (!supplierId) return setErr(a.err.supplierRequired);
      return start(async () => {
        const res = await saveSupplierOrderAction({ supplierId, date, note, vatRate, lines: lines.map(({ productId, quantity, unitCost }) => ({ productId, quantity, unitCost })), key, editId: init?.orderEdit ? init.orderId : null });
        if ("error" in res) return setErr((a.err as Record<string, string>)[res.error] ?? t.common.serverError);
        // Nouvelle commande : retour à la liste, où elle est mise en avant avec son aperçu.
        router.push(init?.orderEdit ? `/achats/commandes/${res.id}?saved=1` : `/achats/commandes?created=${res.id}`);
      });
    }
    start(async () => {
      const res = await createPurchaseAction({ supplierId: supplierId || null, supplierInvoice: invoice, date, note, paid: paidC, lines, key, vatRate, orderId: init?.edit ? null : init?.orderId || null, editId: init?.edit?.id ?? null, stamp: stampC, payMethod: method });
      if ("error" in res) return setErr((a.err as Record<string, string>)[res.error] ?? t.common.serverError);
      router.push(`/achats/${res.id}?${init?.edit ? "saved" : "created"}=1`);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {lowOpen && <LowStockDialog t={t} supplierId={supplierId} exceptId={init?.orderEdit ? init.orderId : ""} already={rows.map((r) => r.p.productId)} onAdd={addMany} onClose={() => setLowOpen(false)} />}
      {err && <Notice kind="err">{err}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="card flex min-h-[28rem] min-w-0 flex-col overflow-hidden">
        <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 pt-4 pb-3 font-bold"><PackageSearch className="size-5 text-indigo-600" aria-hidden />{isOrder ? a.orderLines : a.lines}<span className="ms-auto rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">{rows.length}</span></h2>
        <div className="border-b border-slate-100 p-4"><ProductPicker placeholder={a.addPh} onPick={add} noResult={t.common.noResult} />
          {isOrder && <button type="button" onClick={() => setLowOpen(true)} className="btn mt-3 h-10"><ListChecks className="size-4 text-amber-600" aria-hidden />{a.low.open}</button>}
        </div>
        {rows.length === 0 ? <p className="px-6 py-10 text-center text-slate-500">{a.empty}</p> : (
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr><th className="px-4 py-3 text-start">{t.common.product}</th><th className="px-4 py-3 text-end">{t.common.quantity}</th>
                  <th className="px-4 py-3 text-end">{vatRate ? a.costHT : a.unitCost}</th>{!isOrder && <th className="px-4 py-3 text-end">{a.newSellingPrice}</th>}<th className="px-4 py-3 text-end">{t.common.total}</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const q = Number(r.qty.replace(",", ".")), c = parseMoney(r.cost);
                  return (
                    <tr key={r.p.productId} className="border-t border-slate-100">
                      <td className="px-4 py-2"><span className="font-medium">{r.p.name}</span><span className="block text-xs text-slate-500">{r.p.reference} · {m(r.p.sellingPrice)}</span></td>
                      <td className="px-4 py-2 text-end"><input aria-label={t.common.quantity} value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                      <td className="px-4 py-2 text-end"><input aria-label={a.unitCost} value={r.cost} onChange={(e) => upd(i, "cost", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-28 text-end" /></td>
                      {!isOrder && <td className="px-4 py-2 text-end"><input aria-label={a.newSellingPrice} value={r.sell} onChange={(e) => upd(i, "sell", e.target.value)} placeholder={a.newSellingHint} inputMode="decimal" dir="ltr" className="input h-9 w-32 text-end" /></td>}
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
        <aside className="flex flex-col gap-4">
          <section className="card flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 font-bold"><FileText className="size-5 text-indigo-600" aria-hidden />{isOrder ? a.orderInfo : a.docInfo}</h2>
            <Field label={a.supplier}>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input">
                {!isOrder && <option value="">{a.noSupplier}</option>}{isOrder && <option value="">—</option>}
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </Field>
            {init && <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-800">{init.edit ? `${a.editing} ${init.edit.number}` : init.orderEdit ? `${a.editingOrder} ${init.orderNumber}` : `${a.fromOrder} ${init.orderNumber}`}</p>}
            <div className="grid grid-cols-2 gap-3">
              {!isOrder && <Field label={a.supplierInvoice} hint={t.common.optional}><input value={invoice} onChange={(e) => setInvoice(e.target.value)} className="input" /></Field>}
              <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
            </div>
            <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
          </section>
          <section className="card flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 font-bold"><Wallet className="size-5 text-indigo-600" aria-hidden />{a.payment}</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label={a.vatRate}>
                <select value={vatRate} onChange={(e) => setVatRate(Number(e.target.value))} className="input">
                  {VAT_RATES.map((v) => <option key={v} value={v}>{v} %</option>)}
                </select>
              </Field>
              {!isOrder && <Field label={a.method}>
                <select value={method} onChange={(e) => setMethod(e.target.value)} className="input">
                  {PAY_METHODS.map((k) => <option key={k} value={k}>{t.common.methods[k]}</option>)}
                </select>
              </Field>}
            </div>
            {!isOrder && <Field label={a.stamp} hint={a.stampHint}><input value={stampIn} onChange={(e) => setStampIn(e.target.value)} placeholder={centsToInput(autoStamp)} inputMode="decimal" dir="ltr" className="input" /></Field>}
            <div className="flex flex-col gap-1 rounded-lg bg-slate-50 p-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">{a.ht}</span><span className="tabular-nums">{m(tt.ht)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{a.vat} {vatRate} %</span><span className="tabular-nums">{m(tt.vat)}</span></div>
              <div className="flex justify-between font-semibold"><span>{a.ttc}</span><span className="tabular-nums">{m(tt.ttc)}</span></div>
              {tt.stamp > 0 && <div className="flex justify-between"><span className="text-slate-500">{a.stamp}</span><span className="tabular-nums">{m(tt.stamp)}</span></div>}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-gradient-to-br from-indigo-500 to-blue-700 px-4 py-3 text-white shadow-md">
              <span className="font-medium">{isOrder ? a.ttc : a.toPay}</span><span className="text-2xl font-extrabold tabular-nums">{m(total)}</span>
            </div>
            {!isOrder && <Field label={a.paidNow}><input value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={centsToInput(total)} inputMode="decimal" dir="ltr" className="input" /></Field>}
            {!isOrder && <div className={`flex justify-between text-sm ${remaining > 0 ? "font-semibold text-red-700" : "text-slate-500"}`}><span>{t.common.remaining}</span><span>{m(remaining)}</span></div>}
            <button type="button" onClick={submit} disabled={pending || !rows.length || ((isOrder || remaining > 0) && !supplierId)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-indigo-500 to-blue-700 font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-50">
              <CheckCircle2 className="size-5" aria-hidden />{pending ? t.common.saving : isOrder ? a.saveOrder : a.validate}
            </button>
            {(isOrder || remaining > 0) && !supplierId && <p className="text-xs text-amber-800">{a.err.supplierRequired}</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
