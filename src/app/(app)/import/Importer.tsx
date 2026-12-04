"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import * as XLSX from "xlsx";
import { Field, Notice } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { importAction } from "./actions";

type Kind = "products" | "clients" | "suppliers";
const FIELDS: Record<Kind, readonly string[]> = {
  products: ["name", "reference", "family", "purchasePrice", "sellingPrice", "quantity", "alertQuantity", "packQuantity", "barcode", "packBarcode"],
  clients: ["name", "code", "activity", "phone", "address", "email", "taxIds", "balance"],
  suppliers: ["name", "code", "activity", "phone", "address", "email", "taxIds", "balance"],
};
// Noms de colonnes reconnus automatiquement (dont ceux de l'ancien logiciel).
const GUESS: Record<string, string[]> = {
  name: ["designation", "libelle", "nom", "article", "produit", "raisonsociale", "name"],
  reference: ["reference", "ref", "code article", "codearticle"],
  code: ["code", "codeclient", "codefournisseur"],
  family: ["famille", "categorie", "family"],
  purchasePrice: ["prixachat", "prixdachat", "pa", "cout"],
  sellingPrice: ["prixdetail", "prixvente", "prixdevente", "pv", "prix"],
  quantity: ["qtestock", "stock", "quantite", "qte"],
  alertQuantity: ["qtealerte", "alerte", "seuil"],
  packQuantity: ["qteparcolis", "colis", "qtecolis"],
  barcode: ["codebarre", "codebarres", "barcode", "ean"],
  packBarcode: ["codebarrecolis", "barcodecolis"],
  activity: ["activite", "activity"],
  phone: ["tel", "telephone", "gsm", "phone", "portable"],
  address: ["adresse", "address", "ville"],
  email: ["email", "mail"],
  taxIds: ["ice", "if", "rc"],
  balance: ["solde", "credit", "dette", "reste", "balance"],
};
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const BATCH = 300;

