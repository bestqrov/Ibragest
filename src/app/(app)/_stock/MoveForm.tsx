"use client";

import { ArrowDownToLine, ArrowUpFromLine, Minus, PackageSearch, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Notice } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { isValidQty } from "@/lib/saleCalc";
import { reasonLabel } from "@/lib/stockReasons";
import { moveAction } from "./actions";

type Row = { p: LiteProduct; qty: string };
const num = (v: string) => Number(v.replace(",", "."));

export function MoveForm({ t, lang, dir, reasons, today }: { t: Dict; lang: string; dir: "entry" | "exit"; reasons: string[]; today: string }) {
  const s = t.stock;
  const router = useRouter();
  const entry = dir === "entry";
  const [rows, setRows] = useState<Row[]>([]);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const custom = reason !== "" && !reasons.includes(reason);
  const accent = entry
    ? { grad: "from-teal-400 to-teal-600", soft: "bg-teal-50 text-teal-700", ring: "border-teal-600 bg-teal-600 text-white", Icon: ArrowDownToLine }
    : { grad: "from-rose-400 to-red-600", soft: "bg-red-50 text-red-700", ring: "border-red-600 bg-red-600 text-white", Icon: ArrowUpFromLine };

  const add = (p: LiteProduct) => {
    if (!p.stockTracked) return setMsg({ kind: "err", text: s.err.notTracked });
    setMsg(null);
    setRows((rs) => rs.some((r) => r.p.productId === p.productId)
      ? rs.map((r) => (r.p.productId === p.productId ? { ...r, qty: String((num(r.qty) || 0) + 1) } : r))
      : [...rs, { p, qty: "1" }]);
  };
  const setQty = (i: number, qty: string) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, qty } : x)));
  const units = rows.reduce((a, r) => a + (num(r.qty) || 0), 0);

  const submit = () => {
    const lines = rows.map((r) => ({ productId: r.p.productId, quantity: num(r.qty) }));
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
    <div className="grid gap-5 xl:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
      {/* 1. Motif et date */}
      <section className="card flex flex-col gap-5 p-5 sm:p-6">
        <h2 className="flex items-center gap-3 text-lg font-bold"><Step n={1} cls={accent.soft} />{s.step1}</h2>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-slate-700">{s.reason}</span>
          <div className="flex flex-wrap gap-2">
            {reasons.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)} aria-pressed={reason === r}
                className={`h-9 rounded-full border px-4 text-sm font-medium transition ${reason === r ? accent.ring : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{reasonLabel(r, lang)}</button>
            ))}
          </div>
          <input value={custom ? reason : ""} onChange={(e) => setReason(e.target.value)} placeholder={s.otherReason} aria-label={s.otherReason}
            className={`input mt-1 ${custom ? "border-brand-600" : ""}`} />
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">{t.common.date}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">{t.common.note} <span className="text-xs font-normal text-slate-500">({t.common.optional})</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="input h-auto py-2" />
        </label>
      </section>

      {/* 2. Produits */}
      <section className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="flex items-center gap-3 text-lg font-bold"><Step n={2} cls={accent.soft} />{s.step2}</h2>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <ProductPicker placeholder={t.purchases.addPh} onPick={add} noResult={t.common.noResult} />

        {rows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-200 py-12 text-slate-400">
            <PackageSearch className="size-12" strokeWidth={1.4} aria-hidden />
            <p className="text-sm">{s.emptyLines}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((r, i) => {
              const q = num(r.qty) || 0;
              const after = r.p.quantity + (entry ? q : -q);
              return (
                <li key={r.p.productId} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-lg bg-gradient-to-b ${accent.grad} font-bold text-white`}>{r.p.name.trim().charAt(0).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.p.name}</span>
                    <span className="text-xs text-slate-500">
                      {s.available} <b className="tabular-nums">{r.p.quantity}</b> → {s.after}{" "}
                      <b className={`tabular-nums ${after < 0 ? "text-red-600" : entry ? "text-teal-700" : "text-slate-800"}`}>{after}</b>
                    </span>
                  </span>
                  <div className="flex items-center rounded-lg border border-slate-300" dir="ltr">
                    <button type="button" aria-label="−" onClick={() => setQty(i, String(Math.max(1, q - 1)))} className="grid size-10 place-items-center text-slate-600 hover:bg-slate-50"><Minus className="size-4" aria-hidden /></button>
                    <input aria-label={t.common.quantity} value={r.qty} inputMode="decimal" onChange={(e) => setQty(i, e.target.value)} onFocus={(e) => e.target.select()}
                      className="h-10 w-16 border-x border-slate-300 bg-white text-center text-base font-bold tabular-nums outline-none" />
                    <button type="button" aria-label="+" onClick={() => setQty(i, String(q + 1))} className="grid size-10 place-items-center text-slate-600 hover:bg-slate-50"><Plus className="size-4" aria-hidden /></button>
                  </div>
                  <button type="button" aria-label={t.common.remove} title={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}
                    className="grid size-10 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" aria-hidden /></button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span className="text-sm text-slate-600">{fmt(s.nLines, { n: String(rows.length), q: String(units) })}</span>
          <button type="button" onClick={submit} disabled={pending || !rows.length || !reason.trim()}
            className={`inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b ${accent.grad} px-8 text-base font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-40`}>
            <accent.Icon className="size-5" aria-hidden />{pending ? t.common.saving : s.validate}
          </button>
        </div>
      </section>
    </div>
  );
}

function Step({ n, cls }: { n: number; cls: string }) {
  return <span className={`grid size-8 place-items-center rounded-full text-sm font-bold ${cls}`}>{n}</span>;
}
