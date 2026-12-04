"use client";

import { ClipboardCheck, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Notice } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import type { InventoryView } from "@/lib/inventory";
import { saveInventoryAction } from "./actions";

type Row = { productId: string; name: string; reference: string; systemQty: number; unitCost: number; counted: string };

export function InventoryForm({ t, lang, inv }: { t: Dict; lang: Lang; inv: InventoryView | null }) {
  const I = t.inventory;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => inv?.lines.map((l) => ({ ...l, counted: String(l.countedQty) })) ?? []);
  const [note, setNote] = useState(inv?.note ?? "");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const m = (v: number) => formatMoney(v, lang);
  const num = (s: string) => Number(s.replace(",", "."));

  const add = (p: LiteProduct) => {
    if (!p.stockTracked) return setErr(I.err.empty);
    setErr("");
    setRows((rs) => {
      const i = rs.findIndex((r) => r.productId === p.productId);
      if (i >= 0) return [rs[i], ...rs.filter((_, j) => j !== i)].map((r, j) => (j === 0 ? { ...r, counted: String((num(r.counted) || 0) + 1) } : r));
      return [{ productId: p.productId, name: p.name, reference: p.reference, systemQty: p.quantity, unitCost: p.purchasePrice, counted: "1" }, ...rs];
    });
  };
  const valid = (r: Row) => r.counted.trim() !== "" && Number.isFinite(num(r.counted)) && num(r.counted) >= 0;
  const totalValue = rows.filter(valid).reduce((s, r) => s + Math.round((num(r.counted) - r.systemQty) * r.unitCost), 0);

  const submit = () => {
    if (rows.some((r) => !valid(r))) return setErr(I.err.invalidLine);
    start(async () => {
      const res = await saveInventoryAction(inv?.id ?? null, { note, lines: rows.map((r) => ({ productId: r.productId, countedQty: num(r.counted) })) });
      if ("error" in res) return setErr((I.err as Record<string, string>)[res.error] ?? t.common.serverError);
      router.push(`/inventaire/${res.id}`);
      router.refresh();
    });
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="card flex min-h-[26rem] min-w-0 flex-col overflow-hidden">
        <div className="border-b border-slate-100 p-4"><ProductPicker placeholder={I.addPh} onPick={add} noResult={t.common.noResult} /></div>
        {err && <div className="p-3"><Notice kind="err">{err}</Notice></div>}
        {rows.length === 0 ? <p className="px-6 py-10 text-center text-slate-500">{I.empty}</p> : (
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
                <tr><th className="px-4 py-2 text-start">{t.common.product}</th><th className="px-4 py-2 text-end">{I.system}</th><th className="px-4 py-2 text-end">{I.counted}</th><th className="px-4 py-2 text-end">{I.diff}</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => {
                  const d = valid(r) ? num(r.counted) - r.systemQty : null;
                  return (
                    <tr key={r.productId}>
                      <td className="px-4 py-2">{r.name}<span className="block text-xs text-slate-500">{r.reference}</span></td>
                      <td className="px-4 py-2 text-end tabular-nums">{r.systemQty}</td>
                      <td className="px-4 py-2 text-end"><input aria-label={I.counted} value={r.counted} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, counted: e.target.value } : x)))} inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                      <td className={`px-4 py-2 text-end font-bold tabular-nums ${d === null ? "" : d < 0 ? "text-red-700" : d > 0 ? "text-emerald-700" : "text-slate-400"}`}>{d === null ? "—" : d > 0 ? `+${d}` : d}</td>
                      <td className="px-2"><button type="button" className="btn h-9 px-3 text-red-700" aria-label={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <aside className="card flex flex-col gap-3 p-5">
        <h2 className="flex items-center gap-2 font-bold"><ClipboardCheck className="size-5 text-amber-600" aria-hidden />{inv?.number ?? I.new}</h2>
        <div className="flex justify-between text-sm"><span>{t.common.product}</span><b>{rows.length}</b></div>
        <div className="flex justify-between text-sm"><span>{I.value}</span><b className={totalValue < 0 ? "text-red-700" : "text-emerald-700"}>{m(totalValue)}</b></div>
        <label className="text-sm font-medium">{t.common.note}<input value={note} onChange={(e) => setNote(e.target.value)} className="input mt-1" /></label>
        <button type="button" onClick={submit} disabled={pending || !rows.length}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-700 font-semibold text-white shadow-md hover:shadow-lg disabled:opacity-50">
          <Save className="size-5" aria-hidden />{pending ? t.common.saving : I.save}
        </button>
      </aside>
    </div>
  );
}
