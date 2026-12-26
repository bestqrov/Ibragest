"use client";

import { CheckCircle2, FileText, PackageSearch, Receipt, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ProductPicker, type LiteProduct } from "@/components/ProductPicker";
import { dateFmt, Field, Notice } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import type { BonRow } from "@/lib/invoices";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { isValidQty, lineTotal } from "@/lib/saleCalc";
import { createInvoiceAction, unbilledAction } from "../actions";

type Row = { productId: string; name: string; reference: string; qty: string; price: string; disc: string };
const ERR: Record<string, string> = {
  clientRequired: "Choisissez un client.", empty: "Cochez au moins un bon ou ajoutez une ligne.", invalidLine: "Une ligne contient une valeur invalide.",
  productNotFound: "Article introuvable.", alreadyBilled: "Un des bons est déjà facturé : rechargez la page.", negative: "Les retours dépassent les ventes : ajoutez un autre bon, ou imprimez l'avoir depuis le bon.", server: "Erreur du serveur.",
};

/** Facture d'un client : on coche ses bons non facturés et on peut ajouter des lignes (qui sortent du stock). */
export function InvoiceForm({ t, lang, clients, initialClient, initialBons, today, vatRate }: {
  vatRate: number; t: Dict; lang: Lang; clients: { id: string; name: string; code: string }[]; initialClient: string; initialBons: BonRow[]; today: string;
}) {
  const router = useRouter();
  const m = (v: number) => formatMoney(v, lang);
  const [clientId, setClientId] = useState(initialClient);
  const [freeMode, setFreeMode] = useState(false);
  const [free, setFree] = useState({ name: "", ice: "", address: "", phone: "" });
  const [bons, setBons] = useState(initialBons);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initialBons.map((b) => b.id)));
  const [rows, setRows] = useState<Row[]>([]);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  // Panier envoyé depuis la caisse (menu « … » → Crée une facture)
  useEffect(() => {
    const raw = localStorage.getItem("ibragest.invoiceCart");
    if (!raw) return;
    localStorage.removeItem("ibragest.invoiceCart");
    try {
      const c = JSON.parse(raw) as { clientId: string; at: number; lines: { productId: string; name: string; reference: string; quantity: number; unitPrice: number; discount: number }[] };
      if (c.clientId !== initialClient || Date.now() - c.at > 10 * 60_000) return;
      setRows(c.lines.map((l) => ({ productId: l.productId, name: l.name, reference: l.reference, qty: String(l.quantity).replace(".", ","), price: centsToInput(l.unitPrice), disc: l.discount ? centsToInput(l.discount) : "" })));
    } catch { /* panier illisible : ignoré */ }
  }, [initialClient]);
  const [pending, start] = useTransition();

  const changeClient = (id: string) => {
    setClientId(id); setBons([]); setPicked(new Set()); setErr("");
    if (id) start(async () => { const b = await unbilledAction(id); setBons(b); setPicked(new Set(b.map((x) => x.id))); });
  };
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const add = (p: LiteProduct) => setRows((rs) => {
    const i = rs.findIndex((r) => r.productId === p.productId);
    if (i >= 0) return rs.map((r, j) => (j === i ? { ...r, qty: String(Number(r.qty.replace(",", ".")) + 1 || 1) } : r));
    return [...rs, { productId: p.productId, name: p.name, reference: p.reference, qty: "1", price: centsToInput(p.sellingPrice), disc: "" }];
  });
  const upd = (i: number, k: "qty" | "price" | "disc", v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const parse = (r: Row) => {
    const q = Number(r.qty.replace(",", ".")), p = parseMoney(r.price), d = r.disc.trim() ? parseMoney(r.disc) : 0;
    return isValidQty(q) && p !== null && d !== null ? { productId: r.productId, quantity: q, unitPrice: p, discount: d } : null;
  };
  const invoiceLines = [
    ...bons.filter((b) => picked.has(b.id)).flatMap((b) => b.items.map((i) => ({ ...i, bon: b.saleNumber }))),
    ...rows.flatMap((r) => { const l = parse(r); return l ? [{ name: r.name, reference: r.reference, quantity: l.quantity, unitPrice: l.unitPrice, discount: l.discount, lineTotal: lineTotal(l), bon: "" }] : []; }),
  ];
  const bonsTotal = bons.filter((b) => picked.has(b.id)).reduce((s, b) => s + b.total, 0);
  const linesTotal = rows.reduce((s, r) => { const l = parse(r); return l ? s + lineTotal(l) : s; }, 0);

  const ttc = bonsTotal + linesTotal;
  const ht = vatRate ? Math.round(ttc / (1 + vatRate / 100)) : ttc;
  const totalDisc = invoiceLines.reduce((a, l) => a + (l.discount ?? 0), 0);
  const ready = freeMode || Boolean(clientId);
  const switchMode = (f: boolean) => { setFreeMode(f); setErr(""); if (f) { setPicked(new Set()); } else if (clientId) setPicked(new Set(bons.map((b) => b.id))); };

  const submit = () => {
    setErr("");
    if (!ready) return setErr(ERR.clientRequired);
    const lines = rows.map(parse);
    if (lines.some((l) => !l)) return setErr(ERR.invalidLine);
    if (!picked.size && !lines.length) return setErr(ERR.empty);
    start(async () => {
      const r = await createInvoiceAction({ clientId: freeMode ? "" : clientId, free: freeMode ? free : undefined, date, note, saleIds: freeMode ? [] : [...picked], lines: lines as NonNullable<(typeof lines)[number]>[] });
      if ("error" in r) return setErr(ERR[r.error] ?? ERR.server);
      window.open(`/imprimer-facture/${r.id}`, "_blank");
      router.push(freeMode ? "/factures" : `/factures?client=${clientId}`);
    });
  };

  const seg = (on: boolean) => `flex-1 rounded-md px-3 py-1.5 text-sm font-semibold ${on ? "bg-indigo-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"}`;
  const head = "sticky top-0 z-10 bg-slate-100 text-[0.6875rem] uppercase tracking-wide text-slate-600";
  return (
    <div className="flex flex-col gap-3">
      {err && <Notice kind="err">{err}</Notice>}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Client" color="bg-indigo-700">
          <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1" role="radiogroup">
            <button type="button" role="radio" aria-checked={!freeMode} className={seg(!freeMode)} onClick={() => switchMode(false)}>Client enregistré</button>
            <button type="button" role="radio" aria-checked={freeMode} className={seg(freeMode)} onClick={() => switchMode(true)}>Client libre</button>
          </div>
          {!freeMode ? (
            <Field label="Client">
              <select value={clientId} onChange={(e) => changeClient(e.target.value)} className="input">
                <option value="">— Choisir un client —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            </Field>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nom du client" className="sm:col-span-2"><input value={free.name} onChange={(e) => setFree({ ...free, name: e.target.value })} maxLength={150} autoFocus className="input" /></Field>
              <Field label="ICE"><input value={free.ice} onChange={(e) => setFree({ ...free, ice: e.target.value })} maxLength={30} dir="ltr" className="input" /></Field>
              <Field label="Téléphone"><input value={free.phone} onChange={(e) => setFree({ ...free, phone: e.target.value })} maxLength={40} type="tel" dir="ltr" className="input" /></Field>
              <Field label="Adresse" hint="Tous les champs sont facultatifs." className="sm:col-span-2"><input value={free.address} onChange={(e) => setFree({ ...free, address: e.target.value })} maxLength={300} className="input" /></Field>
            </div>
          )}
        </Panel>
        <Panel title="Facture" color="bg-sky-700">
          <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">Le numéro de facture est attribué à l&apos;enregistrement.</p>
          <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
          <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
        </Panel>
      </div>

      {!freeMode && (
        <Band icon={Receipt} title="Bons non facturés" color="bg-blue-700" badge={`${picked.size} / ${bons.length}`}>
          {!clientId ? <p className="px-6 py-6 text-center text-sm text-slate-500">Choisissez un client pour voir ses bons.</p>
            : !bons.length ? <p className="px-6 py-6 text-center text-sm text-slate-500">{pending ? "…" : "Aucun bon à facturer pour ce client."}</p> : (
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-sm">
                  <thead className={head}>
                    <tr>
                      <th className="w-10 px-3 py-2.5"><input type="checkbox" aria-label="Tout cocher" className="size-4" checked={picked.size === bons.length}
                        onChange={(e) => setPicked(e.target.checked ? new Set(bons.map((b) => b.id)) : new Set())} /></th>
                      <th className="px-3 py-2.5 text-start">N° bon</th><th className="px-3 py-2.5 text-start">{t.common.date}</th>
                      <th className="px-3 py-2.5 text-end">Articles</th><th className="px-3 py-2.5 text-end">{t.common.total}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bons.map((b) => (
                      <tr key={b.id} onClick={() => toggle(b.id)} className={`cursor-pointer border-b border-slate-100 ${picked.has(b.id) ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                        <td className="px-3 py-1.5"><input type="checkbox" className="size-4" checked={picked.has(b.id)} onChange={() => toggle(b.id)} onClick={(e) => e.stopPropagation()} aria-label={b.saleNumber} /></td>
                        <td className="px-3 py-1.5 font-semibold">{b.saleNumber}</td>
                        <td className="px-3 py-1.5">{dateFmt(b.date, lang)}</td>
                        <td className="px-3 py-1.5 text-end tabular-nums">{b.count}</td>
                        <td className="px-3 py-1.5 text-end font-semibold tabular-nums">{m(b.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </Band>
      )}

      <Band icon={PackageSearch} title="Ajouter des articles" color="bg-teal-700" note="sortent du stock, le solde du client ne change pas">
        <div className="border-b border-slate-200 bg-slate-50 p-3"><ProductPicker placeholder="Scanner le code-barres ou taper le nom / la référence…" onPick={add} noResult={t.common.noResult} autoFocus={ready} /></div>
        {rows.length > 0 && (
          <table className="w-full text-sm">
            <thead className={head}>
              <tr><th className="px-3 py-2.5 text-start">{t.common.product}</th><th className="px-3 py-2.5 text-end">{t.common.quantity}</th><th className="px-3 py-2.5 text-end">Prix</th><th className="px-3 py-2.5 text-end">Remise</th><th className="px-3 py-2.5 text-end">{t.common.total}</th><th className="w-12" /></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const l = parse(r);
                return (
                  <tr key={r.productId} className="border-b border-slate-100 even:bg-slate-50/50">
                    <td className="px-3 py-1.5"><span className="font-semibold">{r.name}</span><span className="block text-xs text-slate-500" dir="ltr">{r.reference}</span></td>
                    <td className="px-3 py-1.5 text-end"><input aria-label={t.common.quantity} value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} inputMode="decimal" dir="ltr" className={`input h-9 w-20 text-end ${l ? "" : "border-red-400"}`} /></td>
                    <td className="px-3 py-1.5 text-end"><input aria-label="Prix" value={r.price} onChange={(e) => upd(i, "price", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-28 text-end" /></td>
                    <td className="px-3 py-1.5 text-end"><input aria-label="Remise" value={r.disc} onChange={(e) => upd(i, "disc", e.target.value)} placeholder="0,00" inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-end font-bold tabular-nums">{l ? m(lineTotal(l)) : "—"}</td>
                    <td className="px-2 py-1.5"><button type="button" className="grid size-9 place-items-center rounded-md text-red-600 hover:bg-red-50" aria-label={t.common.remove} title={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="size-4" aria-hidden /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Band>

      <Band icon={FileText} title="Articles de la facture" color="bg-slate-700" badge={String(invoiceLines.length)}>
        {!invoiceLines.length ? <p className="px-6 py-8 text-center text-sm text-slate-500">{freeMode ? "Ajoutez des articles." : "Cochez des bons ou ajoutez des articles."}</p> : (
          <div className="max-h-[22rem] overflow-auto">
            <table className="w-full text-sm">
              <thead className={head}>
                <tr><th className="w-10 px-3 py-2.5 text-start">#</th><th className="px-3 py-2.5 text-start">Désignation</th><th className="px-3 py-2.5 text-start">Bon</th><th className="px-3 py-2.5 text-end">Qté</th><th className="px-3 py-2.5 text-end">P.U.</th><th className="px-3 py-2.5 text-end">Remise</th><th className="px-3 py-2.5 text-end">Montant</th></tr>
              </thead>
              <tbody>
                {invoiceLines.map((l, k) => (
                  <tr key={k} className="border-b border-slate-100 even:bg-slate-50/50">
                    <td className="px-3 py-1.5 text-slate-400 tabular-nums">{k + 1}</td>
                    <td className="px-3 py-1.5"><span className="font-medium">{l.name}</span>{l.reference && <span className="ms-2 text-xs text-slate-500">{l.reference}</span>}</td>
                    <td className="px-3 py-1.5 text-xs">{l.bon ? <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">{l.bon}</span> : <span className="rounded bg-teal-50 px-1.5 py-0.5 text-teal-700">ajouté</span>}</td>
                    <td className="px-3 py-1.5 text-end tabular-nums">{l.quantity}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">{m(l.unitPrice)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">{l.discount ? m(l.discount) : ""}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-end font-semibold tabular-nums">{m(l.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-stretch justify-end gap-1.5 border-t border-slate-200 bg-slate-50 px-3 py-2">
          {!freeMode && <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">Bons ({picked.size})</span><b className="text-sm tabular-nums" dir="ltr">{m(bonsTotal)}</b></span>}
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">Lignes ajoutées</span><b className="text-sm tabular-nums" dir="ltr">{m(linesTotal)}</b></span>
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">Total remise</span><b className="text-sm tabular-nums" dir="ltr">{m(totalDisc)}</b></span>
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">Total H.T</span><b className="text-sm tabular-nums" dir="ltr">{m(ht)}</b></span>
          <span className="flex min-w-28 flex-col rounded border border-slate-200 bg-white px-2.5 py-1 text-end"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-slate-500">TVA {vatRate} %</span><b className="text-sm tabular-nums" dir="ltr">{m(ttc - ht)}</b></span>
          <span className="flex min-w-36 flex-col rounded bg-indigo-700 px-3 py-1 text-end text-white shadow-sm"><span className="text-[0.625rem] font-semibold uppercase tracking-wide text-white/80">Total TTC</span><b className="text-base tabular-nums" dir="ltr">{m(ttc)}</b></span>
        </div>
      </Band>

      <div className="flex justify-end gap-2 rounded-sm border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <Link href="/factures" className="btn h-11">{t.common.cancel}</Link>
        <button type="button" onClick={submit} disabled={pending || !ready || (!picked.size && !rows.length)}
          className="inline-flex h-11 min-w-52 items-center justify-center gap-2 rounded-md bg-indigo-600 px-5 font-semibold text-white shadow hover:bg-indigo-700 disabled:opacity-50">
          <CheckCircle2 className="size-5" aria-hidden />{pending ? t.common.saving : "Enregistrer et imprimer"}
        </button>
      </div>
    </div>
  );
}

function Panel({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm">
      <h2 className={`${color} py-2 text-center font-semibold text-white`}>{title}</h2>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
    </section>
  );
}

function Band({ icon: Icon, title, color, badge, note, children }: { icon: typeof FileText; title: string; color: string; badge?: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-sm">
      <h2 className={`${color} flex items-center gap-2 px-4 py-2 font-semibold text-white`}><Icon className="size-5" aria-hidden />{title}
        {note && <span className="text-xs font-normal text-white/75">({note})</span>}
        {badge && <span className="ms-auto rounded-full bg-white/20 px-2.5 py-0.5 text-xs">{badge}</span>}</h2>
      {children}
    </section>
  );
}
