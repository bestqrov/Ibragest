"use client";

import { Check, ImagePlus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { isValidQty } from "@/lib/saleCalc";
import type { PosProduct } from "@/lib/sales";
import { createProductAction, productExistsAction } from "./actions";

/** Pendant la frappe : dès qu'aucun article ne correspond au texte saisi, open() est appelé (sans attendre Entrée). */
export function useUnknownTerm(text: string, enabled: boolean, open: (term: string) => void) {
  const cb = useRef(open);
  useEffect(() => { cb.current = open; });
  useEffect(() => {
    const term = text.trim();
    if (!enabled || !term) return;
    let off = false;
    // Délai court : laisse passer la rafale d'une douchette, qui se termine par Entrée
    const h = setTimeout(() => {
      productExistsAction(term).then((found) => { if (!off && !found) cb.current(term); }).catch(() => {});
    }, 350);
    return () => { off = true; clearTimeout(h); };
  }, [text, enabled]);
}

const EMPTY = {
  barcode: "", name: "", family: "", purchasePrice: "", sellingPrice: "", quantity: "", alertQuantity: "", packBarcode: "",
  packPrice: "", packQuantity: "", location: "", reference: "", supplierId: "", vatRate: "", image: "",
};
export type NewProductInput = typeof EMPTY;
/** Entrée passe au champ suivant ; après le prix de vente, Entrée enregistre. */
const ENTER_ORDER = ["barcode", "name", "purchasePrice", "sellingPrice"];

/**
 * Code ou nom inconnu saisi dans le champ code-barres : fiche article (champs de Gesfots).
 * typing : ouverte pendant la frappe, le curseur reste dans le champ en cours de saisie.
 * purchase : la quantité est celle de l'achat (l'article est créé à stock 0, c'est l'achat validé qui fait entrer le stock).
 */
export function NewProduct({ t, term, typing = false, families, suppliers, showCost, purchase = false, preset, onCreated, onClose }: {
  t: Dict; term: string; typing?: boolean; families: string[]; suppliers: { id: string; name: string }[]; showCost: boolean; purchase?: boolean;
  /** Champs déjà connus (document fournisseur scanné). */
  preset?: Partial<NewProductInput>;
  onCreated: (p: PosProduct, qty: number) => void; onClose: () => void;
}) {
  const A = t.articles, F = A.f;
  // Un seul mot contenant un chiffre = code-barres ; sinon c'est un nom
  const isCode = /\d/.test(term) && !/\s/.test(term);
  const [v, setV] = useState<NewProductInput>({ ...EMPTY, [isCode ? "barcode" : "name"]: term, quantity: purchase ? "1" : "", ...preset });
  const [errs, setErrs] = useState<Record<string, string>>({});
  /** Codes-barres en plus du premier (un par couleur / variante). */
  const [more, setMore] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const input = (k: string) => form.current?.querySelector<HTMLInputElement>(`[name="${k}"]`);

  useEffect(() => {
    const el = input(isCode && typing ? "barcode" : "name");
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [busy, onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const qty = Number(v.quantity.trim().replace(",", "."));
    if (purchase && !isValidQty(qty)) return setErrs({ quantity: A.err.invalidNumber });
    setBusy(true); setErrs({});
    try {
      const r = await createProductAction({ ...(purchase ? { ...v, quantity: "" } : v), moreBarcodes: more });
      if ("product" in r && r.product) return onCreated(r.product, qty);
      if ("errors" in r && r.errors) {
        const out: Record<string, string> = {};
        for (const [k, code] of Object.entries(r.errors)) out[k === "barcodes" ? "barcode" : k] = A.err[code];
        setErrs(out);
      } else setErrs({ form: "error" in r && r.error === "forbidden" ? t.caisse.err.forbidden : A.serverError });
    } catch { setErrs({ form: A.serverError }); }
    setBusy(false);
  };
  /** Photo réduite à 400 px (JPEG), comme la fiche article. */
  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 400 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      setV((x) => ({ ...x, image: c.toDataURL("image/jpeg", 0.8) }));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  };
  const onEnter = (e: React.KeyboardEvent<HTMLFormElement>) => {
    const name = (e.target as HTMLInputElement).name;
    if (e.key !== "Enter" || !ENTER_ORDER.includes(name)) return;
    const next = ENTER_ORDER.slice(ENTER_ORDER.indexOf(name) + 1).map(input).find(Boolean);
    if (next) { e.preventDefault(); next.focus(); next.select(); }
  };

  const row = (k: keyof NewProductInput, label: string, control: React.ReactNode) => (
    <label key={k} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-2 text-sm text-slate-800">
      <span>{label}</span>
      {control}
      {errs[k] && <span role="alert" className="col-start-2 text-xs text-red-700">{errs[k]}</span>}
    </label>
  );
  const field = (k: keyof NewProductInput, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    row(k, label, <input name={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} maxLength={200} autoComplete="off" aria-invalid={Boolean(errs[k])} className="input h-9" {...props} />);
  const num = { inputMode: "decimal", dir: "ltr", placeholder: "0" } as const;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-2 sm:p-4">
      <form ref={form} role="dialog" aria-modal="true" aria-label={A.newProduct} onSubmit={submit} onKeyDown={onEnter}
        className="max-h-full w-full max-w-4xl overflow-y-auto rounded-xl bg-white text-slate-900 shadow-2xl">
        <h2 className="bg-gradient-to-r from-[#0b1324] to-[#16456b] px-4 py-2 text-base font-bold text-white">{A.newProduct}</h2>
        <div className="flex flex-col gap-3 p-4 sm:flex-row">
          <div className="min-w-0 flex-1">
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900">{fmt(t.caisse.unknownCode, { q: (isCode ? v.barcode : v.name) || term })}</p>
            <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
              {field("name", t.caisse.v.designation, { required: true })}
              {row("family", F.family, <input name="family" list="new-product-families" value={v.family} onChange={(e) => setV({ ...v, family: e.target.value })} maxLength={200} autoComplete="off" className="input h-9" />)}
              {showCost && field("purchasePrice", F.purchasePrice, num)}
              {field("sellingPrice", F.sellingPrice, { ...num, required: true })}
              {field("quantity", F.quantity, num)}
              {field("alertQuantity", F.alertQuantity, num)}
              {row("barcode", t.caisse.barcode, (
                <div className="flex gap-1">
                  <input name="barcode" value={v.barcode} onChange={(e) => setV({ ...v, barcode: e.target.value })} maxLength={200} autoComplete="off" dir="ltr" aria-invalid={Boolean(errs.barcode)} className="input h-9 min-w-0 flex-1" />
                  <button type="button" onClick={() => setMore([...more, ""])} title={F.addBarcode} aria-label={F.addBarcode}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#16456b] text-white hover:bg-[#0b1324]"><Plus className="size-5" aria-hidden /></button>
                </div>
              ))}
              {more.map((c, i) => (
                <label key={`more-${i}`} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-2 text-sm text-slate-800">
                  <span>{t.caisse.barcode} {i + 2}</span>
                  <div className="flex gap-1">
                    <input value={c} autoFocus={c === ""} maxLength={200} autoComplete="off" dir="ltr" className="input h-9 min-w-0 flex-1"
                      onChange={(e) => setMore(more.map((x, j) => (j === i ? e.target.value : x)))}
                      onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
                    <button type="button" onClick={() => setMore(more.filter((_, j) => j !== i))} title={F.remove} aria-label={F.remove}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-600 text-white hover:bg-red-700"><X className="size-5" aria-hidden /></button>
                  </div>
                </label>
              ))}
              {field("packBarcode", F.packBarcode, { dir: "ltr" })}
              {field("packPrice", F.packPrice, num)}
              {field("packQuantity", F.packQuantity, { ...num, placeholder: "1" })}
              {field("location", F.location)}
              {field("reference", F.reference, { placeholder: "Auto" })}
              {row("supplierId", F.supplier, (
                <select name="supplierId" value={v.supplierId} onChange={(e) => setV({ ...v, supplierId: e.target.value })} className="input h-9 py-0">
                  <option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              ))}
              {field("vatRate", F.vatRate, num)}
            </div>
            <div className="relative mt-3 grid h-32 w-32 place-items-center overflow-hidden rounded-lg border-2 border-dashed border-slate-300 bg-slate-50">
              {v.image
                ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={v.image} alt={F.image} className="size-full object-contain" />
                    <button type="button" onClick={() => setV({ ...v, image: "" })} aria-label={F.removeImage} className="absolute end-1 top-1 rounded-full bg-red-600 p-1 text-white"><X className="size-3.5" aria-hidden /></button></>
                : <label className="flex cursor-pointer flex-col items-center gap-1 text-xs text-slate-500"><ImagePlus className="size-7" aria-hidden />{F.image}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} /></label>}
            </div>
            {errs.image && <p role="alert" className="mt-1 text-xs text-red-700">{errs.image}</p>}
            <datalist id="new-product-families">{families.map((f) => <option key={f} value={f} />)}</datalist>
            {errs.form && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{errs.form}</p>}
          </div>
          {/* ✕ / ✓ à côté de la fiche, comme Gesfots */}
          <div className="flex justify-end gap-3 sm:flex-col sm:justify-start">
            <button type="button" onClick={onClose} disabled={busy} className="grid w-24 place-items-center rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-red-50">
              <X className="size-10 text-red-600" strokeWidth={4} aria-hidden />{A.cancel}
            </button>
            <button type="submit" disabled={busy} className="grid w-24 place-items-center rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-green-50 disabled:opacity-50">
              <Check className="size-10 text-green-600" strokeWidth={4} aria-hidden />{busy ? A.saving : A.save}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
