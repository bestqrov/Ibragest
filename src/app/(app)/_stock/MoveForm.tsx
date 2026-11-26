"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Field, Notice } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { isValidQty } from "@/lib/saleCalc";
import { moveAction } from "./actions";

type Row = { p: LiteProduct; qty: string };

export function MoveForm({ t, dir, reasons, today }: { t: Dict; dir: "entry" | "exit"; reasons: string[]; today: string }) {
  const s = t.stock;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const add = (p: LiteProduct) => {
    if (!p.stockTracked) return setMsg({ kind: "err", text: s.err.notTracked });
    setMsg(null);
    setRows((rs) => rs.some((r) => r.p.productId === p.productId) ? rs : [...rs, { p, qty: "1" }]);
  };
  const submit = () => {
    const lines = rows.map((r) => ({ productId: r.p.productId, quantity: Number(r.qty.replace(",", ".")) }));
    if (lines.some((l) => !isValidQty(l.quantity))) return setMsg({ kind: "err", text: s.err.invalidLine });
    start(async () => {
      const r = await moveAction(dir, { reason, note, date, lines });
      if ("error" in r) {
        const text = r.error === "insufficientStock" ? fmt(s.err.insufficientStock, { p: (r.products ?? []).join(", ") })
          : (s.err as Record<string, string>)[r.error] ?? t.common.serverError;
        return setMsg({ kind: "err", text });
      }
      setRows([]); setNote("");
      setMsg({ kind: "ok", text: fmt(s.done, { n: r.number }) });
      router.refresh();
    });
  };

  return (
    <section className="card flex flex-col gap-4 p-5">
      <h2 className="font-semibold">{dir === "entry" ? s.newEntry : s.newExit}</h2>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={s.reason}>
          <input list="reasons" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={s.reasonPh} className="input" />
          <datalist id="reasons">{reasons.map((r) => <option key={r} value={r} />)}</datalist>
        </Field>
        <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
        <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
      </div>
      <ProductPicker placeholder={t.purchases.addPh} onPick={add} noResult={t.common.noResult} />
      {rows.length > 0 && (
        <ul className="flex flex-col divide-y divide-slate-100 rounded-lg border border-slate-200">
          {rows.map((r, i) => (
            <li key={r.p.productId} className="flex flex-wrap items-center gap-3 px-4 py-2">
              <span className="min-w-0 flex-1"><span className="font-medium">{r.p.name}</span> <span className="text-xs text-slate-500">{s.available} : {r.p.quantity}</span></span>
              <input aria-label={t.common.quantity} value={r.qty} inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end"
                onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
              <button type="button" className="btn h-9 px-3 text-red-700" aria-label={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-primary self-end" onClick={submit} disabled={pending || !rows.length || !reason.trim()}>
        {pending ? t.common.saving : s.validate}
      </button>
    </section>
  );
}
