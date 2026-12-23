"use client";

import { Check as CheckIcon, ImagePlus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { Dict } from "@/i18n/dictionaries";
import type { ProductView } from "@/lib/products";
import { saveProductAction } from "./actions";

/**
 * Page « Ajouter produit » : mêmes champs et même présentation que la fiche « Nouveau produit » de la caisse
 * (en-tête bleu, libellés à gauche, ✕ / ✓ à droite). Les autres réglages (tarifs, composants…) se font dans la fiche d'édition.
 */
export function NewProductForm({ t, families, suppliers }: {
  t: Dict; product?: ProductView | null; families: string[]; suppliers: { id: string; name: string }[]; priceTypes?: { id: string; name: string }[]; saved?: boolean;
}) {
  const a = t.articles, F = a.f;
  const [state, action, pending] = useActionState(saveProductAction, undefined);
  const errs = state?.errors ?? {};
  const [image, setImage] = useState("");
  /** Codes-barres en plus du premier (un par couleur / variante). */
  const [more, setMore] = useState<string[]>([]);
  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 400 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      setImage(c.toDataURL("image/jpeg", 0.8));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  };
  const err = (k: keyof typeof errs) => errs[k] && <span role="alert" className="text-xs text-red-700">{a.err[errs[k]!]}</span>;
  const num = { inputMode: "decimal", dir: "ltr", placeholder: "0" } as const;
  /** Ligne « libellé : champ », comme la fiche « Nouveau produit » de la caisse. */
  const row = (key: string, label: string, control: React.ReactNode, errKey?: keyof typeof errs) => (
    <label key={key} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-2 text-sm text-slate-800">
      <span>{label}</span>
      {control}
      {errs[(errKey ?? key) as keyof typeof errs] && <span className="col-start-2">{err((errKey ?? key) as keyof typeof errs)}</span>}
    </label>
  );
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, errKey?: keyof typeof errs) =>
    row(name, label, <input name={name} maxLength={200} autoComplete="off" className="input h-9" {...props} />, errKey);

  return (
    <form action={action} className="w-full overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl ring-1 ring-black/10">
      <input type="hidden" name="image" value={image} />
      <input type="hidden" name="stockManagementEnabled" value="on" />
      <h2 className="bg-gradient-to-r from-[#0b1324] to-[#16456b] px-4 py-2 text-base font-bold text-white">{a.newProduct}</h2>
      <div className="flex flex-col gap-3 p-4 sm:flex-row">
        <div className="min-w-0 flex-1">
          {(state?.errors || state?.server) && (
            <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-1.5 text-sm text-red-800">{state?.server ? a.serverError : a.formError}</p>
          )}
          <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
            {field("name", t.caisse.v.designation, { required: true, autoFocus: true })}
            {row("family", F.family, <>
              <input name="family" list="new-product-families" maxLength={200} autoComplete="off" className="input h-9" />
              <datalist id="new-product-families">{families.map((f) => <option key={f} value={f} />)}</datalist>
            </>)}
            {field("purchasePrice", F.purchasePrice, num)}
            {field("sellingPrice", F.sellingPrice, { ...num, required: true })}
            {field("quantity", F.quantity, num)}
            {field("alertQuantity", F.alertQuantity, num)}
            {row("barcodes", t.caisse.barcode, (
              <div className="flex gap-1">
                <input name="barcodes" maxLength={200} autoComplete="off" dir="ltr" className="input h-9 min-w-0 flex-1" />
                <button type="button" onClick={() => setMore([...more, ""])} title={F.addBarcode} aria-label={F.addBarcode}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#16456b] text-white hover:bg-[#0b1324]"><Plus className="size-5" aria-hidden /></button>
              </div>
            ))}
            {more.map((v, i) => row(`barcodes-${i}`, `${t.caisse.barcode} ${i + 2}`, (
              <div className="flex gap-1">
                <input name="barcodes" value={v} autoFocus={v === ""} maxLength={200} autoComplete="off" dir="ltr" className="input h-9 min-w-0 flex-1"
                  onChange={(e) => setMore(more.map((x, j) => (j === i ? e.target.value : x)))}
                  onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
                <button type="button" onClick={() => setMore(more.filter((_, j) => j !== i))} title={F.remove} aria-label={F.remove}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-red-600 text-white hover:bg-red-700"><X className="size-5" aria-hidden /></button>
              </div>
            ), "barcodes"))}
            {field("packBarcode", F.packBarcode, { dir: "ltr" })}
            {field("packPrice", F.packPrice, num)}
            {field("packQuantity", F.packQuantity, { ...num, placeholder: "1" })}
            {field("location", F.location)}
            {field("reference", F.reference, { placeholder: "Auto", dir: "ltr" })}
            {row("supplierId", F.supplier, (
              <select name="supplierId" defaultValue="" className="input h-9 py-0">
                <option value="">—</option>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            ))}
            {field("vatRate", F.vatRate, num)}
          </div>
          <div className="relative mt-3 grid h-32 w-32 place-items-center overflow-hidden rounded-lg border-2 border-dashed border-slate-300 bg-slate-50">
            {image
              ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={image} alt={F.image} className="size-full object-contain" />
                  <button type="button" onClick={() => setImage("")} aria-label={F.removeImage} className="absolute end-1 top-1 rounded-full bg-red-600 p-1 text-white"><X className="size-3.5" aria-hidden /></button></>
              : <label className="flex cursor-pointer flex-col items-center gap-1 text-xs text-slate-500"><ImagePlus className="size-7" aria-hidden />{F.image}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} /></label>}
          </div>
          {err("image")}
        </div>
        {/* ✕ / ✓ à côté de la fiche, comme dans la caisse */}
        <div className="flex justify-end gap-3 sm:flex-col sm:justify-start">
          <Link href="/articles" className="grid w-24 place-items-center rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-red-50">
            <X className="size-10 text-red-600" strokeWidth={4} aria-hidden />{a.cancel}
          </Link>
          <button type="submit" disabled={pending} className="grid w-24 place-items-center rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-green-50 disabled:opacity-50">
            <CheckIcon className="size-10 text-green-600" strokeWidth={4} aria-hidden />{pending ? a.saving : a.save}
          </button>
        </div>
      </div>
    </form>
  );
}