export function Importer({ t, kinds, initial }: { t: Dict; kinds: Kind[]; initial: Kind }) {
  const I = t.importer;
  const [kind, setKind] = useState<Kind>(initial);
  const [fileName, setFileName] = useState("");
  const [grid, setGrid] = useState<(string | number | null)[][]>([]);
  const [headerRow, setHeaderRow] = useState(1);
  const [map, setMap] = useState<Record<string, number>>({});
  const [update, setUpdate] = useState(true);
  const [updateStock, setUpdateStock] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ created: number; updated: number; skipped: number; errors: { line: number; reason: string }[] } | null>(null);
  const [err, setErr] = useState("");

  const headers = (grid[headerRow - 1] ?? []).map((h, i) => (h === null || h === "" ? `${I.column} ${i + 1}` : String(h)));
  const dataRows = grid.slice(headerRow);

  const autoMap = (hs: string[], k: Kind) => {
    const m: Record<string, number> = {};
    for (const f of FIELDS[k]) {
      const keys = GUESS[f] ?? [];
      // Les correspondances exactes d'abord (ex. « code barre colis » avant « code barre »).
      let idx = hs.findIndex((h) => keys.includes(norm(h)));
      if (idx < 0) idx = hs.findIndex((h) => keys.some((key) => norm(h).startsWith(key)) && !Object.values(m).includes(hs.indexOf(h)));
      if (idx >= 0 && !Object.values(m).includes(idx)) m[f] = idx;
    }
    return m;
  };

  const onFile = async (f: File | undefined) => {
    setErr(""); setResult(null);
    if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array", raw: /\.(csv|txt)$/i.test(f.name) });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
      setGrid(rows); setFileName(f.name); setHeaderRow(1);
      setMap(autoMap((rows[0] ?? []).map((h) => String(h ?? "")), kind));
    } catch {
      setErr(I.readError);
    }
  };

  const run = async () => {
    if (map.name === undefined) return setErr(I.nameRequired);
    setErr(""); setResult(null);
    const objs = dataRows.map((r) => Object.fromEntries(Object.entries(map).map(([f, i]) => [f, r[i] ?? null])));
    const total = { created: 0, updated: 0, skipped: 0, errors: [] as { line: number; reason: string }[] };
    setProgress({ done: 0, total: objs.length });
    for (let i = 0; i < objs.length; i += BATCH) {
      const r = await importAction(kind, objs.slice(i, i + BATCH), { firstLine: headerRow + 1 + i, update, updateStock });
      total.created += r.created; total.updated += r.updated; total.skipped += r.skipped; total.errors.push(...r.errors);
      setProgress({ done: Math.min(objs.length, i + BATCH), total: objs.length });
    }
    setResult(total); setProgress(null);
  };

  const back = kind === "products" ? "/articles" : kind === "clients" ? "/clients" : "/fournisseurs";

  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <section className="card flex flex-col gap-4 p-5">
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <button key={k} type="button" onClick={() => { setKind(k); setMap(autoMap(headers, k)); setResult(null); }}
              className={`btn h-10 ${kind === k ? "border-brand-600 bg-brand-50 text-brand-700" : ""}`}>{I.kinds[k]}</button>
          ))}
        </div>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-6 py-8 text-center hover:border-brand-600 hover:bg-brand-50/40">
          <FileSpreadsheet className="size-10 text-emerald-600" aria-hidden />
          <span className="font-semibold">{fileName || I.choose}</span>
          <span className="text-xs text-slate-500">{I.formats}</span>
          <input type="file" accept=".xlsx,.xls,.csv,.ods" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {err && <Notice kind="err">{err}</Notice>}
      </section>

      {grid.length > 0 && (
        <section className="card flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-end gap-4">
            <Field label={I.headerRow} hint={I.headerHint} className="w-44">
              <input type="number" min={1} max={20} value={headerRow} className="input"
                onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 1); setHeaderRow(v); setMap(autoMap((grid[v - 1] ?? []).map((h) => String(h ?? "")), kind)); }} />
            </Field>
            <p className="pb-2 text-sm text-slate-600">{fmt(I.rows, { n: String(dataRows.length) })}</p>
          </div>
          <h2 className="font-semibold">{I.mapping}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS[kind].map((f) => (
              <Field key={f} label={`${I.fields[f as keyof typeof I.fields]}${f === "name" ? " *" : ""}`}>
                <select value={map[f] ?? ""} className="input"
                  onChange={(e) => { const m = { ...map }; if (e.target.value === "") delete m[f]; else m[f] = Number(e.target.value); setMap(m); }}>
                  <option value="">{I.ignore}</option>
                  {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </select>
              </Field>
            ))}
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={update} onChange={(e) => setUpdate(e.target.checked)} className="size-4" />{I.update}</label>
            {kind === "products" && (
              <label className="flex items-center gap-2"><input type="checkbox" checked={updateStock} onChange={(e) => setUpdateStock(e.target.checked)} className="size-4" disabled={!update} />{I.updateStock}</label>
            )}
          </div>

          <h2 className="font-semibold">{I.preview}</h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr>{FIELDS[kind].filter((f) => map[f] !== undefined).map((f) => <th key={f} className="px-3 py-2 text-start">{I.fields[f as keyof typeof I.fields]}</th>)}</tr>
              </thead>
              <tbody>
                {dataRows.slice(0, 8).map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    {FIELDS[kind].filter((f) => map[f] !== undefined).map((f) => <td key={f} className="px-3 py-1.5">{String(r[map[f]] ?? "")}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {progress && (
            <div className="flex flex-col gap-1">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-600 transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></div>
              <span className="text-xs text-slate-600">{progress.done} / {progress.total}</span>
            </div>
          )}
          <button type="button" className="btn btn-primary self-end" onClick={run} disabled={!!progress || !dataRows.length}>
            <Upload className="size-4" aria-hidden />{progress ? I.running : fmt(I.start, { n: String(dataRows.length) })}
          </button>
        </section>
      )}

      {result && (
        <section className="card flex flex-col gap-3 p-5">
          <Notice kind={result.errors.length ? "info" : "ok"}>
            {fmt(I.done, { c: String(result.created), u: String(result.updated), s: String(result.skipped), e: String(result.errors.length) })}
          </Notice>
          {result.errors.length > 0 && (
            <ul className="max-h-48 overflow-y-auto text-sm text-red-700">
              {result.errors.slice(0, 200).map((e, i) => <li key={i}>{I.line} {e.line} : {e.reason}</li>)}
            </ul>
          )}
          <Link href={back} className="btn self-start">{I.open}</Link>
        </section>
      )}
    </div>
  );
}
