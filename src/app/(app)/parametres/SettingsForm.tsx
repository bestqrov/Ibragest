"use client";

import { useActionState, useState } from "react";
import { Sparkles, FileUp, Database, ArrowDownToLine, ArrowUpFromLine, Building2, Monitor, Plus, X, Printer as PrinterIcon, Store, Trash2, Upload, type LucideIcon } from "lucide-react";
import { AppDialog } from "@/components/AppDialog";
import { Field, Notice } from "@/components/ui";
import { centsToInput } from "@/lib/money";
import type { BackupRow } from "@/lib/backup";
import type { AiKeyInfo } from "@/lib/aiKey";
import { AiPanel } from "./AiPanel";
import { BackupPanel } from "./BackupPanel";
import { PriceTypes } from "./PriceTypes";
import type { Dict } from "@/i18n/dictionaries";
import type { SettingsData } from "@/models/Settings";
import { FONT_KEYS, FONT_SIZES, PAPERS, PRINTER_ROLES, type Printer, type PrinterRole } from "@/lib/fonts";
import { CITIES } from "@/lib/prayer";
import { reasonLabel } from "@/lib/stockReasons";
import { saveLogoAction, saveSettingsAction } from "./actions";

const FONT_LABELS: Record<string, string> = { inter: "Inter", roboto: "Roboto", opensans: "Open Sans", cairo: "Cairo (عربي)", tajawal: "Tajawal (عربي)", kufi: "Noto Kufi (عربي)", almarai: "Almarai (عربي)" };
type Tab = "company" | "print" | "import" | "database" | "ai";
const TABS: { key: Tab; icon: LucideIcon }[] = [
  { key: "company", icon: Building2 }, { key: "print", icon: PrinterIcon }, { key: "import", icon: FileUp }, { key: "database", icon: Database }, { key: "ai", icon: Sparkles },
];

