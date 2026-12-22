"use client";

import { Barcode, Boxes, Calculator, Check as CheckIcon, ImagePlus, Info, Layers, PackagePlus, Settings2, Tag, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n/dictionaries";
import type { ProductView } from "@/lib/products";
import { centsToInput, parseMoney } from "@/lib/money";
import { createPriceTypeAction, saveProductAction } from "./actions";


const NEW = "\u0000new";

/** Page « Ajouter produit » : même présentation que la fiche « Nouveau produit » (en-tête bleu, blocs, photo à droite, boutons en bas). */
export function NewProductForm({ t, product, families, suppliers, priceTypes: initialTypes, saved, onSaved, onCancel }: {
  /** Fiche ouverte dans une fenêtre (caisse) : appelés à la place des changements de page. */
  onSaved?: () => void; onCancel?: () => void; t: Dict; product: ProductView | null; families: string[]; suppliers: { id: string; name: string }[]; priceTypes: { id: string; name: string }[]; saved: boolean }) {
  const a = t.articles;
  const [state, action, pending] = useActionState(saveProductAction, undefined);
  const errs = state?.errors ?? {};
  const inline = Boolean(onSaved);
  const savedCb = useRef(onSaved);
  useEffect(() => { savedCb.current = onSaved; });
  useEffect(() => { if (state?.savedId) savedCb.current?.(); }, [state]);

  const [stockOn, setStockOn] = useState(product?.stockManagementEnabled ?? true);
  const [buy, setBuy] = useState(product ? centsToInput(product.purchasePrice) : "");
  const [sell, setSell] = useState(product ? centsToInput(product.sellingPrice) : "");
  const [barcodes, setBarcodes] = useState<string[]>(product?.barcodes.length ? product.barcodes : [""]);
  const [comps, setComps] = useState(product?.components.map((c) => ({ reference: c.reference, quantity: String(c.quantity) })) ?? []);

  const [family, setFamily] = useState(product?.family ?? "");
  const [newFamily, setNewFamily] = useState(false);
  const [priceTypes, setPriceTypes] = useState(initialTypes);
  const [newType, setNewType] = useState("");
  const [typeErr, setTypeErr] = useState("");
  const addType = async () => {
    setTypeErr("");
    const r = await createPriceTypeAction(newType);
    if ("error" in r) return setTypeErr(a.f.typeErr[r.error]);
    setPriceTypes([...priceTypes, r].sort((x, y) => x.name.localeCompare(y.name))); setNewType("");
  };
  const [image, setImage] = useState(product?.image ?? "");
  const [cartons, setCartons] = useState(String(product?.cartonQuantity ?? 0));
  const formRef = useRef<HTMLFormElement>(null);
  /** Calculer nbr Carton : quantité en stock ÷ quantité par colis. */
  const calcCartons = () => {
    const f = formRef.current; if (!f) return;
    const q = Number(String((f.elements.namedItem("quantity") as HTMLInputElement | null)?.value ?? "0").replace(",", "."));
    const per = Number((f.elements.namedItem("packQuantity") as HTMLInputElement | null)?.value || 1);
    if (Number.isFinite(q) && per >= 1) setCartons(String(Math.floor(q / per)));
  };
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
  const b = parseMoney(buy), s = parseMoney(sell);
  const margin = b !== null && s !== null ? centsToInput(s - b) : "—";

  const err = (k: keyof typeof errs) => errs[k] && <span role="alert" className="text-xs font-normal text-red-700">{a.err[errs[k]!]}</span>;
  const pct = b !== null && s !== null && b > 0 ? `${(((s - b) / b) * 100).toFixed(1)} %` : "—";

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="image" value={image} />
      {inline && <input type="hidden" name="inline" value="1" />}
      {product && <input type="hidden" name="id" value={product.id} />}
      {product?.stockManagementEnabled && <input type="hidden" name="initialQuantity" value={product.quantity} />}
      {saved && !state && <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">{a.saved}</p>}
      {state?.errors && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{a.formError}</p>}
      {state?.server && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{a.serverError}</p>}

      <div className="overflow-hidden rounded-2xl bg-slate-100 shadow-xl ring-1 ring-black/10">
        {/* En-tête aux couleurs de l'application */}
        <div className="flex items-center gap-3 bg-gradient-to-r from-[#0b1324] via-[#16456b] to-[#1e2a4a] px-5 py-3 text-white">
          <span className="grid size-10 place-items-center rounded-lg bg-white/15 ring-1 ring-white/20"><PackagePlus className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight">{product ? a.editProduct : a.newProduct}</h2>
            <p className="truncate text-xs text-blue-100">{a.newSub}</p>
          </div>
          {onCancel ? <button type="button" onClick={onCancel} aria-label={a.cancel} className="ms-auto grid size-9 place-items-center rounded-md hover:bg-white/15"><X className="size-5" aria-hidden /></button>
            : <Link href="/articles" aria-label={a.cancel} className="ms-auto grid size-9 place-items-center rounded-md hover:bg-white/15"><X className="size-5" aria-hidden /></Link>}
        </div>

        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-4">
            <Section icon={Info} title="Informations" cols={inline ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 xl:grid-cols-3"}>
            <L label={a.f.name} className="sm:col-span-2">
              <input name="name" defaultValue={product?.name} className="input" required aria-invalid={!!errs.name} />{err("name")}
            </L>
            <L label={a.f.reference}>
              <input name="reference" defaultValue={product?.reference} className="input" dir="ltr" aria-invalid={!!errs.reference} />
              {err("reference") ?? <Hint>{a.f.referenceHint}</Hint>}
            </L>
            <L label={a.f.family}>
              <input type="hidden" name="family" value={family} />
              {newFamily
                ? <span className="flex gap-2"><input value={family} onChange={(e) => setFamily(e.target.value)} placeholder={a.f.newFamily} autoFocus className="input min-w-0 flex-1" />
                    <button type="button" className="btn shrink-0" onClick={() => { setNewFamily(false); setFamily(product?.family ?? ""); }} aria-label={a.cancel}><X className="size-4" aria-hidden /></button></span>
                : <span className="flex gap-2">
                    <select value={family} onChange={(e) => (e.target.value === NEW ? (setNewFamily(true), setFamily("")) : setFamily(e.target.value))} className="input min-w-0 flex-1">
                      <option value="">{a.f.noFamily}</option>
                      {families.map((f) => <option key={f} value={f}>{f}</option>)}
                      <option value={NEW}>+ {a.f.newFamily}</option>
                    </select>
                    <button type="button" className="btn shrink-0 text-red-700" onClick={() => setFamily("")} aria-label={a.f.clearFamily} title={a.f.clearFamily}><X className="size-4" aria-hidden /></button>
                  </span>}
            </L>
            <L label={a.f.supplier}>
              <select name="supplierId" defaultValue={product?.supplierId ?? ""} className="input">
                <option value="">—</option>{suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </L>
            <L label={a.f.location}><input name="location" defaultValue={product?.location} className="input" /></L>
            <L label={a.f.unit}><input name="unit" defaultValue={product?.unit} maxLength={30} className="input" /></L>
            </Section>
            <Section icon={Tag} title="Prix" cols="sm:grid-cols-2 xl:grid-cols-4">
            <L label={a.f.purchasePrice}><input name="purchasePrice" inputMode="decimal" value={buy} onChange={(e) => setBuy(e.target.value)} placeholder="0,00" className="input bg-yellow-50 font-semibold" dir="ltr" />{err("purchasePrice")}</L>
            <L label={a.f.sellingPrice}><input name="sellingPrice" inputMode="decimal" value={sell} onChange={(e) => setSell(e.target.value)} placeholder="0,00" className="input bg-green-50 font-semibold" dir="ltr" />{err("sellingPrice")}</L>
            <L label={`${a.f.margin} %`}>
              <span className={`flex h-11 items-center justify-between rounded-lg border px-3 font-bold tabular-nums ${b !== null && s !== null && s < b ? "border-red-200 bg-red-50 text-red-700" : "border-slate-200 bg-slate-50 text-slate-800"}`} dir="ltr">
                <span>{pct}</span><span className="text-xs font-normal text-slate-500">{margin}</span>
              </span>
            </L>
            <L label={a.f.vatRate}><input name="vatRate" inputMode="decimal" defaultValue={product?.vatRate ?? 0} dir="ltr" className="input" />{err("vatRate")}</L>
            <L label={a.f.packPrice}><input name="packPrice" inputMode="decimal" defaultValue={product ? centsToInput(product.packPrice) : ""} placeholder="0,00" dir="ltr" className="input" />{err("packPrice")}</L>
            </Section>
            <Section icon={Boxes} title="Stock & colis" cols={inline ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 xl:grid-cols-3"}>
            <Check name="stockManagementEnabled" checked={stockOn} onChange={setStockOn} label={a.f.stockManagement} hint={a.f.stockManagementHint} />
            {stockOn && (
              <>
                <L label={a.f.quantity}><input name="quantity" inputMode="decimal" defaultValue={product?.quantity ?? 0} dir="ltr" className="input" />{err("quantity")}</L>
                <L label={a.f.alertQuantity}><input name="alertQuantity" inputMode="decimal" defaultValue={product?.alertQuantity ?? 0} dir="ltr" className="input" />{err("alertQuantity")}</L>
              </>
            )}
            {!stockOn && <input type="hidden" name="alertQuantity" value={product?.alertQuantity ?? 0} />}
            <L label={a.f.packQuantity}><input name="packQuantity" inputMode="numeric" defaultValue={product?.packQuantity ?? 1} dir="ltr" className="input" />{err("packQuantity") ?? <Hint>{a.f.packQuantityHint}</Hint>}</L>
            <L label={a.f.cartonQuantity}>
              <span className="flex gap-2">
                <input name="cartonQuantity" inputMode="decimal" value={cartons} onChange={(e) => setCartons(e.target.value)} dir="ltr" className="input min-w-0 flex-1" />
                <button type="button" onClick={calcCartons} className="btn shrink-0" title={inline ? `${a.f.calcCartons} : ${a.f.calcCartonsHint}` : a.f.calcCartonsHint}><Calculator className="size-4" aria-hidden />{inline ? <span className="sr-only">{a.f.calcCartons}</span> : a.f.calcCartons}</button>
              </span>
              {err("cartonQuantity")}
            </L>
            <L label={a.f.signalDays}><input name="signalDays" inputMode="numeric" defaultValue={product?.signalDays ?? 0} dir="ltr" className="input" />{err("signalDays")}</L>
            </Section>
            <Section icon={Settings2} title="Options" cols="sm:grid-cols-2">
            <Check name="isFavorite" defaultChecked={product?.isFavorite} label={a.f.favorite} hint={a.f.favoriteHint} />
            <Check name="soldByWeight" defaultChecked={product?.soldByWeight} label={a.f.weight} hint={a.f.weightHint} />
            </Section>
          </div>

          <Section icon={Tag} title={a.tabs.tarif} cols="grid-cols-1">
            <p className="text-sm text-slate-600">{a.f.tarifHelp}</p>
            {priceTypes.length === 0 && <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500">{a.f.noTypes}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {priceTypes.map((pt) => (
                <L key={pt.id} label={pt.name}>
                  <input name={`tariff_${pt.id}`} inputMode="decimal" dir="ltr" placeholder={sell || "0,00"} className="input bg-green-50"
                    defaultValue={product?.tariffPrices[pt.id] !== undefined ? centsToInput(product.tariffPrices[pt.id]) : ""} />
                </L>
              ))}
            </div>
            {err("tariffPrices")}
            <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
              <L label={a.f.newType} className="min-w-48 flex-1"><input value={newType} onChange={(e) => setNewType(e.target.value)} maxLength={60} className="input"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addType(); } }} /></L>
              <button type="button" className="btn h-11" disabled={!newType.trim()} onClick={() => void addType()}>+ {a.f.addType}</button>
              {typeErr && <span role="alert" className="w-full text-xs text-red-700">{typeErr}</span>}
            </div>
          </Section>

          <Section icon={Barcode} title={a.tabs.barcode} cols="grid-cols-1">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium text-slate-700">{a.f.barcodes}</legend>
              {barcodes.map((v, i) => (
                <div key={i} className="flex gap-2">
                  <input name="barcodes" value={v} dir="ltr" aria-label={`${a.f.barcodes} ${i + 1}`} className="input"
                    onChange={(e) => setBarcodes(barcodes.map((x, j) => (j === i ? e.target.value : x)))} />
                  <button type="button" className="btn shrink-0" onClick={() => setBarcodes(barcodes.length > 1 ? barcodes.filter((_, j) => j !== i) : [""])}>{a.f.remove}</button>
                </div>
              ))}
              {err("barcodes")}
              <button type="button" className="btn self-start" onClick={() => setBarcodes([...barcodes, ""])}>{a.f.addBarcode}</button>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <L label={a.f.packBarcode}><input name="packBarcode" defaultValue={product?.packBarcode} dir="ltr" className="input" />{err("packBarcode")}</L>
            </div>
          </Section>

          <Section icon={Layers} title={a.tabs.components} cols="grid-cols-1">
            {comps.length === 0 && <p className="text-sm text-slate-500">{a.f.noComponents}</p>}
            {comps.map((c, i) => (
              <div key={i} className="flex flex-wrap gap-2">
                <input name="componentRef" value={c.reference} placeholder={a.f.componentRef} aria-label={a.f.componentRef} className="input min-w-0 flex-[2_1_180px]"
                  onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, reference: e.target.value } : x)))} />
                <input name="componentQty" value={c.quantity} inputMode="decimal" placeholder={a.f.componentQty} aria-label={a.f.componentQty} className="input min-w-0 flex-[1_1_100px]"
                  onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} />
                <button type="button" className="btn" onClick={() => setComps(comps.filter((_, j) => j !== i))}>{a.f.remove}</button>
              </div>
            ))}
            {err("components")}
            <button type="button" className="btn self-start" onClick={() => setComps([...comps, { reference: "", quantity: "1" }])}>{a.f.addComponent}</button>
          </Section>
        </div>

        <div className="flex flex-col gap-2 lg:sticky lg:top-4 lg:self-start">
          <div className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white transition hover:border-[#16456b]`}>
            {image
              ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={image} alt={a.f.image} className="size-full object-contain" />
                  <button type="button" onClick={() => setImage("")} aria-label={a.f.removeImage} className="absolute end-2 top-2 rounded-full bg-red-600 p-1 text-white"><X className="size-4" aria-hidden /></button></>
              : <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 text-sm text-slate-500 hover:text-[#16456b]"><span className="grid size-14 place-items-center rounded-full bg-blue-50 text-[#16456b]"><ImagePlus className="size-7" aria-hidden /></span>{a.f.image}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} /></label>}
          </div>
          {err("image")}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-emerald-50 p-3 text-emerald-800"><span className="block text-xs">{a.f.margin}</span><strong dir="ltr" className="text-lg tabular-nums">{margin}</strong></div>
            <div className="rounded-lg bg-blue-50 p-3 text-[#16456b]"><span className="block text-xs">{a.marginPct}</span><strong dir="ltr" className="text-lg tabular-nums">{pct}</strong></div>
          </div>
        </div>
        </div>

        {/* Pied : boutons */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
          {onCancel ? <button type="button" onClick={onCancel} className="btn h-12 min-w-36 font-semibold text-red-700 hover:bg-red-50"><X className="size-5" strokeWidth={3} aria-hidden />{a.cancel}</button>
            : <Link href="/articles" className="btn h-12 min-w-36 font-semibold text-red-700 hover:bg-red-50"><X className="size-5" strokeWidth={3} aria-hidden />{a.cancel}</Link>}
          <button className="inline-flex h-12 min-w-44 items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-gradient-to-b from-emerald-500 to-emerald-700 px-5 font-semibold text-white shadow-md hover:from-emerald-600 hover:to-emerald-800 disabled:opacity-60" disabled={pending}>
            <CheckIcon className="size-5" strokeWidth={3} aria-hidden />{pending ? a.saving : a.save}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Bloc titré de la fiche (même style que « Nouveau produit » de la caisse). */
function Section({ icon: Icon, title, cols, children }: { icon: typeof Info; title: string; cols: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <legend className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wide text-[#16456b]"><Icon className="size-3.5" aria-hidden />{title}</legend>
      <div className={`grid gap-3 ${cols}`}>{children}</div>
    </fieldset>
  );
}
function L({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`flex flex-col gap-1.5 text-sm font-medium text-slate-700 ${className}`}>{label}{children}</label>;
}
function Hint({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-normal text-slate-500">{children}</span>;
}
function Check({ name, label, hint, checked, defaultChecked, onChange }: {
  name: string; label: string; hint: string; checked?: boolean; defaultChecked?: boolean; onChange?: (v: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
      <input type="checkbox" name={name} className="mt-0.5 size-4"
        {...(onChange ? { checked, onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.checked) } : { defaultChecked })} />
      <span className="flex flex-col gap-0.5"><span className="font-medium">{label}</span><span className="text-xs text-slate-500">{hint}</span></span>
    </label>
  );
}
