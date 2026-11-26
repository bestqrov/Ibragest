"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { Dict } from "@/i18n/dictionaries";
import type { ProductView } from "@/lib/products";
import { centsToInput, parseMoney } from "@/lib/money";
import { saveProductAction } from "./actions";

type Tab = "info" | "tarif" | "barcode" | "components";
const TAB_OF: Record<string, Tab> = {
  name: "info", reference: "info", quantity: "info", alertQuantity: "info", weight: "info",
  purchasePrice: "tarif", sellingPrice: "tarif", barcodes: "barcode", packBarcode: "barcode", packQuantity: "barcode", components: "components",
};

export function ProductForm({ t, product, families, saved }: { t: Dict; product: ProductView | null; families: string[]; saved: boolean }) {
  const a = t.articles;
  const [state, action, pending] = useActionState(saveProductAction, undefined);
  const errs = state?.errors ?? {};
  const firstErrTab = Object.keys(errs).map((k) => TAB_OF[k])[0];
  const [tab, setTab] = useState<Tab>("info");
  const active = firstErrTab && state ? firstErrTab : tab;

  const [stockOn, setStockOn] = useState(product?.stockManagementEnabled ?? true);
  const [buy, setBuy] = useState(product ? centsToInput(product.purchasePrice) : "");
  const [sell, setSell] = useState(product ? centsToInput(product.sellingPrice) : "");
  const [barcodes, setBarcodes] = useState<string[]>(product?.barcodes.length ? product.barcodes : [""]);
  const [comps, setComps] = useState(product?.components.map((c) => ({ reference: c.reference, quantity: String(c.quantity) })) ?? []);

  const b = parseMoney(buy), s = parseMoney(sell);
  const margin = b !== null && s !== null ? centsToInput(s - b) : "—";

  const err = (k: keyof typeof errs) => errs[k] && <span role="alert" className="text-xs font-normal text-red-700">{a.err[errs[k]!]}</span>;
  const tabs: Tab[] = ["info", "tarif", "barcode", "components"];

  return (
    <form action={action} className="flex flex-col gap-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      {saved && !state && <p role="status" className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">{a.saved}</p>}
      {state?.errors && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{a.formError}</p>}
      {state?.server && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{a.serverError}</p>}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div role="tablist" aria-label={a.editProduct} className="card flex gap-1 overflow-x-auto p-1.5 lg:w-52 lg:flex-col">
          {tabs.map((k) => (
            <button
              key={k} type="button" role="tab" aria-selected={active === k} onClick={() => { setTab(k); }}
              className={`h-10 shrink-0 rounded-lg px-3 text-start text-sm font-medium ${active === k ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {a.tabs[k]}
              {Object.entries(errs).some(([f]) => TAB_OF[f] === k) && <span className="ms-2 text-red-600">•</span>}
            </button>
          ))}
        </div>

        <div className="card min-w-0 flex-1 p-5">
          <div role="tabpanel" hidden={active !== "info"} className="grid gap-4 sm:grid-cols-2">
            <L label={a.f.name} className="sm:col-span-2">
              <input name="name" defaultValue={product?.name} className="input" required aria-invalid={!!errs.name} />{err("name")}
            </L>
            <L label={a.f.reference}>
              <input name="reference" defaultValue={product?.reference} className="input" aria-invalid={!!errs.reference} />
              {err("reference") ?? <Hint>{a.f.referenceHint}</Hint>}
            </L>
            <L label={a.f.family}>
              <input name="family" list="families" defaultValue={product?.family} className="input" />
              <datalist id="families">{families.map((f) => <option key={f} value={f} />)}</datalist>
              <Hint>{a.f.familyHint}</Hint>
            </L>
            <Check name="stockManagementEnabled" checked={stockOn} onChange={setStockOn} label={a.f.stockManagement} hint={a.f.stockManagementHint} />
            <Check name="isFavorite" defaultChecked={product?.isFavorite} label={a.f.favorite} hint={a.f.favoriteHint} />
            {stockOn && (
              <>
                <L label={a.f.quantity}><input name="quantity" inputMode="decimal" defaultValue={product?.quantity ?? 0} className="input" />{err("quantity")}</L>
                <L label={a.f.alertQuantity}><input name="alertQuantity" inputMode="decimal" defaultValue={product?.alertQuantity ?? 0} className="input" />{err("alertQuantity")}</L>
              </>
            )}
            {!stockOn && <input type="hidden" name="alertQuantity" value={product?.alertQuantity ?? 0} />}
            <L label={a.f.weight}><input name="weight" inputMode="decimal" defaultValue={product?.weight ?? ""} className="input" />{err("weight")}</L>
            <L label={a.f.location}><input name="location" defaultValue={product?.location} className="input" /></L>
          </div>

          <div role="tabpanel" hidden={active !== "tarif"} className="grid gap-4 sm:grid-cols-2">
            <L label={a.f.purchasePrice}><input name="purchasePrice" inputMode="decimal" value={buy} onChange={(e) => setBuy(e.target.value)} placeholder="0,00" className="input" dir="ltr" />{err("purchasePrice")}</L>
            <L label={a.f.sellingPrice}><input name="sellingPrice" inputMode="decimal" value={sell} onChange={(e) => setSell(e.target.value)} placeholder="0,00" className="input" dir="ltr" />{err("sellingPrice")}</L>
            <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm sm:col-span-2">
              <span className="text-slate-600">{a.f.margin} : </span><strong dir="ltr">{margin}</strong>
            </p>
          </div>

          <div role="tabpanel" hidden={active !== "barcode"} className="flex flex-col gap-4">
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
              <L label={a.f.packQuantity}><input name="packQuantity" inputMode="numeric" defaultValue={product?.packQuantity ?? 1} className="input" />{err("packQuantity") ?? <Hint>{a.f.packQuantityHint}</Hint>}</L>
            </div>
          </div>

          <div role="tabpanel" hidden={active !== "components"} className="flex flex-col gap-3">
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
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Link href="/articles" className="btn">{a.cancel}</Link>
        <button className="btn btn-primary min-w-32" disabled={pending}>{pending ? a.saving : a.save}</button>
      </div>
    </form>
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
