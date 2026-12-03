"use client";

import JsBarcode from "jsbarcode";
import { Printer, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { Field } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/money";

// Formats repris de l'ancien logiciel (A4 24 / 40 / 56 / 65, rouleaux 50 et 80 mm).
const FORMATS = {
  a4_24: { label: "A4 — 24 (3×8)", cols: 3, w: "70mm", h: "37mm", page: "A4", margin: "0" },
  a4_40: { label: "A4 — 40 (4×10)", cols: 4, w: "52.5mm", h: "29.6mm", page: "A4", margin: "0" },
  a4_56: { label: "A4 — 56 (4×14)", cols: 4, w: "52.5mm", h: "21.2mm", page: "A4", margin: "0" },
  a4_65: { label: "A4 — 65 (5×13)", cols: 5, w: "38.1mm", h: "21.2mm", page: "A4", margin: "10.5mm 9.5mm" },
  roll_50: { label: "Rouleau 50 mm", cols: 1, w: "50mm", h: "30mm", page: "50mm 30mm", margin: "0" },
  roll_80: { label: "Rouleau 80 mm", cols: 1, w: "80mm", h: "40mm", page: "80mm 40mm", margin: "0" },
} as const;
type Fmt = keyof typeof FORMATS;
type Row = { p: LiteProduct; copies: number };

function Barcode({ value, height }: { value: string; height: number }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, { format: /^\d{13}$/.test(value) ? "EAN13" : "CODE128", height, width: 1.4, fontSize: 11, margin: 0, displayValue: true });
    } catch {
      JsBarcode(ref.current, value, { format: "CODE128", height, width: 1.4, fontSize: 11, margin: 0 });
    }
  }, [value, height]);
  return <svg ref={ref} className="max-w-full" role="img" aria-label={value} />;
}

export function Labels({ t, lang, roll }: { t: Dict; lang: Lang; roll: boolean }) {
  const L = t.labels;
  const [rows, setRows] = useState<Row[]>([]);
  const [format, setFormat] = useState<Fmt>(roll ? "roll_50" : "a4_24");
  const [mode, setMode] = useState<"barcode" | "price">("barcode");
  const [showName, setShowName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const f = FORMATS[format];
  const labels = rows.flatMap((r) => Array.from({ length: Math.max(0, Math.min(500, r.copies)) }, () => r.p));

  return (
    <div className="flex flex-col gap-4">
      <section className="card grid gap-4 p-5 print:hidden lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-3">
          <ProductPicker placeholder={t.purchases.addPh} noResult={t.common.noResult}
            onPick={(p) => setRows((rs) => rs.some((r) => r.p.productId === p.productId) ? rs : [...rs, { p, copies: 1 }])} />
          {rows.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">{L.empty}</p> : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {rows.map((r, i) => (
                <li key={r.p.productId} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
                  <span className="min-w-0 flex-1"><span className="font-medium">{r.p.name}</span> <span className="text-xs text-slate-500" dir="ltr">{r.p.barcode || r.p.reference}</span></span>
                  <label className="flex items-center gap-2 text-xs text-slate-600">{L.copies}
                    <input type="number" min={1} max={500} value={r.copies} className="input h-9 w-20"
                      onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, copies: Number(e.target.value) || 1 } : x)))} />
                  </label>
                  <button type="button" className="btn h-9 px-3 text-red-700" aria-label={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="size-4" aria-hidden /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <Field label={L.format}>
            <select value={format} onChange={(e) => setFormat(e.target.value as Fmt)} className="input">
              {Object.entries(FORMATS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label={L.type}>
            <select value={mode} onChange={(e) => setMode(e.target.value as "barcode" | "price")} className="input">
              <option value="barcode">{L.barcodeLabel}</option><option value="price">{L.priceLabel}</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} className="size-4" />{L.showName}</label>
          {mode === "barcode" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="size-4" />{L.showPrice}</label>}
          <p className="text-sm text-slate-600">{labels.length} {L.count}</p>
          <button type="button" className="btn btn-primary" disabled={!labels.length} onClick={() => window.print()}><Printer className="size-4" aria-hidden />{L.print}</button>
          <p className="text-xs text-slate-500">{L.printHint}</p>
        </div>
      </section>

      <style>{`@media print { @page { size: ${f.page}; margin: ${f.margin} } body { background: #fff } }`}</style>
      <section className="card overflow-auto p-4 print:border-0 print:p-0 print:shadow-none">
        <div dir="ltr" className="grid justify-center print:justify-start" style={{ gridTemplateColumns: `repeat(${f.cols}, ${f.w})` }}>
          {labels.map((p, i) => (
            <div key={i} style={{ width: f.w, height: f.h }}
              className="flex flex-col items-center justify-center overflow-hidden border border-dashed border-slate-300 px-1 text-center text-black print:border-0 [break-inside:avoid]">
              {showName && <div className="line-clamp-2 text-[0.625rem] font-semibold leading-tight">{p.name}</div>}
              {mode === "barcode"
                ? <><Barcode value={p.barcode || p.reference} height={f.h === "21.2mm" ? 22 : 34} />{showPrice && <div className="text-[0.6875rem] font-bold">{formatMoney(p.sellingPrice, lang)}</div>}</>
                : <div className="text-xl font-extrabold">{formatMoney(p.sellingPrice, lang)}</div>}
            </div>
          ))}
        </div>
        {labels.length === 0 && <p className="py-10 text-center text-sm text-slate-500 print:hidden">{L.preview}</p>}
      </section>
    </div>
  );
}
