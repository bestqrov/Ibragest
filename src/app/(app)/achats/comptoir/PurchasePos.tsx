"use client";

import { Check, Delete, LogOut, Plus, Trash2, Truck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import type { LiteProduct } from "@/components/ProductPicker";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { isValidQty, lineTotal } from "@/lib/saleCalc";
import { lookupProductsAction } from "../../lookup";
import { NewProduct, useUnknownTerm } from "../../caisse/NewProduct";
import { createPurchaseAction } from "../actions";

type Line = { p: LiteProduct; qty: number; cost: number };
const PAD = "bg-[#1f3a5f] hover:bg-[#2a4d7d] active:bg-[#34609a] text-white disabled:opacity-40";

/** Achat comptoir (« AA Store ») : écran caisse côté fournisseur — scan, pavé numérique, Qte / Prix, ☐ Retour, F1 valider. */
export function PurchasePos({ t, lang, suppliers, families, canAddProduct, showCost }: { t: Dict; lang: Lang; families: string[]; canAddProduct: boolean; showCost: boolean; suppliers: { id: string; name: string; code: string }[] }) {
  const a = t.purchases, c = t.caisse, P = a.pos;
  const m = (v: number) => formatMoney(v, lang);
  const [lines, setLines] = useState<Line[]>([]);
  const [sel, setSel] = useState(-1);
  const [pad, setPad] = useState("");
  const [scan, setScan] = useState("");
  // Code inconnu : fenêtre de création de l'article
  const [unknown, setUnknown] = useState<{ term: string; typing: boolean } | null>(null);
  const [results, setResults] = useState<LiteProduct[]>([]);
  const searching = useRef(false);
  const [supplierId, setSupplierId] = useState("");
  const [isReturn, setIsReturn] = useState(false);
  useUnknownTerm(scan, canAddProduct && !isReturn && !unknown, (term) => { if (searching.current) return; setResults([]); setScan(""); setMsg(null); setUnknown({ term, typing: true }); });
  const [docType, setDocType] = useState<"" | "br" | "achat">("");
  const [versement, setVersement] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string; id?: string } | null>(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [pending, start] = useTransition();
  const scanRef = useRef<HTMLInputElement>(null);
  const focus = () => setTimeout(() => scanRef.current?.focus(), 0);

  const total = lines.reduce((s, l) => s + lineTotal({ quantity: l.qty, unitPrice: l.cost }), 0);
  const vers = versement.trim() === "" ? total : parseMoney(versement);
  const reste = vers === null ? total : Math.max(0, total - vers);
  const rendu = vers === null ? 0 : Math.max(0, vers - total);

  const add = (p: LiteProduct, qty = 1) => {
    setMsg(null);
    setLines((ls) => {
      const i = ls.findIndex((l) => l.p.productId === p.productId);
      if (i >= 0) { setSel(i); return ls.map((l, j) => (j === i ? { ...l, qty: l.qty + qty } : l)); }
      setSel(ls.length);
      return [...ls, { p, qty, cost: p.purchasePrice }];
    });
    setResults([]); setScan(""); focus();
  };
  const onScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = scan.trim();
    if (!term) return;
    searching.current = true;
    const r = await lookupProductsAction(term).finally(() => { searching.current = false; });
    if (r.length === 1) add(r[0]);
    else if (!r.length && canAddProduct && !isReturn) { setResults([]); setScan(""); setMsg(null); setUnknown({ term, typing: false }); }
    else { setResults(r); if (!r.length) setMsg({ ok: false, text: t.common.noResult }); }
  };
  const press = (k: string) => setPad((v) => (k === "<" ? v.slice(0, -1) : k === "c" ? "" : (v + k).slice(0, 12)));
  const applyQty = () => {
    const q = Number(pad.replace(",", "."));
    if (sel < 0 || !isValidQty(q)) return;
    setLines(lines.map((l, i) => (i === sel ? { ...l, qty: q } : l))); setPad(""); focus();
  };
  const applyPrice = () => {
    const v = parseMoney(pad);
    if (sel < 0 || v === null) return;
    setLines(lines.map((l, i) => (i === sel ? { ...l, cost: v } : l))); setPad(""); focus();
  };
  const plus = () => { if (sel >= 0) setLines(lines.map((l, i) => (i === sel ? { ...l, qty: l.qty + 1 } : l))); };
  const remove = () => { if (sel < 0) return; setLines(lines.filter((_, i) => i !== sel)); setSel(Math.min(sel, lines.length - 2)); };
  const reset = () => { setLines([]); setSel(-1); setPad(""); setVersement(""); setIsReturn(false); setKey(crypto.randomUUID()); focus(); };

  const validate = () => {
    if (!lines.length || pending) return;
    if (vers === null) return setMsg({ ok: false, text: a.err.invalidPayment });
    if (reste > 0 && !supplierId) return setMsg({ ok: false, text: a.err.supplierRequired });
    const win = docType ? window.open("", "_blank") : null;
    start(async () => {
      const res = await createPurchaseAction({
        supplierId: supplierId || null, supplierInvoice: "", date: "", note: "", paid: Math.min(vers, total), key, vatRate: 0, stamp: 0, payMethod: "cash", isReturn,
        lines: lines.map((l) => ({ productId: l.p.productId, quantity: l.qty, unitCost: l.cost, newSellingPrice: null })),
      });
      if ("error" in res) { win?.close(); return setMsg({ ok: false, text: (a.err as Record<string, string>)[res.error] ?? t.common.serverError }); }
      if (win) win.location.href = `/achats/${res.id}/print?type=${docType}&auto=1`;
      setMsg({ ok: true, text: `${isReturn ? P.returned : P.saved} ${res.number}`, id: res.id });
      reset();
    });
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (unknown !== null) { if (e.key === "F1" || e.key === "F11") e.preventDefault(); return; }
      if (e.key === "F1") { e.preventDefault(); validate(); }
      if (e.key === "F11") { e.preventDefault(); reset(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-3 bg-[#0f1d30] p-3 text-white">
      <header className="grid gap-2 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div className={`flex items-center justify-between gap-4 rounded-lg px-5 py-2 ${isReturn ? "bg-red-700" : "bg-emerald-700"}`}>
          <span className="text-sm font-semibold uppercase">{isReturn ? P.returnTotal : c.total}</span>
          <span className="text-4xl font-extrabold tabular-nums">{m(total)}</span>
        </div>
        <form onSubmit={onScan} className="relative flex gap-2">
          <input ref={scanRef} autoFocus value={scan} onChange={(e) => setScan(e.target.value)} placeholder={a.addPh} aria-label={c.barcode} className="input h-14 min-w-0 flex-1 bg-white text-lg text-slate-900" />
          {results.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-auto rounded-lg bg-white text-slate-900 shadow-xl">
              {results.map((r) => <li key={r.productId}><button type="button" onClick={() => add(r)} className="flex w-full justify-between gap-3 px-4 py-2 text-start hover:bg-slate-100"><span>{r.name}<span className="ms-2 text-xs text-slate-500">{r.reference}</span></span><span className="tabular-nums">{m(r.purchasePrice)}</span></button></li>)}
            </ul>
          )}
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Truck className="size-5 text-slate-300" aria-hidden />
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label={a.supplier} className="input h-14 w-56 bg-white text-slate-900">
            <option value="">{a.noSupplier}</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
          </select>
          <label className="flex h-14 items-center gap-2 rounded-lg bg-white/10 px-3 font-semibold"><input type="checkbox" checked={isReturn} onChange={(e) => setIsReturn(e.target.checked)} className="size-5" />{P.retour}</label>
          <select value={docType} onChange={(e) => setDocType(e.target.value as "" | "br" | "achat")} aria-label={P.docType} className="input h-14 w-48 bg-white text-slate-900">
            <option value="">{P.docType} : —</option><option value="br">{P.docs.br}</option><option value="achat">{P.docs.achat}</option>
          </select>
        </div>
      </header>
      {msg && <p role="status" className={`rounded-lg px-4 py-2 text-sm font-semibold ${msg.ok ? "bg-emerald-600" : "bg-red-600"}`}>{msg.text}{msg.id && <Link href={`/achats/${msg.id}`} className="ms-3 underline">{P.open}</Link>}</p>}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-h-64 overflow-auto rounded-lg bg-white text-slate-900">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[#1f3a5f] text-xs uppercase text-white">
              <tr><th className="px-3 py-2 text-end">{t.common.quantity}</th><th className="px-3 py-2 text-start">Réf</th><th className="px-3 py-2 text-start">{P.designation}</th><th className="px-3 py-2 text-end">{a.unitCost}</th><th className="px-3 py-2 text-end">{t.common.total}</th></tr>
            </thead>
            <tbody>
              {lines.length === 0 && <tr><td colSpan={5} className="px-3 py-10 text-center text-slate-500">{a.empty}</td></tr>}
              {lines.map((l, i) => (
                <tr key={l.p.productId} onClick={() => setSel(i)} className={`cursor-pointer border-t border-slate-100 ${sel === i ? "bg-amber-100" : "hover:bg-slate-50"}`}>
                  <td className="px-3 py-2 text-end font-bold tabular-nums">{l.qty}</td><td className="px-3 py-2 text-slate-500">{l.p.reference}</td>
                  <td className="px-3 py-2 font-medium">{l.p.name}</td><td className="px-3 py-2 text-end tabular-nums">{m(l.cost)}</td>
                  <td className="px-3 py-2 text-end font-semibold tabular-nums">{m(lineTotal({ quantity: l.qty, unitPrice: l.cost }))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <aside className="flex flex-col gap-2">
          <div className="rounded-lg bg-white/10 p-3 text-sm">
            <label className="flex items-center justify-between gap-2">{isReturn ? P.received : c.pay.versement}
              <input value={versement} onChange={(e) => setVersement(e.target.value)} placeholder={centsToInput(total)} inputMode="decimal" dir="ltr" className="input h-10 w-32 bg-white text-end text-slate-900" /></label>
            <div className="mt-2 flex justify-between"><span>{c.pay.rendu}</span><span className="tabular-nums">{m(rendu)}</span></div>
            <div className={`flex justify-between ${reste > 0 ? "font-bold text-amber-300" : ""}`}><span>{c.pay.reste}</span><span className="tabular-nums">{m(reste)}</span></div>
          </div>
          <output className="h-12 rounded-lg bg-black/40 px-3 text-end text-2xl font-bold leading-[3rem] tabular-nums" dir="ltr">{pad || "0"}</output>
          <div className="grid grid-cols-3 gap-2">
            {["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ",", "<"].map((k) => (
              <button key={k} type="button" onClick={() => press(k)} className={`h-12 rounded-lg text-xl font-bold ${PAD}`}>{k === "<" ? <Delete className="mx-auto size-5" aria-label="<" /> : k}</button>
            ))}
            <button type="button" onClick={() => press("c")} className={`h-12 rounded-lg text-lg font-bold ${PAD}`}>C</button>
            <button type="button" onClick={applyQty} disabled={sel < 0} className={`h-12 rounded-lg text-lg font-bold ${PAD}`}>{c.qty}</button>
            <button type="button" onClick={applyPrice} disabled={sel < 0} className={`h-12 rounded-lg text-lg font-bold ${PAD}`}>{c.price}</button>
            <button type="button" onClick={plus} disabled={sel < 0} aria-label="+" className={`grid h-12 place-items-center rounded-lg ${PAD}`}><Plus className="size-6 text-green-400" aria-hidden /></button>
            <button type="button" onClick={remove} disabled={sel < 0} aria-label={t.common.remove} className={`grid h-12 place-items-center rounded-lg ${PAD}`}><Trash2 className="size-6 text-red-400" aria-hidden /></button>
            <Link href="/achats" aria-label="OFF" className={`grid h-12 place-items-center rounded-lg ${PAD}`}><LogOut className="size-6" aria-hidden /></Link>
          </div>
          <button type="button" onClick={validate} disabled={!lines.length || pending}
            className={`flex h-16 items-center justify-center gap-2 rounded-lg text-xl font-extrabold disabled:opacity-50 ${isReturn ? "bg-red-600 hover:bg-red-500" : "bg-emerald-600 hover:bg-emerald-500"}`}>
            <Check className="size-6" aria-hidden />{pending ? t.common.saving : `F1 · ${P.validate}`}
          </button>
          <p className="text-center text-xs text-slate-400">F1 {P.validate} · F11 {P.clear}</p>
        </aside>
      </div>
      {unknown !== null && (
        <NewProduct t={t} term={unknown.term} typing={unknown.typing} families={families} suppliers={suppliers} showCost={showCost} purchase
          onClose={() => { setUnknown(null); focus(); }}
          onCreated={async (p, qty) => {
            setUnknown(null);
            const lite = (await lookupProductsAction(p.reference)).find((x) => x.productId === p.productId);
            if (lite) { add(lite, qty); setMsg({ ok: true, text: `${p.name} ✓` }); }
            else { setScan(p.name); focus(); }
          }} />
      )}
    </div>
  );
}