export function SettingsForm({ t, s, lang, backups, priceTypes, aiKey, startTab }: { t: Dict; s: SettingsData; lang: "fr" | "ar"; backups: BackupRow[]; priceTypes: { id: string; name: string }[]; aiKey: AiKeyInfo; startTab: Tab }) {
  const p = t.settings;
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  const [tab, setTab] = useState<Tab>(startTab);
  const [font, setFont] = useState<string>(s.fontFamily);
  const [size, setSize] = useState<number>(s.fontSize);
  const [logo, setLogo] = useState(s.logo);
  const [logoErr, setLogoErr] = useState(false);
  const [logoState, setLogoState] = useState<"" | "saving" | "saved" | "failed">("");
  const [logoDel, setLogoDel] = useState(false);
  /** Enregistre tout de suite le logo ; en cas d'échec, l'ancien reste affiché. */
  const storeLogo = async (next: string) => {
    setLogoState("saving");
    const r = await saveLogoAction(next).catch(() => ({ ok: false }));
    if (r.ok) setLogo(next);
    setLogoState(r.ok ? "saved" : "failed");
  };
  const [reasons, setReasons] = useState<string[]>(s.stockReasons);
  const [reason, setReason] = useState("");
  const addReason = () => {
    const r = reason.trim();
    if (r && !reasons.some((x) => x.toLowerCase() === r.toLowerCase())) setReasons([...reasons, r]);
    setReason("");
  };
  const [printers, setPrinters] = useState<Printer[]>(s.printers);
  const setPrinter = (i: number, patch: Partial<Printer>) => setPrinters((ps) => ps.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  /** Réduit le logo (600 px, 320 px s'il reste trop lourd) pour les documents et la base, puis l'enregistre. */
  function pickLogo(file: File | undefined) {
    setLogoErr(false); setLogoState("");
    if (!file || !file.type.startsWith("image/")) { if (file) setLogoErr(true); return; }
    const img = new Image();
    img.onload = () => {
      const at = (max: number) => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL("image/png");
      };
      const big = at(600);
      void storeLogo(big.length <= 600_000 ? big : at(320));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setLogoErr(true);
    img.src = URL.createObjectURL(file);
  }

  // Comme Gesfots : « Paramètrage » regroupe société, affichage, caisse et fidélité.
  const panel = (k: Tab | "display" | "sales") => ((k === "display" || k === "sales" ? tab === "company" : tab === k) ? "flex flex-col gap-6" : "hidden");
  return (
    <form action={action} className="card overflow-hidden">
      {/* Onglets */}
      <div role="tablist" className="grid grid-cols-2 border-b border-slate-200 sm:grid-cols-5">
        {TABS.map(({ key, icon: Icon }) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`flex items-center justify-center gap-2 border-b-[3px] px-3 py-4 text-sm font-semibold transition sm:text-base ${
              tab === key ? "border-brand-600 bg-brand-50/70 text-brand-700" : "border-transparent text-slate-600 hover:bg-slate-50"}`}>
            <Icon className="size-5" aria-hidden />{key === "ai" ? p.aiKey.tab : p.tabs[key]}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-6 p-5 sm:p-8">
        {state?.ok && <Notice kind="ok">{t.common.saved}</Notice>}
        {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}

        {/* Société */}
        <div className={panel("company")}>
          <Head title={p.tabs.company} sub={p.tabSub.company} />
          <Box title={p.logoBox} icon={Building2} tint>
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="grid size-40 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white p-2">
                {logo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={logo} alt={p.logo} className="max-h-full max-w-full object-contain" />
                  : <span className="flex flex-col items-center gap-2 text-sm text-slate-400"><Building2 className="size-12" strokeWidth={1.5} aria-hidden />{p.noLogo}</span>}
              </div>
              <div className="flex flex-col items-start gap-3">
                <p className="text-slate-600">{p.logoIntro}</p>
                <div className="flex flex-wrap gap-2">
                  <label className="btn btn-primary h-12 cursor-pointer px-5 text-base"><Upload className="size-5" aria-hidden />{p.logoChoose}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={logoState === "saving"} onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                  {logo && <button type="button" className="btn h-12 text-red-700" disabled={logoState === "saving"} onClick={() => setLogoDel(true)}><Trash2 className="size-4" aria-hidden />{p.logoRemove}</button>}
                </div>
                <span className="text-sm text-slate-500">{p.logoHint}</span>
                {logoState === "saving" && <span role="status" className="text-sm text-slate-600">{t.common.saving}</span>}
                {logoState === "saved" && <span role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">✓ {logo ? p.logoSaved : p.logoRemoved}</span>}
                {logoState === "failed" && <span role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{p.logoFailed}</span>}
                {logoDel && <AppDialog title={p.logoRemove} message={p.logoConfirm} confirmLabel={p.logoRemove} cancelLabel={t.articles.cancel}
                  onClose={() => setLogoDel(false)} onConfirm={() => { setLogoDel(false); void storeLogo(""); }} />}
                {logoErr && <span role="alert" className="text-sm text-red-700">{p.logoBad}</span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-8 gap-y-2">
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="logoOnTicket" defaultChecked={s.logoOnTicket} className="size-4" /> {p.logoOnTicket}</label>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="logoOnInvoice" defaultChecked={s.logoOnInvoice} className="size-4" /> {p.logoOnInvoice}</label>
            </div>
          </Box>
          <Box title={p.company} icon={Store}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label={p.companyName}><input name="companyName" defaultValue={s.companyName} className="input" /></Field>
              <Field label={p.activity}><input name="activity" defaultValue={s.activity} className="input" /></Field>
              <Field label={p.phone}><input name="phone" dir="ltr" defaultValue={s.phone} className="input" /></Field>
              <Field label="Email"><input name="email" type="email" dir="ltr" defaultValue={s.email} className="input" /></Field>
              <Field label={p.address} className="sm:col-span-2 xl:col-span-1"><input name="address" defaultValue={s.address} className="input" /></Field>
              <Field label="RC"><input name="rc" dir="ltr" defaultValue={s.rc} className="input" /></Field>
              <Field label="NIF / ICE"><input name="ice" dir="ltr" defaultValue={s.ice} className="input" /></Field>
              <Field label="AI"><input name="ai" dir="ltr" defaultValue={s.ai} className="input" /></Field>
              <Field label="NIS"><input name="nis" dir="ltr" defaultValue={s.nis} className="input" /></Field>
              <Field label="RIB" className="sm:col-span-2"><input name="rib" dir="ltr" defaultValue={s.rib} className="input" /></Field>
              {!s.rc && !s.ice && !s.ai && !s.nis && !s.rib && s.taxIds && <><input type="hidden" name="taxIds" value={s.taxIds} /><p className="text-xs text-amber-800 sm:col-span-2 xl:col-span-3">{p.oldTaxIds} {s.taxIds}</p></>}
              <Field label={p.ticketFooter}><input name="ticketFooter" defaultValue={s.ticketFooter} className="input" /></Field>
            </div>
          </Box>
          <Box title={p.defaultSearch} icon={Store}>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="defaultSearch" value="barcode" defaultChecked={s.defaultSearch !== "name"} className="size-4" /> {p.searchBarcode}</label>
              <label className="flex items-center gap-2"><input type="radio" name="defaultSearch" value="name" defaultChecked={s.defaultSearch === "name"} className="size-4" /> {p.searchName}</label>
            </div>
            <p className="text-xs text-slate-500">{p.defaultSearchHint}</p>
          </Box>
        </div>

        {/* Impression */}
        <div className={panel("print")}>
          <Head title={p.tabs.print} sub={p.tabSub.print} />
          <Box title={p.printers} icon={PrinterIcon} tint>
            <p className="text-sm text-slate-600">{p.printersHint}</p>
            <input type="hidden" name="printers" value={JSON.stringify(printers)} />
            {printers.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white py-6 text-center text-sm text-slate-500">{p.noPrinters}</p>}
            {printers.map((pr, i) => (
              <div key={i} className="grid items-end gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-[2fr_1.4fr_1fr_0.7fr_auto]">
                <Field label={p.printerName}><input value={pr.name} onChange={(e) => setPrinter(i, { name: e.target.value })} required maxLength={80} className="input" placeholder="EPSON TM-T20" /></Field>
                <Field label={p.printerRole}>
                  <select value={pr.role} onChange={(e) => { const role = e.target.value as PrinterRole; setPrinter(i, { role, paper: PAPERS[role][0] }); }} className="input">
                    {PRINTER_ROLES.map((r) => <option key={r} value={r}>{p.roles[r]}</option>)}
                  </select>
                </Field>
                <Field label={p.printerPaper}>
                  <select value={pr.paper} onChange={(e) => setPrinter(i, { paper: e.target.value })} className="input">
                    {PAPERS[pr.role].map((x) => <option key={x} value={x}>{x === "rouleau" ? p.rouleau : /^\d+$/.test(x) ? `${x} mm` : x}</option>)}
                  </select>
                </Field>
                <Field label={p.printerCopies}>
                  <select value={pr.copies} onChange={(e) => setPrinter(i, { copies: Number(e.target.value) })} className="input">
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </Field>
                <button type="button" aria-label={p.printerDel} title={p.printerDel} className="btn text-red-700" onClick={() => setPrinters((ps) => ps.filter((_, k) => k !== i))}><Trash2 className="size-4" aria-hidden /></button>
              </div>
            ))}
            <button type="button" className="btn btn-primary self-start" onClick={() => setPrinters((ps) => [...ps, { name: "", role: ps.some((x) => x.role === "ticket") ? "facture" : "ticket", paper: ps.some((x) => x.role === "ticket") ? "A4" : "80", copies: 1 }])}>
              <Plus className="size-4" aria-hidden />{p.printerAdd}
            </button>
            <fieldset className="flex flex-wrap items-center gap-4 text-sm"><legend className="mb-1 font-semibold">{p.tablePaper}</legend>
              {(["A4", "ticket"] as const).map((v) => <label key={v} className="flex items-center gap-2"><input type="radio" name="tablePaper" value={v} defaultChecked={s.tablePaper === v} className="size-4" />{v === "A4" ? "A4" : "Ticket"}</label>)}
            </fieldset>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="preview" defaultChecked={!s.autoPrintTicket} className="size-4" /> {p.preview}<span className="text-xs text-slate-500">{p.previewHint}</span></label>
          </Box>
          <Box title={p.invoice}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={p.vatRate} hint={p.vatHint}>
                <div className="relative">
                  <input name="vatRate" type="number" min={0} max={100} step="0.01" defaultValue={s.vatRate} inputMode="decimal" className="input pe-9 text-end" />
                  <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-slate-500">%</span>
                </div>
              </Field>
              <Field label={p.invoiceFooter}><input name="invoiceFooter" defaultValue={s.invoiceFooter} className="input" /></Field>
            </div>
          </Box>
        </div>

        {/* Affichage */}
        <div className={panel("display")}>
          
          <Box title={p.display} icon={Monitor} tint>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={p.fontFamily}>
                <select name="fontFamily" value={font} onChange={(e) => setFont(e.target.value)} className="input">
                  {FONT_KEYS.map((k) => <option key={k} value={k}>{FONT_LABELS[k]}</option>)}
                </select>
              </Field>
              <Field label={p.fontSize}>
                <select name="fontSize" value={size} onChange={(e) => setSize(Number(e.target.value))} className="input">
                  {FONT_SIZES.map((v) => <option key={v} value={v}>{v} %</option>)}
                </select>
              </Field>
            </div>
            <Field label={p.prayerCity} className="max-w-sm">
              <select name="prayerCity" defaultValue={s.prayerCity} className="input">
                {Object.entries(CITIES).map(([k, c]) => <option key={k} value={k}>{lang === "ar" ? c.ar : c.fr}</option>)}
              </select>
            </Field>
            <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4" style={{ fontFamily: `var(--font-${font})`, fontSize: `${(15 * size) / 100}px` }}>{p.fontPreview}</p>
          </Box>
        </div>

        {/* Caisse et stock */}
        <div className={panel("sales")}>
          
          <Box title={p.sales} icon={Store}>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="allowNegativeStock" defaultChecked={s.allowNegativeStock} className="mt-0.5 size-4" />
              <span><span className="font-medium">{p.allowNegativeStock}</span><span className="block text-xs text-slate-500">{p.allowNegativeHint}</span></span>
            </label>
          </Box>
          <Box title={p.priceTypes.title} icon={Store}>
            <PriceTypes t={t} initial={priceTypes} />
          </Box>
          <Box title={p.loyalty} icon={Store}>
            <p className="text-xs text-slate-500">{p.loyaltyHint}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={p.loyaltyThreshold}><input name="loyaltyThreshold" inputMode="decimal" dir="ltr" defaultValue={s.loyaltyThreshold ? centsToInput(s.loyaltyThreshold) : ""} placeholder="0,00" className="input" /></Field>
              <Field label={p.loyaltyBonus}><input name="loyaltyBonus" inputMode="decimal" dir="ltr" defaultValue={s.loyaltyBonus ? centsToInput(s.loyaltyBonus) : ""} placeholder="0,00" className="input" /></Field>
            </div>
          </Box>
          <Box title={p.stockReasons} icon={ArrowDownToLine} tint>
            <p className="flex items-center gap-2 text-sm text-slate-600"><ArrowUpFromLine className="size-4 shrink-0 text-slate-400" aria-hidden />{p.reasonsIntro}</p>
            <input type="hidden" name="stockReasons" value={reasons.join("\n")} />
            {reasons.length === 0
              ? <p className="rounded-lg border border-dashed border-slate-300 bg-white py-6 text-center text-sm text-slate-500">{p.reasonsEmpty}</p>
              : (
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {reasons.map((r, i) => (
                    <li key={r} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white py-2 ps-3 pe-1.5 shadow-sm">
                      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-brand-50 text-xs font-bold text-brand-700">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{reasonLabel(r, lang)}</span>
                      <button type="button" aria-label={`${p.reasonDel} : ${r}`} title={p.reasonDel} onClick={() => setReasons(reasons.filter((x) => x !== r))}
                        className="grid size-8 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"><X className="size-4" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            <div className="flex max-w-xl gap-2">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={60} placeholder={p.reasonPh} aria-label={p.reasonPh}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addReason(); } }} className="input" />
              <button type="button" onClick={addReason} disabled={!reason.trim() || reasons.length >= 50} className="btn btn-primary shrink-0"><Plus className="size-4" aria-hidden />{p.reasonAdd}</button>
            </div>
          </Box>
        </div>

        <div className={panel("import")}>
          <Head title={p.tabs.import} sub={p.tabSub.import} />
          <div className="grid gap-3 sm:grid-cols-3">
            {([["products", p.importKinds.products], ["clients", p.importKinds.clients], ["suppliers", p.importKinds.suppliers]] as const).map(([k, label]) => (
              <a key={k} href={`/import?type=${k}`} className="card flex items-center gap-3 p-4 font-semibold hover:bg-slate-50"><FileUp className="size-6 text-brand-600" aria-hidden />{label}</a>
            ))}
          </div>
          <p className="text-sm text-slate-500">{p.importHint}</p>
        </div>

        <div className={panel("database")}>
          <Head title={p.tabs.database} sub={p.tabSub.database} />
          <BackupPanel t={t} initial={backups} autoBackup={s.autoBackup} />
        </div>

        <div className={panel("ai")}>
          <Head title={p.aiKey.tab} sub={p.aiKey.sub} />
          <AiPanel t={t} lang={lang} initial={aiKey} />
        </div>

        {/* La clé IA a son propre bouton : elle n'est pas enregistrée par ce formulaire */}
        <div className={tab === "ai" ? "hidden" : "flex justify-end border-t border-slate-100 pt-5"}>
          <button className="btn btn-primary h-12 px-8 text-base" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
        </div>
      </div>
    </form>
  );
}

function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1 text-slate-500">{sub}</p>
    </div>
  );
}

function Box({ title, icon: Icon, children, tint }: { title: string; icon?: LucideIcon; children: React.ReactNode; tint?: boolean }) {
  return (
    <section className={`flex flex-col gap-5 rounded-xl border p-5 sm:p-6 ${tint ? "border-blue-200 bg-gradient-to-br from-blue-50/80 to-indigo-50/60" : "border-slate-200 bg-white"}`}>
      <h3 className="flex items-center gap-2 text-lg font-bold">{Icon && <Icon className="size-5 text-slate-600" aria-hidden />}{title}</h3>
      {children}
    </section>
  );
}
