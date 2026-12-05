"use client";

import { CheckCircle2, FileText, PackageSearch, Receipt } from "lucide-react";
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
  productNotFound: "Article introuvable.", alreadyBilled: "Un des bons est déjà facturé : rechargez la page.", server: "Erreur du serveur.",
};

/** Facture d'un client : on coche ses bons non facturés et on peut ajouter des lignes (qui sortent du stock). */
export function InvoiceForm({ t, lang, clients, initialClient, initialBons, today }: {
  t: Dict; lang: Lang; clients: { id: string; name: string; code: string }[]; initialClient: string; initialBons: BonRow[]; today: string;
}) {
  const router = useRouter();
  const m = (v: number) => formatMoney(v, lang);
  const [clientId, setClientId] = useState(initialClient);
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

  const submit = () => {
    setErr("");
    if (!clientId) return setErr(ERR.clientRequired);
    const lines = rows.map(parse);
    if (lines.some((l) => !l)) return setErr(ERR.invalidLine);
    if (!picked.size && !lines.length) return setErr(ERR.empty);
    start(async () => {
      const r = await createInvoiceAction({ clientId, date, note, saleIds: [...picked], lines: lines as NonNullable<(typeof lines)[number]>[] });
      if ("error" in r) return setErr(ERR[r.error] ?? ERR.server);
      window.open(`/imprimer-facture/${r.id}?auto=1`, "_blank");
      router.push(`/factures?client=${clientId}`);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {err && <Notice kind="err">{err}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card overflow-hidden">
            <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 pt-4 pb-3 font-bold"><Receipt className="size-5 text-blue-600" aria-hidden />Bons non facturés
              <span className="ms-auto rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">{picked.size} / {bons.length}</span></h2>
            {!clientId ? <p className="px-6 py-8 text-center text-slate-500">Choisissez un client.</p>
              : !bons.length ? <p className="px-6 py-8 text-center text-slate-500">{pending ? "…" : "Aucun bon à facturer pour ce client."}</p> : (
                <div className="max-h-80 overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="w-10 px-4 py-2.5"><input type="checkbox" aria-label="Tout cocher" className="size-4" checked={picked.size === bons.length}
                          onChange={(e) => setPicked(e.target.checked ? new Set(bons.map((b) => b.id)) : new Set())} /></th>
                        <th className="px-4 py-2.5 text-start">N° bon</th><th className="px-4 py-2.5 text-start">{t.common.date}</th>
                        <th className="px-4 py-2.5 text-end">Articles</th><th className="px-4 py-2.5 text-end">{t.common.total}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bons.map((b) => (
                        <tr key={b.id} onClick={() => toggle(b.id)} className={`cursor-pointer border-t border-slate-100 ${picked.has(b.id) ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                          <td className="px-4 py-2"><input type="checkbox" className="size-4" checked={picked.has(b.id)} onChange={() => toggle(b.id)} onClick={(e) => e.stopPropagation()} aria-label={b.saleNumber} /></td>
                          <td className="px-4 py-2 font-semibold">{b.saleNumber}</td>
                          <td className="px-4 py-2">{dateFmt(b.date, lang)}</td>
                          <td className="px-4 py-2 text-end tabular-nums">{b.count}</td>
                          <td className="px-4 py-2 text-end font-semibold tabular-nums">{m(b.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </section>

          <section className="card overflow-hidden">
            <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 pt-4 pb-3 font-bold"><PackageSearch className="size-5 text-emerald-600" aria-hidden />Lignes ajoutées
              <span className="ms-2 text-xs font-normal text-slate-500">(sortent du stock, le solde du client ne change pas)</span></h2>
            <div className="border-b border-slate-100 p-4"><ProductPicker placeholder="Scanner le code-barres ou taper le nom / la référence…" onPick={add} noResult={t.common.noResult} autoFocus={Boolean(clientId)} /></div>
            {rows.length > 0 && (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr><th className="px-4 py-2.5 text-start">{t.common.product}</th><th className="px-4 py-2.5 text-end">{t.common.quantity}</th><th className="px-4 py-2.5 text-end">Prix</th><th className="px-4 py-2.5 text-end">Remise</th><th className="px-4 py-2.5 text-end">{t.common.total}</th><th /></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const l = parse(r);
                    return (
                      <tr key={r.productId} className="border-t border-slate-100">
                        <td className="px-4 py-2"><span className="font-medium">{r.name}</span><span className="block text-xs text-slate-500">{r.reference}</span></td>
                        <td className="px-4 py-2 text-end"><input aria-label={t.common.quantity} value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-20 text-end" /></td>
                        <td className="px-4 py-2 text-end"><input aria-label="Prix" value={r.price} onChange={(e) => upd(i, "price", e.target.value)} inputMode="decimal" dir="ltr" className="input h-9 w-28 text-end" /></td>
                        <td className="px-4 py-2 text-end"><input aria-label="Remise" value={r.disc} onChange={(e) => upd(i, "disc", e.target.value)} placeholder="0,00" inputMode="decimal" dir="ltr" className="input h-9 w-24 text-end" /></td>
                        <td className="whitespace-nowrap px-4 py-2 text-end font-semibold tabular-nums">{l ? m(lineTotal(l)) : "—"}</td>
                        <td className="px-2 py-2"><button type="button" className="btn h-9 px-3 text-red-700" aria-label={t.common.remove} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
          {/* Aperçu : tous les articles qui figureront sur la facture */}
          <section className="card overflow-hidden">
            <h2 className="flex items-center gap-2 border-b border-slate-100 px-4 pt-4 pb-3 font-bold"><FileText className="size-5 text-indigo-600" aria-hidden />Articles de la facture
              <span className="ms-auto rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">{invoiceLines.length}</span></h2>
            {!invoiceLines.length ? <p className="px-6 py-8 text-center text-slate-500">Cochez des bons ou ajoutez des articles.</p> : (
              <div className="max-h-[26rem] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                    <tr><th className="px-4 py-2.5 text-start">N°</th><th className="px-4 py-2.5 text-start">Désignation</th><th className="px-4 py-2.5 text-start">Bon</th><th className="px-4 py-2.5 text-end">Qté</th><th className="px-4 py-2.5 text-end">P.U.</th><th className="px-4 py-2.5 text-end">Remise</th><th className="px-4 py-2.5 text-end">Montant</th></tr>
                  </thead>
                  <tbody>
                    {invoiceLines.map((l, k) => (
                      <tr key={k} className="border-t border-slate-100">
                        <td className="px-4 py-2 text-slate-500 tabular-nums">{k + 1}</td>
                        <td className="px-4 py-2"><span className="font-medium">{l.name}</span>{l.reference && <span className="ms-2 text-xs text-slate-500">{l.reference}</span>}</td>
                        <td className="px-4 py-2 text-xs">{l.bon ? <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">{l.bon}</span> : <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">ajouté</span>}</td>
                        <td className="px-4 py-2 text-end tabular-nums">{l.quantity}</td>
                        <td className="whitespace-nowrap px-4 py-2 text-end tabular-nums">{m(l.unitPrice)}</td>
                        <td className="whitespace-nowrap px-4 py-2 text-end tabular-nums">{l.discount ? m(l.discount) : ""}</td>
                        <td className="whitespace-nowrap px-4 py-2 text-end font-semibold tabular-nums">{m(l.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="card flex flex-col gap-3 p-5">
          <h2 className="flex items-center gap-2 font-bold"><FileText className="size-5 text-blue-600" aria-hidden />Facture</h2>
          <Field label="Client">
            <select value={clientId} onChange={(e) => changeClient(e.target.value)} className="input">
              <option value="">—</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
            </select>
          </Field>
          <Field label={t.common.date}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
          <p className="text-xs text-slate-500">Le numéro de facture est attribué à l&apos;enregistrement.</p>
          <Field label={t.common.note} hint={t.common.optional}><input value={note} onChange={(e) => setNote(e.target.value)} className="input" /></Field>
          <dl className="flex flex-col gap-1 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Bons ({picked.size})</dt><dd className="tabular-nums">{m(bonsTotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Lignes ajoutées</dt><dd className="tabular-nums">{m(linesTotal)}</dd></div>
          </dl>
          <div className="flex items-center justify-between rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 px-4 py-3 text-white shadow-md">
            <span className="font-medium">{t.common.total}</span><span className="text-2xl font-extrabold tabular-nums">{m(bonsTotal + linesTotal)}</span>
          </div>
          <button type="button" onClick={submit} disabled={pending || !clientId || (!picked.size && !rows.length)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-blue-600 to-indigo-700 font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-50">
            <CheckCircle2 className="size-5" aria-hidden />{pending ? t.common.saving : "Enregistrer et imprimer"}
          </button>
        </aside>
      </div>
    </div>
  );
}
