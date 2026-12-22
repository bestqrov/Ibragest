"use client";

import { Barcode, Boxes, Check, ImagePlus, Info, PackagePlus, Tag, X } from "lucide-react";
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
    <label key={k} className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      {control}
      {errs[k] && <span role="alert" className="text-xs text-red-700">{errs[k]}</span>}
    </label>
  );
  const field = (k: keyof NewProductInput, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    row(k, label, <input name={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} maxLength={200} autoComplete="off" aria-invalid={Boolean(errs[k])}
      className="input h-10 aria-[invalid=true]:border-red-400" {...props} />);
  const num = { inputMode: "decimal", dir: "ltr", placeholder: "0" } as const;
  /** Bloc titré de la fiche (Informations, Prix, Stock, Codes). */
  const section = (Icon: typeof Tag, title: string, children: React.ReactNode, cols = "sm:grid-cols-2") => (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <legend className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wide text-[#16456b]"><Icon className="size-3.5" aria-hidden />{title}</legend>
      <div className={`grid gap-3 ${cols}`}>{children}</div>
    </fieldset>
  );

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-2 backdrop-blur-[2px] sm:p-4">
      <form ref={form} role="dialog" aria-modal="true" aria-label={A.newProduct} onSubmit={submit} onKeyDown={onEnter}
        className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-slate-100 text-slate-900 shadow-2xl ring-1 ring-black/10">
        {/* En-tête aux couleurs de l'application */}
        <div className="flex shrink-0 items-center gap-3 bg-gradient-to-r from-[#0b1324] via-[#16456b] to-[#1e2a4a] px-4 py-3 text-white">
          <span className="grid size-9 place-items-center rounded-lg bg-white/15 ring-1 ring-white/20"><PackagePlus className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight">{A.newProduct}</h2>
            <p className="truncate text-xs text-blue-100">{fmt(t.caisse.unknownCode, { q: (isCode ? v.barcode : v.name) || term })}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label={A.cancel} className="ms-auto grid size-8 place-items-center rounded-md hover:bg-white/15"><X className="size-5" aria-hidden /></button>
        </div>

        <div className="grid gap-3 overflow-y-auto p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_13rem]">
          <div className="flex min-w-0 flex-col gap-3">
            {section(Info, "Informations", <>
              <div className="sm:col-span-2">{field("name", t.caisse.v.designation, { required: true })}</div>
              {row("family", F.family, <input name="family" list="new-product-families" value={v.family} onChange={(e) => setV({ ...v, family: e.target.value })} maxLength={200} autoComplete="off" className="input h-10" />)}
              {row("supplierId", F.supplier, (
                <select name="supplierId" value={v.supplierId} onChange={(e) => setV({ ...v, supplierId: e.target.value })} className="input h-10 py-0">
                  <option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              ))}
              {field("reference", F.reference, { placeholder: "Auto" })}
              {field("location", F.location)}
            </>)}
            {section(Tag, "Prix", <>
              {showCost && field("purchasePrice", F.purchasePrice, num)}
              {field("sellingPrice", F.sellingPrice, { ...num, required: true, className: "input h-10 border-emerald-300 bg-emerald-50/40 font-semibold" })}
              {field("vatRate", F.vatRate, num)}
              {field("packPrice", F.packPrice, num)}
            </>, "sm:grid-cols-2 xl:grid-cols-4")}
            <div className="grid gap-3 md:grid-cols-2">
              {section(Boxes, "Stock", <>
                {field("quantity", F.quantity, num)}
                {field("alertQuantity", F.alertQuantity, num)}
              </>)}
              {section(Barcode, "Codes", <>
                {field("barcode", t.caisse.barcode, { dir: "ltr" })}
                {field("packBarcode", F.packBarcode, { dir: "ltr" })}
                <div className="sm:col-span-2">{field("packQuantity", F.packQuantity, { ...num, placeholder: "1" })}</div>
              </>)}
            </div>
            <datalist id="new-product-families">{families.map((f) => <option key={f} value={f} />)}</datalist>
          </div>

          {/* Photo de l'article */}
          <div className="flex flex-col gap-1">
            <div className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white transition hover:border-[#16456b]">
              {v.image
                ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={v.image} alt={F.image} className="size-full object-contain p-2" />
                    <button type="button" onClick={() => setV({ ...v, image: "" })} aria-label={F.removeImage} className="absolute end-2 top-2 rounded-full bg-red-600 p-1 text-white shadow"><X className="size-4" aria-hidden /></button></>
                : <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 text-sm text-slate-500 hover:text-[#16456b]">
                    <span className="grid size-14 place-items-center rounded-full bg-blue-50 text-[#16456b]"><ImagePlus className="size-7" aria-hidden /></span>{F.image}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} /></label>}
            </div>
            {errs.image && <p role="alert" className="text-xs text-red-700">{errs.image}</p>}
          </div>
        </div>

        {/* Pied : erreurs + boutons */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3">
          {errs.form && <p role="alert" className="me-auto rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{errs.form}</p>}
          <button type="button" onClick={onClose} disabled={busy} className="btn h-11 min-w-32 font-semibold text-red-700 hover:bg-red-50">
            <X className="size-5" strokeWidth={3} aria-hidden />{A.cancel}
          </button>
          <button type="submit" disabled={busy} className="btn h-11 min-w-36 border-emerald-700 bg-gradient-to-b from-emerald-500 to-emerald-700 font-semibold text-white shadow hover:from-emerald-600 hover:to-emerald-800">
            <Check className="size-5" strokeWidth={3} aria-hidden />{busy ? A.saving : A.save}
          </button>
        </div>
      </form>
    </div>
  );
}
