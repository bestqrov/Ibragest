"use client";

import { useState } from "react";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { isValidQty } from "@/lib/saleCalc";
import type { PosProduct } from "@/lib/sales";
import { createProductAction } from "./actions";
import { Modal } from "./Pos";

/**
 * Code ou nom inconnu saisi dans le champ code-barres : création rapide de l'article.
 * purchase : la quantité est celle de l'achat (l'article est créé à stock 0, c'est l'achat validé qui fait entrer le stock).
 */
export function NewProduct({ t, term, families, showCost, purchase = false, onCreated, onClose }: {
  t: Dict; term: string; families: string[]; showCost: boolean; purchase?: boolean; onCreated: (p: PosProduct, qty: number) => void; onClose: () => void;
}) {
  const A = t.articles, F = A.f;
  // Un seul mot contenant un chiffre = code-barres ; sinon c'est un nom
  const isCode = /\d/.test(term) && !/\s/.test(term);
  const [v, setV] = useState({ barcode: isCode ? term : "", name: isCode ? "" : term, family: "", purchasePrice: "", sellingPrice: "", quantity: purchase ? "1" : "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const close = () => { if (!busy) onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const qty = Number(v.quantity.trim().replace(",", "."));
    if (purchase && !isValidQty(qty)) return setErrs({ quantity: A.err.invalidNumber });
    setBusy(true); setErrs({});
    try {
      const r = await createProductAction(purchase ? { ...v, quantity: "" } : v);
      if ("product" in r && r.product) return onCreated(r.product, qty);
      if ("errors" in r && r.errors) {
        const out: Record<string, string> = {};
        for (const [k, code] of Object.entries(r.errors)) out[k === "barcodes" ? "barcode" : k] = A.err[code];
        setErrs(out);
      } else setErrs({ form: "error" in r && r.error === "forbidden" ? t.caisse.err.forbidden : A.serverError });
    } catch { setErrs({ form: A.serverError }); }
    setBusy(false);
  };

  const field = (k: keyof typeof v, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <label className={`flex flex-col gap-1 text-sm font-medium text-slate-700 ${wide ? "col-span-2" : ""}`}>
      {label}
      <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} maxLength={200} autoComplete="off" aria-invalid={Boolean(errs[k])} className="input h-11" {...props} />
      {errs[k] && <span role="alert" className="text-xs text-red-700">{errs[k]}</span>}
    </label>
  );

  return (
    <Modal title={A.newProduct} onClose={close} closeLabel={t.caisse.close}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <p className="col-span-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{fmt(t.caisse.unknownCode, { q: term })}</p>
        {field("barcode", t.caisse.barcode, { dir: "ltr", autoFocus: !isCode,
          // La douchette envoie Entrée : on passe au champ suivant au lieu d'enregistrer
          onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.form?.querySelector<HTMLInputElement>("[name=name]")?.focus(); } } }, true)}
        {field("name", F.name, { name: "name", required: true, autoFocus: isCode }, true)}
        {showCost && field("purchasePrice", F.purchasePrice, { inputMode: "decimal", dir: "ltr" })}
        {field("sellingPrice", F.sellingPrice, { inputMode: "decimal", dir: "ltr", required: true })}
        {field("quantity", F.quantity, { inputMode: "decimal", dir: "ltr", placeholder: "0" })}
        {field("family", F.family, { list: "pos-families" }, !showCost)}
        <datalist id="pos-families">{families.map((f) => <option key={f} value={f} />)}</datalist>
        {errs.form && <p role="alert" className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{errs.form}</p>}
        <div className="col-span-2 flex justify-end gap-2 pt-1">
          <button type="button" className="btn h-11" onClick={close} disabled={busy}>{A.cancel}</button>
          <button type="submit" className="btn btn-primary h-11 px-6 font-semibold" disabled={busy}>{busy ? A.saving : A.save}</button>
        </div>
      </form>
    </Modal>
  );
}
