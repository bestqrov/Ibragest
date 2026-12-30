"use client";

import {
  Check, ChevronDown, ChevronsLeft, ChevronsRight, Contact, Delete, FilePlus2, List, LogOut, Pause, Printer, Recycle, Search, Trash2, Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteClientAction } from "../_parties/actions";
import { AppDialog } from "@/components/AppDialog";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { fmt, type Dict, type Lang } from "@/i18n/dictionaries";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import { grossTotal, isValidQty, lineTotal, pctDiscount, saleTotal } from "@/lib/saleCalc";
import type { HeldSummary, PosProduct } from "@/lib/sales";
import {
  catalogAction, checkoutAction, deleteProductAction, quickEditAction, deleteHeldAction, holdAction, listHeldAction, openHeldAction, openSaleByNumberAction, neighborSaleAction, searchAction,
} from "./actions";
import { NewProduct, useUnknownTerm } from "./NewProduct";
import { ProductSheet } from "./ProductSheet";
import { NumberPad } from "./NumberPad";
import { ClientDocs, DOCS, docUrl, type DocType } from "./ClientDocs";
import { isNetError, localCatalog, localSearch, useOffline, withTimeout, type TicketSale } from "./offline";
import { LocalPrint, OfflineBadge } from "./OfflinePanel";

/** pct = remise saisie en % : le montant (discount) suit la quantité et le prix. Seul le montant est enregistré. */
type Line = PosProduct & {
  quantity: number; discount: number; pct?: number; basePrice?: number;
  /** Article repris au client dans ce bon (quantité gardée positive ici) ; damaged = abîmé, pas remis en stock. */
  ret?: boolean; damaged?: boolean;
};
const follow = (l: Line): Line => (l.pct ? { ...l, discount: pctDiscount(l, l.pct) } : l);
const pctText = (n: number) => String(n).replace(".", ",");
type CellField = "qty" | "name" | "price" | "remise";
/** local = vente gardée sur ce PC (hors ligne), imprimable sans serveur. */
type Msg = { kind: "ok" | "err" | "info"; text: string; ticketId?: string; doc?: DocType; local?: TicketSale } | null;
const OFF_MSG = "Indisponible sans internet. La vente, elle, continue : validez normalement.";
const NO_DATA = "Pas de connexion, et les articles n'ont pas encore été gardés sur ce PC : ouvrez la caisse une fois avec internet.";
class NoData extends Error {}
type EditSale = { id: string; saleNumber: string; versement: number; lines: Line[]; client: { id: string; name: string } | null };
type ClientOpt = { id: string; name: string; code: string; balance: number; priceTypeId?: string | null };
/** Prix selon le type de tarif du client (TypeTarif_Produit), sinon prix de vente. */
const priceFor = (p: { unitPrice: number; tariffs?: Record<string, number> }, typeId: string | null | undefined) => (typeId ? p.tariffs?.[typeId] : undefined) ?? p.unitPrice;

const PAD = "bg-[#3b2f6e] hover:bg-[#4a3b88] active:bg-[#5a49a3] text-white disabled:opacity-40 disabled:hover:bg-[#3b2f6e]";

/** Délai maximum (ms) entre deux Entrée pour valider la vente. */
const DOUBLE_ENTER = 600;
/** Touche Entrée gardée enfoncée : ne compte qu'une fois. */
const noRepeat = (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.repeat) e.preventDefault(); };
const EMPTY_DRAFT = { name: "", quantity: "1", purchasePrice: "", sellingPrice: "" };
const DRAFT_INPUT = "h-8 w-full min-w-0 rounded border border-slate-300 bg-white px-1.5 text-slate-900 placeholder:text-slate-400";

export function Pos({ t, lang, initialCatalog, clients, families, suppliers, initialHeld, canEditPrice, canDiscount = false, canReturn = true, canEditProduct = false, canEditStock = false, canClients = false, canSales = false, canAddProduct, showCost, autoPrint, userName, defaultSearch = "barcode", initialEdit = null }: {
  t: Dict; lang: Lang; initialCatalog: PosProduct[]; clients: ClientOpt[]; families: string[]; suppliers: { id: string; name: string }[]; initialHeld: HeldSummary[];
  canEditPrice: boolean; canDiscount?: boolean; canReturn?: boolean; canEditProduct?: boolean; canEditStock?: boolean; canClients?: boolean; canSales?: boolean; canAddProduct: boolean; showCost: boolean; autoPrint: boolean; userName: string; defaultSearch?: "barcode" | "name";
  initialEdit?: EditSale | null;
}) {
  const c = t.caisse;
  const V = c.v;
  const money = (v: number) => formatMoney(v, lang);
  // Hors ligne : recherche dans la copie locale, ventes gardées sur ce PC puis envoyées au retour d'internet
  const off = useOffline();
  const live = !off.offline;
  const [printing, setPrinting] = useState<TicketSale | null>(null);
  const donePrint = useCallback(() => setPrinting(null), []);

  // Panier
  const [lines, setLines] = useState<Line[]>(() => initialEdit?.lines.map((l) => ({ ...l, basePrice: l.unitPrice })) ?? []);
  // Bon validé ouvert depuis l'historique pour modification
  const [edit0, setEdit0] = useState<{ id: string; saleNumber: string } | null>(initialEdit ? { id: initialEdit.id, saleNumber: initialEdit.saleNumber } : null);
  const [sel, setSel] = useState(-1);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [clientId, setClientId] = useState(initialEdit?.client?.id ?? "");
  const [doc, setDoc] = useState<DocType>("ticket");
  const [askDoc, setAskDoc] = useState(false);
  const [showDocs, setShowDocs] = useState(false);
  const closeDocs = useCallback(() => { setShowDocs(false); setTimeout(() => scanRef.current?.focus(), 0); }, []);
  // Liste des articles
  const [catalog, setCatalog] = useState(initialCatalog);
  const [q, setQ] = useState("");
  const [family, setFamily] = useState("");
  const [fav, setFav] = useState(false);
  const [sort, setSort] = useState("name");
  // Produit additionnel : ligne libre de la vente, hors catalogue et hors stock
  const [draft, setDraft] = useState<typeof EMPTY_DRAFT | null>(null);
  const [draftErr, setDraftErr] = useState("");
  // Saisie
  const [scan, setScan] = useState("");
  // Code inconnu : fenêtre de création de l'article
  const [unknown, setUnknown] = useState<{ term: string; typing: boolean } | null>(null);
  useUnknownTerm(scan, canAddProduct && live && !unknown, (term) => { setScan(""); setMsg(null); setUnknown({ term, typing: true }); });
  const [autoAdd, setAutoAdd] = useState(true);
  /** Impression après validation (ce PC) : ON = page du document ouverte, OFF = rien n'est ouvert (réimpression possible depuis le message). */
  const [printOn, setPrintOn] = useState(true);
  /** Remise saisie en % ou en DH (choix gardé sur ce PC). */
  const [remiseUnit, setRemiseUnit] = useState<"pct" | "dh">("pct");
  const pickUnit = (u: "pct" | "dh") => { localStorage.setItem("ibragest.remiseUnit", u); setRemiseUnit(u); setMsg(null); };
  const [pad, setPad] = useState("");
  const [edit, setEdit] = useState<null | "qty" | "price" | "remise">(null);
  // Double-clic sur une case du bon : le curseur s'ouvre dans la case elle-même
  const [cell, setCell] = useState<{ i: number; k: CellField; v: string; bad?: boolean } | null>(null);
  const cellDone = useRef(false);
  // Clic droit sur un article du catalogue : menu puis fenêtre de correction (prix / stock en base)
  const [lineDel, setLineDel] = useState<{ i: number; name: string } | null>(null);
  const [lineMenu, setLineMenu] = useState<{ i: number; x: number; y: number } | null>(null);
  const [ctx, setCtx] = useState<{ p: PosProduct; x: number; y: number } | null>(null);
  const [fix, setFix] = useState<{ p: PosProduct; field: "price" | "stock"; value: string; err?: string } | null>(null);
  // Fiche Produit complète par-dessus la caisse (nom et prix d'avant, pour mettre à jour le panier)
  const [sheet, setSheet] = useState<{ id: string; name: string; price: number } | null>(null);
  const closeSheet = useCallback(() => { setSheet(null); setTimeout(() => scanRef.current?.focus(), 0); }, []);
  const [fixing, setFixing] = useState(false);
  // Menu « … » du client (comme Gesfots) ; après « Ajouter », le nouveau client est choisi au retour sur la caisse
  const router = useRouter();
  const [clientMenu, setClientMenu] = useState(false);
  const [delAsk, setDelAsk] = useState<{ id: string; name: string; err?: string } | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const confirmDelete = () => {
    if (!delAsk) return;
    setDelBusy(true);
    deleteClientAction(delAsk.id).then((r) => {
      setDelBusy(false);
      if (r === "ok") { setDelAsk(null); changeClient(""); setDoc("ticket"); router.refresh(); setMsg({ kind: "ok", text: "Client supprimé." }); }
      else setDelAsk({ ...delAsk, err: r === "used"
        ? `Impossible de supprimer « ${delAsk.name} » : ce client a des ventes, des versements ou un solde. Vous pouvez le rendre « Inactif » depuis Modifier.`
        : "Client introuvable." });
    });
  };
  // Clic droit sur un article : « Supprimer » avec confirmation
  const [delProd, setDelProd] = useState<{ p: PosProduct; err?: string } | null>(null);
  const [delProdBusy, setDelProdBusy] = useState(false);
  const confirmDeleteProduct = () => {
    if (!delProd) return;
    const { p } = delProd;
    setDelProdBusy(true);
    deleteProductAction(p.productId).then((r) => {
      setDelProdBusy(false);
      if (r === "ok") {
        setDelProd(null);
        setCatalog((cs) => cs.filter((x) => x.productId !== p.productId));
        setMsg({ kind: "ok", text: "Article supprimé." });
        focusScan();
      } else setDelProd({ p, err: r === "usedAsComponent" ? `Impossible de supprimer « ${p.name} » : cet article est composant d'un autre article.`
        : r === "forbidden" ? "Vous n'avez pas le droit de supprimer des articles." : "Article introuvable." });
    }).catch(() => { setDelProdBusy(false); setDelProd({ p, err: "Erreur du serveur, réessayez." }); });
  };
  const addingClient = useRef<Set<string> | null>(null);
  const [versement, setVersement] = useState(initialEdit ? centsToInput(initialEdit.versement) : "");
  const [held, setHeld] = useState(initialHeld);
  const [isReturn, setIsReturn] = useState(false);
  /** Les prochains articles ajoutés sont des retours, dans le même bon que la vente. */
  const [addRet, setAddRet] = useState(false);
  const [pay, setPay] = useState<{ key: string } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  /** Pavé « N° » : recherche d'un bon validé ; replace = bon trouvé, en attente de confirmation (le bon en cours serait perdu). */
  const [numPad, setNumPad] = useState<{ busy?: boolean; error?: string } | null>(null);
  const [replace, setReplace] = useState<EditSale | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [pending, start] = useTransition();
  const scanRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLInputElement>(null);
  const listBoxRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const lastEnter = useRef(0);
  const searching = useRef(0);
  const wantQty = useRef(false);
  /** Heure du dernier code envoyé : certaines douchettes envoient Entrée deux fois. */
  const lastScan = useRef(0);
  /** Texte F7 tapé depuis le dernier changement du bon : Entrée concerne alors la recherche, pas la ligne ni la vente. */
  const qTyped = useRef(false);
  useEffect(() => { qTyped.current = false; }, [lines, sel]);

  useEffect(() => {
    setAutoAdd(localStorage.getItem("ibragest.autoAdd") !== "0");
    setPrintOn(localStorage.getItem("ibragest.print") !== "0");
    setRemiseUnit(localStorage.getItem("ibragest.remiseUnit") === "dh" ? "dh" : "pct");
    setNow(new Date());
    const h = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(h);
  }, []);

  // F7 = liste des articles, F9 = encaisser
  // whole = tout le bon est un retour (case cochée, ou uniquement des lignes reprises) : montants affichés en positif, bon « R- ».
  // Sinon les lignes reprises se déduisent de la vente ; back = le net est en faveur du client.
  const whole = isReturn || (!edit0 && lines.length > 0 && lines.every((l) => l.ret));
  const total = useMemo(() => saleTotal(lines.map((l) => (l.ret && !whole ? { ...l, quantity: -l.quantity } : l))), [lines, whole]);
  const returned = whole ? 0 : saleTotal(lines.filter((l) => l.ret));
  const back = whole || total < 0;
  const openPay = useCallback(() => { if (lines.length) setPay({ key: crypto.randomUUID() }); }, [lines.length]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (unknown || sheet || numPad || replace) { if (e.key === "F7" || e.key === "F9") e.preventDefault(); return; }
      if (e.key === "F7") { e.preventDefault(); listRef.current?.focus(); }
      if (e.key === "F9") { e.preventDefault(); openPay(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [openPay, unknown, sheet, numPad, replace]);

  // Recharge la liste des articles quand un filtre change
  const { offline, snap, goOffline } = off;
  useEffect(() => {
    const id = ++seq.current;
    const h = setTimeout(async () => {
      const f = { q, family, fav, sort };
      if (offline) { if (snap && id === seq.current) setCatalog(localCatalog(snap, f, showCost)); return; }
      try {
        const r = await withTimeout(catalogAction(f), 8000);
        if (id === seq.current) setCatalog(r);
      } catch (e) { if (isNetError(e)) goOffline(); } // l'effet repart alors avec la copie locale
    }, 250);
    return () => clearTimeout(h);
  }, [q, family, fav, sort, offline, snap, goOffline, showCost]);
  /** Recherche par le serveur, ou dans la copie locale si internet ne répond pas. */
  const searchAny = async (term: string) => {
    if (off.offline) { if (!off.snap) throw new NoData(); return localSearch(off.snap, term, showCost); }
    try { return await withTimeout(searchAction(term), 6000); }
    catch (e) {
      if (!isNetError(e)) throw e;
      off.goOffline();
      if (!off.snap) throw new NoData();
      return localSearch(off.snap, term, showCost);
    }
  };
  /** Action qui exige le serveur (bons en attente…) : message clair sans internet. */
  const needNet = async (fn: () => Promise<void>) => {
    if (off.offline) return setMsg({ kind: "err", text: OFF_MSG });
    try { await fn(); }
    catch (e) {
      if (isNetError(e)) { off.goOffline(); setMsg({ kind: "err", text: OFF_MSG }); }
      else setMsg({ kind: "err", text: t.common.serverError });
    }
  };

  const focusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const focusScan = () => { clearTimeout(focusTimer.current); focusTimer.current = setTimeout(() => (defaultSearch === "name" ? listRef : scanRef).current?.focus(), 0); };
  const errText = (e: string, products?: string[]) =>
    e === "insufficientStock" ? fmt(c.err.insufficientStock, { p: (products ?? []).join(", ") }) : (c.err as Record<string, string>)[e] ?? c.err.server;

  const typeOf = (id: string) => clients.find((x) => x.id === id)?.priceTypeId ?? null;
  const add = (p: PosProduct, qty = 1) => {
    setMsg(null);
    const price = p.productId ? priceFor(p, typeOf(clientId)) : p.unitPrice;
    setLines((ls) => {
      const i = ls.findIndex((l) => l.productId === p.productId && l.unitPrice === price && !l.discount && Boolean(l.ret) === addRet && !l.damaged);
      if (i >= 0) { setSel(i); return ls.map((l, j) => (j === i ? { ...l, quantity: l.quantity + qty } : l)); }
      setSel(ls.length);
      return [...ls, { ...p, basePrice: p.unitPrice, unitPrice: price, quantity: qty, discount: 0, ...(addRet ? { ret: true } : {}) }];
    });
  };
  /** Changer de client applique son type de tarif aux lignes encore au prix automatique. */
  const changeClient = (id: string) => {
    const from = typeOf(clientId), to = typeOf(id);
    setClientId(id);
    if (from === to) return;
    setLines((ls) => ls.map((l) => {
      if (l.basePrice === undefined || l.discount) return l;
      const base = { unitPrice: l.basePrice, tariffs: l.tariffs };
      return l.unitPrice === priceFor(base, from) ? { ...l, unitPrice: priceFor(base, to) } : l;
    }));
  };

  const onScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = scan.trim();
    if (!term) return emptyEnter(Date.now());
    lastScan.current = Date.now();
    // Champ vidé tout de suite : un Entrée de plus pendant la recherche n'ajoute pas l'article deux fois
    setScan(""); lastEnter.current = 0; wantQty.current = false;
    searching.current++;
    let r: Awaited<ReturnType<typeof searchAction>>;
    try { r = await searchAny(term); }
    catch (e) { setScan(term); setMsg({ kind: "err", text: e instanceof NoData ? NO_DATA : t.common.serverError }); return; }
    finally { searching.current--; }
    const openQty = wantQty.current;
    wantQty.current = false;
    if (r.exact && autoAdd) { add(r.exact, r.exactQty); if (openQty) { setPad(""); setEdit("qty"); return; } }
    else if (!r.exact && !r.results.length && canAddProduct && !off.offline) { setMsg(null); setUnknown({ term, typing: false }); return; }
    else { setQ(term); qTyped.current = true; if (!r.results.length) setMsg({ kind: "err", text: c.noResult }); }
    focusScan();
  };
  /**
   * Entrée dans la recherche F7 (curseur placé là quand la recherche par défaut est « Désignation ») :
   * un code-barres exact, celui d'une douchette, ajoute l'article au bon au lieu de seulement filtrer la liste.
   */
  const listEnter = async (term: string) => {
    const at = Date.now(), typed = qTyped.current;
    // Le bon a pu changer pendant la recherche : enterRef lit toujours l'état affiché
    const noCode = () => { if (!typed) enterRef.current(at); };
    let r: Awaited<ReturnType<typeof searchAny>>;
    try { r = await searchAny(term); } catch { return noCode(); }
    if (!r.exact) return noCode();
    lastScan.current = Date.now();
    add(r.exact, r.exactQty);
    setQ("");
    listRef.current?.focus();
  };
  /**
   * Entrée sans code à chercher : 1 fois = quantité de la ligne sélectionnée, 2 fois de suite = valide la vente (comme ✓).
   * Le 2e Entrée arrive en général dans la fenêtre Quantité déjà ouverte : voir submitEdit.
   */
  const emptyEnter = (at: number) => {
    if (pending || at - lastScan.current < 150) return;
    const twice = at - lastEnter.current < DOUBLE_ENTER;
    lastEnter.current = at;
    if (searching.current) { wantQty.current = true; return; } // article pas encore dans le bon : jamais de validation
    if (twice) return enterValidate();
    const i = lines[sel] ? sel : lines.length - 1;
    if (i < 0) return;
    setSel(i); setPad(""); setMsg(null); setEdit("qty");
  };
  const enterRef = useRef(emptyEnter);
  useEffect(() => { enterRef.current = emptyEnter; });
  const enterValidate = () => { lastEnter.current = 0; endEdit(); quickValidate(); };
  /** OK / Entrée dans la fenêtre Qté / Prix / Remise. */
  const submitEdit = () => {
    if (edit === "qty" && !pad && Date.now() - lastEnter.current < DOUBLE_ENTER) return enterValidate();
    lastEnter.current = 0;
    applyEdit();
  };

  const closeDraft = () => { setDraft(null); setDraftErr(""); focusScan(); };
  const saveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || pending) return;
    if (!draft.name.trim()) return setDraftErr(`${V.designation} : ${t.articles.err.required}`);
    const qty = Number(draft.quantity.trim().replace(",", "."));
    if (!isValidQty(qty)) return setDraftErr(`${c.qty} : ${c.err.badNumber}`);
    const price = parseMoney(draft.sellingPrice), cost = parseMoney(draft.purchasePrice);
    if (price === null) return setDraftErr(`${V.selling} : ${c.err.badNumber}`);
    if (cost === null) return setDraftErr(`${V.purchase} : ${c.err.badNumber}`);
    // Toujours une ligne à part : jamais fusionnée avec une autre.
    setSel(lines.length);
    setLines([...lines, {
      productId: "", reference: "", name: draft.name.trim(), unitPrice: price, purchasePrice: cost,
      stockTracked: false, available: 0, packQuantity: 1, quantity: qty, discount: 0, ...(addRet ? { ret: true } : {}),
    }]);
    setMsg(null);
    closeDraft();
  };

  const padNumber = () => Number(pad.replace(",", "."));
  const ask = (k: "qty" | "price" | "remise") => {
    if (sel < 0 || sel >= lines.length) return setMsg({ kind: "err", text: c.err.noLine });
    setPad(""); setMsg(null); setEdit(k);
  };
  type EditField = "qty" | "price" | "remise";
  const editFields = (["qty", "price", "remise"] as EditField[]).filter((k) => k === "qty" || (k === "price" ? canEditPrice : canDiscount));
  /** Entrée : valide et revient au code-barres. Tab / Maj+Tab : valide et passe au champ suivant / précédent. Champ vide = valeur gardée. */
  const applyEdit = (step: -1 | 0 | 1 = 0) => {
    if (!edit) return;
    const i = editFields.indexOf(edit) + step;
    const next = step ? editFields[Math.max(0, i)] ?? null : null;
    if (!pad) return endEdit(next);
    if (edit === "qty") applyQty(next); else if (edit === "price") applyPrice(next); else applyDiscount(next);
  };
  const endEdit = (next: EditField | null = null) => { setPad(""); setMsg(null); setEdit(next); if (!next) focusScan(); };
  const applyQty = (next: EditField | null = null) => {
    if (sel < 0 || sel >= lines.length) return setMsg({ kind: "err", text: c.err.noLine });
    if (!pad) return ask("qty");
    if (!isValidQty(padNumber())) return setMsg({ kind: "err", text: c.err.badNumber });
    setLines(lines.map((l, i) => (i === sel ? follow({ ...l, quantity: padNumber() }) : l))); endEdit(next);
  };
  const applyPrice = (next: EditField | null = null) => {
    if (!canEditPrice) return setMsg({ kind: "err", text: c.err.priceLocked });
    if (sel < 0 || sel >= lines.length) return setMsg({ kind: "err", text: c.err.noLine });
    if (!pad) return ask("price");
    const v = parseMoney(pad);
    if (v === null) return setMsg({ kind: "err", text: c.err.badNumber });
    setLines(lines.map((l, i) => (i === sel ? follow({ ...l, unitPrice: v }) : l))); endEdit(next);
  };
  /** Saisie (% ou DH) → remise de la ligne ; null si invalide ou plus grande que la ligne. */
  const readRemise = (l: Line, text: string): Pick<Line, "discount" | "pct"> | null => {
    const v = parseMoney(text);
    if (v === null) return null;
    if (remiseUnit === "pct") return v > 10000 ? null : { discount: pctDiscount(l, v / 100), pct: v ? v / 100 : undefined };
    return v > grossTotal(l) ? null : { discount: v, pct: undefined };
  };
  /** Remise actuelle de la ligne, dans l'unité de saisie. */
  const remiseText = (l: Line) => {
    if (remiseUnit === "dh") return centsToInput(l.discount);
    const g = grossTotal(l);
    return pctText(l.pct ?? (g ? Math.round((l.discount / g) * 10000) / 100 : 0));
  };
  const applyDiscount = (next: EditField | null = null) => {
    if (!canDiscount) return setMsg({ kind: "err", text: c.err.priceLocked });
    if (sel < 0 || sel >= lines.length) return setMsg({ kind: "err", text: c.err.noLine });
    if (!pad) return ask("remise");
    const d = readRemise(lines[sel], pad);
    if (!d) return setMsg({ kind: "err", text: c.err.badNumber });
    setLines(lines.map((x, i) => (i === sel ? { ...x, ...d } : x))); endEdit(next);
  };
  const cellFields = (["qty", "name", "price", "remise"] as CellField[]).filter((k) => k === "qty" || (k === "remise" ? canDiscount : canEditPrice));
  const openCell = (i: number, k: CellField, from = lines) => {
    const l = from[i];
    if (!l) return;
    setSel(i);
    if (!cellFields.includes(k)) return setMsg({ kind: "err", text: c.err.priceLocked });
    cellDone.current = false;
    clearTimeout(focusTimer.current); // le 1er clic du double-clic ne doit pas reprendre le curseur
    setMsg(null); setEdit(null); setPad("");
    setCell({ i, k, v: k === "qty" ? String(l.quantity).replace(".", ",") : k === "name" ? l.name : k === "price" ? centsToInput(l.unitPrice) : l.discount ? remiseText(l) : "" });
  };
  const closeCell = () => { cellDone.current = true; setCell(null); };
  /** Entrée : valide. Tab / Maj+Tab : valide et passe à la case suivante / précédente. Clic ailleurs : valide aussi ; une valeur fausse est abandonnée. */
  const saveCell = (how: "enter" | "blur" | 1 | -1) => {
    if (!cell || cellDone.current) return;
    const l = lines[cell.i], v = cell.v.trim();
    let patch: Partial<Line> | null = null;
    if (l && cell.k === "name") patch = v ? { name: v.slice(0, 200) } : {};
    else if (l && cell.k === "qty") { const n = Number(v.replace(",", ".")); patch = v && isValidQty(n) ? { quantity: n } : null; }
    else if (l && cell.k === "price") { const n = v ? parseMoney(v) : null; patch = n === null ? null : { unitPrice: n }; }
    else if (l) patch = v === (l.discount ? remiseText(l) : "") ? {} : readRemise(l, v); // valeur inchangée : pas d'arrondi en passant par le %
    if (!patch) {
      setMsg({ kind: "err", text: c.err.badNumber });
      if (how === "blur") closeCell(); else setCell({ ...cell, bad: true });
      return;
    }
    const next = lines.map((x, j) => (j === cell.i ? follow({ ...x, ...patch }) : x));
    setLines(next); setMsg(null); closeCell();
    if (how === "enter") return focusScan();
    const to = how === "blur" ? undefined : cellFields[cellFields.indexOf(cell.k) + how];
    if (to) openCell(cell.i, to, next); else if (how !== "blur") focusScan();
  };
  /** Contenu d'une case du bon : la valeur, ou le champ de saisie quand elle est ouverte. */
  const cellBox = (i: number, k: CellField, label: string, view: React.ReactNode) => (cell && cell.i === i && cell.k === k ? (
    <input key={k} autoFocus value={cell.v} aria-label={label} aria-invalid={cell.bad || undefined} autoComplete="off" maxLength={k === "name" ? 200 : 12}
      {...(k === "name" ? {} : { inputMode: "decimal" as const, dir: "ltr" })} onFocus={(e) => e.target.select()}
      onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}
      onChange={(e) => setCell({ ...cell, v: k === "name" ? e.target.value : e.target.value.replace(/[^0-9.,]/g, "").replace(".", ","), bad: false })}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); saveCell("enter"); }
        else if (e.key === "Tab") { e.preventDefault(); saveCell(e.shiftKey ? -1 : 1); }
        else if (e.key === "Escape") { e.preventDefault(); setMsg(null); closeCell(); focusScan(); }
      }}
      onBlur={() => saveCell("blur")}
      className={`h-8 rounded border-2 bg-white px-1.5 text-slate-900 outline-none ${cell.bad ? "border-red-500" : "border-amber-400"} ${k === "name" ? "w-full min-w-40 text-start" : `text-end font-semibold tabular-nums ${k === "qty" ? "w-16" : "w-24"}`}`} />
  ) : view);
  const press = (k: string) => {
    if (k === "c") return setPad("");
    if (k === "<") return setPad((p) => p.slice(0, -1));
    if (k === "," && pad.includes(",")) return;
    setPad((p) => (p + k).slice(0, 12));
  };
  const reset = () => { setLines([]); setSel(-1); setPad(""); setHeldId(null); setClientId(""); setDoc("ticket"); setVersement(""); setIsReturn(false); setAddRet(false); setEdit0(null); };
  const payload = () => lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, discount: l.discount,
    name: l.name, ...(l.productId ? {} : { unitCost: l.purchasePrice ?? 0 }),
    ...(isReturn || l.ret ? { ret: l.damaged ? "damaged" as const : "good" as const } : {}),
  }));

  const pause = () => start(() => needNet(async () => {
    if (!lines.length || edit0) return;
    const r = await withTimeout(holdAction(payload(), clientId || null, heldId), 10000);
    if ("error" in r) return setMsg({ kind: "err", text: errText(r.error!) });
    reset(); setHeld(await listHeldAction()); setMsg(null); focusScan();
  }));
  const resume = (id: string) => start(() => needNet(async () => {
    if (edit0) return;
    if (lines.length) {
      const r = await withTimeout(holdAction(payload(), clientId || null, heldId), 10000);
      if ("error" in r) return setMsg({ kind: "err", text: errText(r.error!) });
    }
    const h = await withTimeout(openHeldAction(id), 10000);
    if (h) { setAddRet(false); setLines(h.lines); setSel(h.lines.length - 1); setHeldId(h.id); setClientId(h.client?.id ?? ""); setDoc("ticket"); setAskDoc(Boolean(h.client)); setMsg({ kind: "info", text: c.resumedHeld }); }
    setHeld(await listHeldAction()); focusScan();
  }));
  /** Bon validé chargé dans la caisse pour le voir ou le modifier (même chemin que « Modifier en caisse »). */
  const loadSale = (d: EditSale) => {
    reset();
    const ls = d.lines.map((l) => ({ ...l, basePrice: l.unitPrice }));
    setLines(ls); setSel(ls.length - 1); setEdit0({ id: d.id, saleNumber: d.saleNumber }); setClientId(d.client?.id ?? "");
    setVersement(centsToInput(d.versement)); setReplace(null); setNumPad(null); setMsg(null); focusScan();
  };
  const findSale = (num: string) => {
    if (off.offline) return setNumPad({ error: "La recherche d'un bon demande internet." });
    setNumPad({ busy: true });
    start(async () => {
      try {
        const r = await withTimeout(openSaleByNumberAction(num), 10000);
        if ("error" in r) return setNumPad({ error: r.error === "forbidden" ? "Vous n'avez pas le droit de modifier les ventes." : `Aucun bon validé portant le N° ${num}.` });
        if (lines.length && edit0?.id !== r.id) { setNumPad(null); setReplace(r); } else loadSale(r);
      } catch (e) {
        if (isNetError(e)) off.goOffline();
        setNumPad({ error: isNetError(e) ? "La recherche d'un bon demande internet." : t.common.serverError });
      }
    });
  };
  /** « = bon passé avant celui affiché (sinon le dernier), » = bon suivant ; après le dernier, caisse vide. */
  const browse = (dir: "prev" | "next") => start(() => needNet(async () => {
    const r = await withTimeout(neighborSaleAction(edit0?.id ?? null, dir), 10000);
    if ("error" in r) {
      if (r.error === "forbidden") return setMsg({ kind: "err", text: "Vous n'avez pas le droit d'ouvrir les ventes validées." });
      if (dir === "next" && edit0) { reset(); setMsg({ kind: "info", text: "Dernier bon atteint : nouveau bon." }); return focusScan(); }
      return setMsg({ kind: "info", text: dir === "prev" ? "Aucun bon plus ancien." : "Aucun bon plus récent." });
    }
    if (lines.length && !edit0) setReplace(r); else loadSale(r);
  }));
  const removeHeld = (id: string) => start(() => needNet(async () => setHeld(await withTimeout(deleteHeldAction(id), 10000))));

  // Montant versé : saisie du pavé numérique en priorité, sinon champ Versement, sinon le total exact.
  // Net en faveur du client : rien à encaisser ; rendu en caisse, ou déduit de son compte.
  const versementCents = back ? 0 : versement.trim() === "" ? total : parseMoney(versement);
  const rendu = back ? (clientId ? 0 : Math.abs(total)) : Math.max(0, (versementCents ?? 0) - total);
  const reste = back ? 0 : Math.max(0, total - (versementCents ?? 0));

  /**
   * Vente sans internet : mêmes calculs que le serveur (checkout), gardée sur ce PC avec un numéro provisoire HL-…,
   * ticket imprimé tout de suite, envoi automatique au retour d'internet (même clé = pas de doublon).
   */
  const saveOffline = async (key: string, amount: number) => {
    if (edit0) return setMsg({ kind: "err", text: "La modification d'un bon validé demande internet. Annulez la modification ou attendez le retour de la connexion." });
    const items = lines.map((l) => {
      const taken = isReturn || l.ret, sign = taken ? -1 : 1;
      return { reference: l.reference, name: l.name, quantity: sign * l.quantity, unitPrice: l.unitPrice, discount: l.discount, lineTotal: sign * lineTotal(l), condition: taken ? (l.damaged ? "damaged" : "good") : "" };
    });
    const tot = items.reduce((s, i) => s + i.lineTotal, 0);
    const cl = clientId ? clients.find((x) => x.id === clientId) : undefined;
    let versed = 0, paid: number, rendu = 0, rest: number;
    if (back) { paid = cl ? 0 : tot; rest = cl ? tot : 0; rendu = whole || cl ? 0 : -tot; }
    else {
      versed = amount; paid = Math.min(amount, tot); rendu = Math.max(0, amount - tot); rest = tot - paid;
      if (rest > 0 && !cl) return setMsg({ kind: "err", text: errText("clientRequired") });
      // Limite de crédit : solde connu à la dernière connexion + ventes à crédit déjà gardées sur ce PC
      const sc = off.snap?.clients.find((x) => x.id === clientId);
      const pend = off.queue.filter((x) => x.body.clientId === clientId).reduce((s, x) => s + x.ticket.payment.reste, 0);
      if (rest > 0 && sc?.creditLimit && sc.balance + pend + rest > sc.creditLimit) return setMsg({ kind: "err", text: errText("overLimit") });
    }
    let saved: Awaited<ReturnType<typeof off.saveSale>>;
    try {
      saved = await off.saveSale(
        { key, lines: payload(), versement: back ? 0 : amount, clientId: clientId || null, mode: whole ? "return" : "sale" },
        { status: "completed", isReturn: whole, clientId: clientId || null, clientName: cl?.name ?? "", by: userName, items, total: tot, payment: { versement: versed, paid, rendu, reste: rest, method: "cash" } },
      );
    } catch {
      return setMsg({ kind: "err", text: "Impossible de garder la vente sur ce PC (stockage du navigateur indisponible). La vente n'est pas enregistrée." });
    }
    setPay(null); reset();
    const n = saved.body.no;
    setMsg({ kind: "ok", local: saved.ticket, text: `${n} ✓ gardée sur ce PC, envoi au retour d'internet${whole ? "" : ` · ${c.pay.rendu} : ${money(rendu)}`}${doc !== "ticket" ? " · Facture / BL : à faire après le retour d'internet" : ""}` });
    if (printOn && (autoPrint || doc !== "ticket") && off.snap) setPrinting(saved.ticket);
    focusScan();
  };

  const doCheckout = (key: string, amount: number) => {
    if (off.offline) return start(() => saveOffline(key, amount));
    // Document de la vente ouvert dans un onglet, sur sa page d'aperçu (choix 80 / 58 / 50 mm, A5, A4) :
    // l'impression part du bouton Imprimer, jamais toute seule.
    const win = printOn ? window.open("", "_blank") : null;
    start(async () => {
      let r: Awaited<ReturnType<typeof checkoutAction>>;
      try {
        r = await withTimeout(checkoutAction({ lines: payload(), versement: back ? 0 : amount, clientId: clientId || null, heldId, key, mode: whole ? "return" : "sale", editId: edit0?.id ?? null }), 15000);
      } catch (e) {
        win?.close();
        if (!isNetError(e)) { setMsg({ kind: "err", text: t.common.serverError }); return; }
        // Coupure pendant la validation : la vente est gardée sur ce PC avec la même clé.
        // Si le serveur l'avait déjà reçue, l'envoi ne crée pas de doublon.
        off.goOffline();
        await saveOffline(key, amount);
        return;
      }
      if ("error" in r) { win?.close(); setMsg({ kind: "err", text: errText(r.error, "products" in r ? r.products : undefined) }); return; }
      if (win) { const u = docUrl(doc, r.id); win.location.href = u; }
      setPay(null); reset();
      setMsg({ kind: "ok", text: r.total < 0 && client && !whole ? `${r.saleNumber} ✓ ${fmt(V.returnClient, { a: money(-r.total), c: client.name })}` : edit0 ? `${r.saleNumber} ✓ (modifié)` : r.saleNumber.startsWith("R-") ? fmt(V.doneReturn, { n: r.saleNumber }) : fmt(c.done, { n: r.saleNumber, r: money(r.rendu) }), ticketId: r.id, doc });
      try {
        setHeld(await listHeldAction());
        setCatalog(await catalogAction({ q, family, fav, sort }));
      } catch { /* liste rafraîchie plus tard */ }
      focusScan();
    });
  };
  /** ✓ : validation directe avec le versement saisi (ou le pavé, ou le montant exact). */
  const quickValidate = () => {
    if (!lines.length || pending) return;
    if (back) { setPad(""); return doCheckout(crypto.randomUUID(), 0); }
    const amount = pad ? parseMoney(pad) : versementCents;
    if (amount === null) return setMsg({ kind: "err", text: c.err.invalidPayment });
    if (amount < total && !clientId) { clearTimeout(focusTimer.current); setVersement(centsToInput(amount)); setPad(""); return openPay(); }
    setPad("");
    doCheckout(crypto.randomUUID(), amount);
  };
  const openEncaisser = () => {
    if (pad) { const v = parseMoney(pad); if (v !== null) setVersement(centsToInput(v)); setPad(""); }
    openPay();
  };

  const client = clients.find((x) => x.id === clientId);
  useEffect(() => {
    const onFocus = () => { if (addingClient.current) router.refresh(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [router]);
  useEffect(() => {
    const before = addingClient.current;
    if (!before) return;
    const added = clients.find((x) => !before.has(x.id));
    if (added) { addingClient.current = null; changeClient(added.id); setMsg({ kind: "ok", text: `${added.name} ✓` }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients]);
  const clientItems: { label: string; on: boolean; needClient: boolean; run: () => void; sep?: boolean }[] = [
    { label: "Ajouter", on: canClients, needClient: false, run: () => { addingClient.current = new Set(clients.map((x) => x.id)); window.open("/clients/new", "_blank"); } },
    { label: "Modifier", on: canClients, needClient: true, run: () => window.open(`/clients/${clientId}/edit`, "_blank") },
    { label: "Supprimer", on: canClients, needClient: true, run: () => { if (client) setDelAsk({ id: client.id, name: client.name }); } },
    { label: "Liste", on: canClients, needClient: false, sep: true, run: () => window.open("/clients", "_blank") },
    { label: "Liste des bons", on: canSales, needClient: true, run: () => setShowDocs(true) },
    { label: "Versements", on: canClients, needClient: true, sep: true, run: () => window.open(`/clients/${clientId}`, "_blank") },
    { label: "Crée une facture", on: canSales, needClient: true, sep: true, run: () => {
      if (isReturn || lines.some((l) => l.ret)) return setMsg({ kind: "err", text: V.invoiceReturn });
      // Les articles du panier passent dans la facture (lignes modifiables), puis le panier est vidé
      const cart = lines.filter((l) => l.productId).map((l) => ({ productId: l.productId, name: l.name, reference: l.reference, quantity: l.quantity, unitPrice: l.unitPrice, discount: l.discount }));
      if (cart.length) localStorage.setItem("ibragest.invoiceCart", JSON.stringify({ clientId, at: Date.now(), lines: cart }));
      window.open(`/factures/new?client=${clientId}${cart.length ? "&cart=1" : ""}`, "_blank");
      if (cart.length) { const keep = clientId; reset(); changeClient(keep); setMsg({ kind: "info", text: "Articles envoyés vers la facture." }); }
    } },
    { label: "Liste des factures", on: canSales, needClient: true, run: () => window.open(`/factures?client=${clientId}`, "_blank") },
  ].map((x) => ({ ...x, on: x.on && live })); // tout le menu client passe par le serveur
  const clock = now ? now.toLocaleTimeString(lang === "ar" ? "ar-MA" : "fr-MA", { numberingSystem: "latn" }) : "";
  const dateStr = now ? now.toLocaleDateString(lang === "ar" ? "ar-MA" : "fr-MA", { numberingSystem: "latn" }) : "";

  return (
    <div className="theme-fixed flex min-h-screen flex-col lg:h-screen lg:overflow-hidden bg-[#161a26] text-slate-100">
      {/* ── En-tête ───────────────────────────────────────── */}
      <header className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-white/5 bg-[#1c2131] px-3 py-2 lg:px-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Link href="/" className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-300 hover:bg-white/10" title={V.back}>
              <LogOut className="size-4 rotate-180 rtl:rotate-0" aria-hidden />{V.back}
            </Link>
            <span dir="ltr">{dateStr}</span>
            <button type="button" onClick={() => setNumPad({})} aria-label={V.searchSale} title={V.searchSale}
              className="flex h-7 w-36 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 text-xs text-slate-500 hover:bg-white/10">
              <span className="flex-1 text-start">{V.number}</span><Search className="size-4 text-slate-300" aria-hidden />
            </button>
          </div>
          <div className="flex items-baseline gap-4">
            <span className="text-2xl font-bold text-slate-300 sm:text-3xl xl:text-4xl">{V.total} :</span>
            <span className={`text-3xl font-extrabold tabular-nums sm:text-4xl xl:text-5xl ${back ? "text-amber-400" : "text-green-400"}`}>{back && total ? "− " : ""}{money(Math.abs(total))}</span>
            {returned > 0 && <span className="text-sm text-slate-300 tabular-nums">{V.delivered} {money(total + returned)}<br /><span className="text-amber-300">{V.returned} − {money(returned)}</span></span>}
          </div>
        </div>
        <div className="ms-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-3">
            {/* Document retenu pour ce client : imprimé à la validation */}
            <OfflineBadge off={off} lang={lang} onPrint={(s) => (off.snap ? setPrinting(s) : setMsg({ kind: "err", text: NO_DATA }))} />
            {client && doc !== "ticket" && !whole && <span role="status" className="max-w-80 truncate rounded-md bg-blue-600 px-3 py-1 text-base font-bold">{V.docs[doc]} — {client.name}</span>}
            <span className="font-mono text-lg font-semibold tabular-nums" dir="ltr">{clock}</span>
            <span className={`rounded-md px-5 py-1 text-lg font-bold italic shadow ${whole ? "bg-gradient-to-b from-amber-400 to-orange-600" : "bg-gradient-to-b from-rose-500 to-red-600"}`}>{whole ? V.retour : V.vente}</span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label htmlFor="client" className="text-xs text-slate-400">{c.client}</label>
            <select id="client" value={clientId} title="Clic droit : menu client"
              onContextMenu={(e) => { if (!clientItems.some((x) => x.on)) return; e.preventDefault(); setClientMenu(true); }} onChange={(e) => { changeClient(e.target.value); if (e.target.value) setAskDoc(true); else setDoc("ticket"); }}
              className="h-9 w-40 sm:w-56 rounded-md border border-white/10 bg-white/5 px-2 text-sm text-white [&>option]:bg-white [&>option]:text-slate-900">
              <option value="">{c.counter}</option>
              {clients.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.code}){x.balance > 0 ? ` — ${money(x.balance)}` : ""}</option>)}
            </select>
            <Link href={clientId ? `/clients/${clientId}` : "/clients/new"} target="_blank" title={V.clientCard} aria-label={V.clientCard}
              className="grid size-9 place-items-center rounded-md border border-white/10 bg-white/5 hover:bg-white/10">…</Link>
            {/* Menu « … » du client, comme dans Gesfots */}
            {clientItems.some((x) => x.on) && <div className="relative" onKeyDown={(e) => { if (e.key === "Escape") { setClientMenu(false); focusScan(); } }}>
              <button type="button" onClick={() => setClientMenu((o) => !o)} aria-haspopup="menu" aria-expanded={clientMenu} aria-label="Menu client" title="Menu client"
                className="grid h-9 w-10 place-items-center rounded-md border border-white/10 bg-white/5 text-lg font-bold leading-none hover:bg-white/10">…</button>
              {clientMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setClientMenu(false)} />
                  <div role="menu" aria-label="Menu client" className="absolute start-0 top-full z-50 mt-1 flex min-w-52 flex-col rounded-lg border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-2xl">
                    {clientItems.filter((x) => x.on).map((x, i) => (
                      <button key={x.label} type="button" role="menuitem" autoFocus={i === 0} disabled={x.needClient && !clientId}
                        onClick={() => { setClientMenu(false); x.run(); }}
                        className={`rounded-md px-3 py-2 text-start hover:bg-blue-600 hover:text-white disabled:text-slate-400 disabled:hover:bg-transparent ${x.sep && i > 0 ? "mt-1 border-t border-slate-100 pt-2.5" : ""}`}>{x.label}</button>
                    ))}
                  </div>
                </>
              )}
            </div>}
            {/* Documents du client : seulement pour un client enregistré, pas pour le client comptoir */}
            {clientId && <div className="relative" onKeyDown={(e) => { if (e.key === "Escape") { setAskDoc(false); focusScan(); } }}>
              <button type="button" onClick={() => setAskDoc((o) => !o)} aria-haspopup="menu" aria-expanded={askDoc} title={V.docTitle}
                className={`flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-sm font-medium ${doc === "ticket" ? "border-white/10 bg-white/5 hover:bg-white/10" : "border-blue-400 bg-blue-600 font-bold hover:bg-blue-500"}`}>
                {V.docs[doc]}<ChevronDown className="size-4" aria-hidden />
              </button>
              {askDoc && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setAskDoc(false)} />
                  <div role="menu" aria-label={V.docTitle} className="absolute end-0 top-full z-50 mt-1 flex flex-col gap-1 rounded-lg border border-white/10 bg-[#2a3047] p-1 shadow-xl">
                    {DOCS.map((d) => (
                      <button key={d} type="button" role="menuitemradio" aria-checked={doc === d} autoFocus={doc === d}
                        onClick={() => { setDoc(d); setAskDoc(false); focusScan(); }}
                        className={`h-9 min-w-28 rounded-md px-3 text-start text-sm font-medium ${doc === d ? "bg-blue-600 text-white" : "text-slate-200 hover:bg-white/10"}`}>{V.docs[d]}</button>
                    ))}
                  </div>
                </>
              )}
            </div>}
            {canReturn && <label title={V.retourHint} className={`flex h-9 items-center gap-1.5 rounded-md px-2 text-sm ${isReturn ? "bg-amber-500/20 text-amber-300" : "text-slate-300"}`}>
              <input type="checkbox" checked={isReturn} onChange={(e) => { setIsReturn(e.target.checked); setAddRet(false); }} className="size-4" />{V.allReturn}
            </label>}
          </div>
        </div>
      </header>

      {/* ── Corps : articles | pavé | vente ────────────────── */}
      <div className="grid flex-1 gap-2 p-2 md:grid-cols-[minmax(0,1fr)_200px] lg:min-h-0 lg:grid-cols-[minmax(240px,28%)_minmax(180px,200px)_minmax(0,1fr)] xl:gap-3 xl:p-3 xl:grid-cols-[minmax(300px,30%)_220px_minmax(0,1fr)]">
        {/* Colonne gauche : code-barres + liste des articles */}
        <section className="flex min-h-0 flex-col md:max-lg:max-h-[70vh] gap-2 rounded-xl bg-[#1f2436] p-3">
          <form onSubmit={onScan} className="flex items-center gap-2">
            <input ref={scanRef} onKeyDown={noRepeat} autoFocus={defaultSearch !== "name"} value={scan} onChange={(e) => setScan(e.target.value)} placeholder={c.barcode} aria-label={c.barcode}
              autoComplete="off" className="h-11 flex-1 rounded-md bg-slate-100 px-3 text-lg font-semibold text-slate-900 placeholder:text-slate-400" />
            <button type="button" onClick={() => setAutoAdd((v) => { localStorage.setItem("ibragest.autoAdd", v ? "0" : "1"); return !v; })}
              title={c.autoAddHint} aria-pressed={autoAdd}
              className={`h-11 w-14 rounded-md text-sm font-bold ${autoAdd ? "bg-green-600 text-white" : "bg-white/10 text-slate-400"}`}>{autoAdd ? "ON" : "OFF"}</button>
          </form>
          <div className="flex items-center justify-between pt-1">
            <h2 className="text-base font-semibold">{V.listF7}</h2>
          </div>
          <div className="flex gap-2">
            <input ref={listRef} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (e.repeat) return; if (q.trim()) void listEnter(q.trim()); else emptyEnter(Date.now()); } }} autoFocus={defaultSearch === "name"} value={q} onChange={(e) => { qTyped.current = true; setQ(e.target.value); }} placeholder={V.search} aria-label={V.search}
              className="h-9 min-w-0 flex-1 rounded-md border border-white/10 bg-white/5 px-2 text-sm text-white placeholder:text-slate-500" />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={V.byName}
              className="h-9 rounded-md border border-white/10 bg-white/5 px-2 text-sm text-white [&>option]:bg-white [&>option]:text-slate-900">
              <option value="name">{V.byName}</option><option value="reference">{V.byRef}</option><option value="price">{V.byPrice}</option><option value="stock">{V.byStock}</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label={V.allProducts}
              className="h-9 min-w-0 flex-1 rounded-md border border-white/10 bg-white/5 px-2 text-sm text-white [&>option]:bg-white [&>option]:text-slate-900">
              <option value="">{V.allProducts}</option>
              {families.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-sm text-amber-300"><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} className="size-4" />{c.favorites}</label>
          </div>
          <div className="min-h-48 flex-1 overflow-auto rounded-md bg-slate-50 text-slate-900 lg:min-h-0">
            <table className="w-full text-[0.8125rem]">
              <thead className="sticky top-0 bg-slate-200 text-xs text-slate-700">
                <tr>
                  <th className="px-2 py-2 text-start">{V.article}</th>
                  <th className="px-2 py-2 text-end">{c.qty}</th>
                  {showCost && <th className="px-2 py-2 text-end">{V.purchase}</th>}
                  <th className="px-2 py-2 text-end">{V.selling}</th>
                </tr>
              </thead>
              <tbody>
                {catalog.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-slate-500">{c.noResult}</td></tr>}
                {catalog.map((p) => (
                  <tr key={p.productId} onClick={() => { add(p); focusScan(); }}
                    onContextMenu={(e) => { if (!live || (!canEditProduct && !canEditStock)) return; e.preventDefault(); setCtx({ p, x: e.clientX, y: e.clientY }); }} className="cursor-pointer border-b border-slate-200 hover:bg-blue-100">
                    <td className="px-2 py-1">
                      <span className="flex items-center gap-2">
                        {p.img
                          ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/products/${p.productId}/image?v=${p.img}`} alt="" loading="lazy" className="size-9 shrink-0 rounded bg-white object-contain" />
                          : <span className="size-9 shrink-0 rounded bg-slate-200" aria-hidden />}
                        <span className="min-w-0">{p.name}</span>
                      </span>
                    </td>
                    <td className={`px-2 py-1.5 text-end tabular-nums ${p.stockTracked && p.available <= 0 ? "text-red-600" : ""}`}>{p.stockTracked ? p.available : "—"}</td>
                    {showCost && <td className="whitespace-nowrap px-2 py-1.5 text-end tabular-nums text-slate-500">{money(p.purchasePrice ?? 0)}</td>}
                    <td className="whitespace-nowrap px-2 py-1.5 text-end font-semibold tabular-nums">{money(p.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Colonne centrale : pavé d'actions */}
        <section className="grid content-start grid-cols-3 gap-1.5 lg:min-h-0 lg:overflow-y-auto rounded-xl bg-[#1f2436] p-2">
          <button type="button" onClick={openEncaisser} disabled={!lines.length}
            className={`col-span-2 flex h-[clamp(2.75rem,7vh,4rem)] flex-col items-center justify-center gap-0.5 rounded-lg font-semibold ${PAD}`}>
            <span>{c.encaisser}</span><Wallet className="size-5 text-amber-300" aria-hidden />
          </button>
          <button type="button" aria-pressed={printOn} title={printOn ? "Impression ON : le ticket / la facture s'ouvre après la validation" : "Impression OFF : rien ne s'ouvre après la validation"}
            onClick={() => setPrintOn((v) => { localStorage.setItem("ibragest.print", v ? "0" : "1"); return !v; })}
            className={`flex h-[clamp(2.75rem,7vh,4rem)] flex-col items-center justify-center gap-0.5 rounded-lg text-sm font-bold ${printOn ? "bg-green-600 text-white hover:bg-green-700" : "bg-white/10 text-slate-400 hover:bg-white/15"}`}>
            <Printer className="size-5" aria-hidden /><span>{printOn ? "ON" : "OFF"}</span>
          </button>
          <button type="button" onClick={() => applyQty()} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-lg font-bold ${PAD}`}>{c.qty}</button>
          <button type="button" onClick={() => applyPrice()} disabled={!canEditPrice} title={canEditPrice ? undefined : c.priceNoPerm} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-lg font-bold ${PAD}`}>{c.price}</button>
          {canAddProduct
            ? <button type="button" onClick={() => { setDraft((d) => d ?? { ...EMPTY_DRAFT, name: V.extra }); listBoxRef.current?.scrollTo({ top: 0 }); }} title={V.extra} aria-label={V.extra} className={`grid h-[clamp(2.5rem,6vh,3.5rem)] place-items-center rounded-lg ${PAD}`}><FilePlus2 className="size-7 text-green-400" aria-hidden /></button>
            : <span className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg ${PAD} opacity-40`} aria-hidden />}
          <button type="button" onClick={quickValidate} disabled={!lines.length || pending} title={V.validate} aria-label={V.validate} className={`grid h-[clamp(2.75rem,7vh,4rem)] place-items-center rounded-lg ${PAD}`}><Check className="size-10" strokeWidth={3} aria-hidden /></button>
          <Link href="/ventes/liste" target="_blank" title={V.salesList} aria-label={V.salesList} className={`grid h-[clamp(2.75rem,7vh,4rem)] place-items-center rounded-lg ${PAD}`}><List className="size-9" aria-hidden /></Link>
          <Link href={clientId ? `/clients/${clientId}` : "/clients"} target="_blank" title={V.clientCard} aria-label={V.clientCard} className={`grid h-[clamp(2.75rem,7vh,4rem)] place-items-center rounded-lg ${PAD}`}><Contact className="size-9" aria-hidden /></Link>
          <button type="button" onClick={() => browse("prev")} disabled={pending || !live} aria-label="Bon précédent" title="Bon précédent (dernier bon passé)" className={`grid h-[clamp(2.75rem,7vh,4rem)] place-items-center rounded-lg ${PAD}`}><ChevronsLeft className="size-10 rtl:rotate-180" aria-hidden /></button>
          <button type="button" onClick={pause} disabled={!lines.length || pending || isReturn || !live} aria-label={c.pause} title={live ? c.pause : OFF_MSG} className={`grid h-[clamp(2.75rem,7vh,4rem)] place-items-center rounded-lg ${PAD}`}><Pause className="size-10" fill="currentColor" aria-hidden /></button>
          <button type="button" onClick={() => browse("next")} disabled={pending || !live || !edit0} aria-label="Bon suivant" title="Bon suivant" className={`grid h-[clamp(2.75rem,7vh,4rem)] place-items-center rounded-lg ${PAD}`}><ChevronsRight className="size-10 rtl:rotate-180" aria-hidden /></button>
          <button type="button" onClick={() => { if (sel >= 0 && lines[sel]) setLineDel({ i: sel, name: lines[sel].name }); }} disabled={sel < 0} aria-label={c.del} title={c.del} className={`grid h-[clamp(2.5rem,6vh,3.5rem)] place-items-center rounded-lg ${PAD}`}><Trash2 className="size-8" aria-hidden /></button>
          <button type="button" onClick={() => applyDiscount()} disabled={!canDiscount || sel < 0} title={V.remiseHint} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-sm font-bold ${PAD}`}>{V.remise} {remiseUnit === "pct" ? "%" : "DH"}</button>
          <button type="button" onClick={() => { reset(); setMsg(null); }} disabled={!lines.length && !heldId} aria-label={V.clearCart} title={V.clearCart}
            className={`grid h-[clamp(2.5rem,6vh,3.5rem)] place-items-center rounded-lg ${PAD}`}><Recycle className="size-8" aria-hidden /></button>
          <output className="col-span-3 mt-1 flex h-[clamp(2.25rem,4.5vh,2.75rem)] items-center justify-end rounded-lg bg-black/40 px-3 font-mono text-2xl text-green-300" dir="ltr" aria-live="polite">{pad || "0"}</output>
          {["7", "8", "9", "4", "5", "6", "1", "2", "3"].map((k) => (
            <button key={k} type="button" onClick={() => press(k)} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-2xl xl:text-3xl font-semibold ${PAD}`}>{k}</button>
          ))}
          <button type="button" onClick={() => press(",")} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-2xl xl:text-3xl font-semibold ${PAD}`}>,</button>
          <button type="button" onClick={() => press("0")} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-2xl xl:text-3xl font-semibold ${PAD}`}>0</button>
          <button type="button" onClick={() => press("c")} aria-label={V.clearPad} className={`h-[clamp(2.5rem,6vh,3.5rem)] rounded-lg text-2xl xl:text-3xl font-semibold ${PAD}`}>c</button>
          <button type="button" onClick={() => press("<")} aria-label={V.backspace} className={`col-span-3 grid h-[clamp(2.25rem,4.5vh,2.75rem)] place-items-center rounded-lg ${PAD}`}><Delete className="size-6 rtl:-scale-x-100" aria-hidden /></button>
        </section>

        {/* Colonne droite : lignes de la vente, bons en attente, versement */}
        <section className="flex min-h-0 flex-col gap-2 md:col-span-2 lg:col-span-1 xl:gap-3">
          <form id="new-article" onSubmit={saveDraft} hidden />
          {/* Vente et retour dans le même bon : ce que devient le prochain article ajouté */}
          {canReturn && !isReturn && (
            <div role="radiogroup" aria-label={V.scanAs} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm ${addRet ? "bg-amber-500/25" : "bg-[#1f2436]"}`}>
              <span className="text-slate-300">{V.scanAs}</span>
              {[false, true].map((r) => (
                <button key={String(r)} type="button" role="radio" aria-checked={addRet === r} onClick={() => { setAddRet(r); focusScan(); }}
                  className={`h-8 rounded-md px-4 font-bold ${addRet === r ? "bg-green-600 text-white" : "bg-white/10 text-slate-200 hover:bg-white/20"}`}>{r ? V.asReturn : V.asSale}</button>
              ))}
              {addRet && <span className="text-xs text-amber-200">{V.asReturnHint}</span>}
            </div>
          )}
          <div ref={listBoxRef} className="min-h-48 flex-1 overflow-auto rounded-xl bg-slate-50 text-slate-900 lg:min-h-0">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#2b2350] text-xs text-white">
                <tr>
                  <th className="w-20 px-3 py-2.5 text-end">{c.qty}</th>
                  <th className="w-16 px-3 py-2.5 text-end">{V.colis}</th>
                  <th className="px-3 py-2.5 text-start">{V.designation}</th>
                  <th className="px-3 py-2.5 text-end">{V.selling}</th>
                  <th className="px-3 py-2.5 text-end">{V.total}</th>
                  <th className="px-3 py-2.5 text-end">{V.remise}</th>
                </tr>
              </thead>
              <tbody>
                {draft && (
                  <tr className="border-b-2 border-green-500 bg-green-50 align-top" onKeyDown={(e) => { if (e.key === "Escape") closeDraft(); }}>
                    <td className="p-1.5"><input form="new-article" required value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
                        placeholder={c.qty} aria-label={c.qty} title={c.qty} autoComplete="off" inputMode="decimal" className={`${DRAFT_INPUT} text-end`} /></td>
                    <td className="px-3 py-3 text-end">—</td>
                    <td className="p-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        <div className="min-w-32 flex-[2]"><input form="new-article" autoFocus required maxLength={200} onFocus={(e) => e.target.select()} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        placeholder={V.extra} aria-label={V.extra} title={V.extra} autoComplete="off" className={`${DRAFT_INPUT} font-semibold`} /></div>
                        {showCost && <div className="min-w-24 flex-1"><input form="new-article" value={draft.purchasePrice} onChange={(e) => setDraft({ ...draft, purchasePrice: e.target.value })}
                        placeholder={V.purchase} aria-label={V.purchase} title={V.purchase} autoComplete="off" inputMode="decimal" className={`${DRAFT_INPUT} text-end`} /></div>}
                      </div>
                      {draftErr && <p role="alert" className="mt-1 text-xs text-red-700">{draftErr}</p>}
                    </td>
                    <td className="p-1.5"><input form="new-article" required value={draft.sellingPrice} onChange={(e) => setDraft({ ...draft, sellingPrice: e.target.value })}
                        placeholder={V.selling} aria-label={V.selling} title={V.selling} autoComplete="off" inputMode="decimal" className={`${DRAFT_INPUT} text-end`} /></td>
                    <td colSpan={2} className="p-1.5">
                      <div className="flex justify-end gap-1.5">
                        <button form="new-article" disabled={pending} title={V.addLine} aria-label={V.addLine}
                          className="grid h-8 w-10 place-items-center rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"><Check className="size-5" aria-hidden /></button>
                        <button type="button" onClick={closeDraft} title={t.articles.cancel} aria-label={t.articles.cancel}
                          className="h-8 w-8 rounded bg-slate-200 text-slate-700 hover:bg-slate-300">✕</button>
                      </div>
                    </td>
                  </tr>
                )}
                {lines.length === 0 && !draft && <tr><td colSpan={6} className="px-3 py-12 text-center text-slate-500">{c.emptyCart}</td></tr>}
                {lines.map((l, i) => {
                  const taken = isReturn || Boolean(l.ret);
                  const low = l.stockTracked && !taken && l.quantity > l.available;
                  const colis = l.packQuantity > 1 ? Math.floor(l.quantity / l.packQuantity) : null;
                  return (
                    <tr key={i} title={V.cellHint} onMouseDown={(e) => { if (e.detail > 1 && (e.target as HTMLElement).tagName !== "INPUT") e.preventDefault(); }} onClick={(e) => { setSel(i); qTyped.current = false; if (e.detail === 1) focusScan(); }} aria-selected={i === sel}
                      onContextMenu={(e) => { e.preventDefault(); setSel(i); setCtx(null); setLineMenu({ i, x: e.clientX, y: e.clientY }); }}
                      className={`cursor-pointer border-b border-slate-200 ${i === sel ? "bg-blue-600 text-white" : l.ret ? "bg-amber-100 hover:bg-amber-200" : "hover:bg-blue-50"}`}>
                      <td className="px-3 py-2 text-end font-semibold tabular-nums" onDoubleClick={() => openCell(i, "qty")}>{cellBox(i, "qty", c.qty, l.ret ? `−${l.quantity}` : l.quantity)}</td>
                      <td className="px-3 py-2 text-end tabular-nums" onDoubleClick={() => openCell(i, "qty")}>{colis ?? "—"}</td>
                      <td className="px-3 py-2" onDoubleClick={() => openCell(i, "name")}>{cellBox(i, "name", V.designation, l.name.trim() || <span className="italic opacity-70">{V.noName}</span>)}{low && <span className={`block text-xs ${i === sel ? "text-amber-200" : "text-amber-700"}`}>{fmt(c.stockLow, { n: String(l.available) })}</span>}
                        {taken && (
                          <span className="mt-1 flex flex-wrap items-center gap-1 text-xs" onDoubleClick={(e) => e.stopPropagation()}>
                            {l.ret && <b className="me-1 inline-flex items-center gap-1 rounded-md bg-green-600 px-2 py-1 uppercase text-white ring-1 ring-white"><Check className="size-3.5" aria-hidden />{V.retour}</b>}
                            {[false, true].map((d) => (
                              <button key={String(d)} type="button" aria-pressed={Boolean(l.damaged) === d} title={d ? V.damagedHint : V.goodHint}
                                onClick={() => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, damaged: d } : x)))}
                                className={`rounded-md border px-2 py-1 font-semibold ${Boolean(l.damaged) === d ? (d ? "border-red-700 bg-red-700 text-white" : "border-green-700 bg-green-700 text-white") : "border-slate-300 bg-white text-slate-700"}`}>{d ? V.damaged : V.good}</button>
                            ))}
                          </span>
                        )}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums" onDoubleClick={() => openCell(i, "price")}>{cellBox(i, "price", V.selling, money(l.unitPrice))}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-semibold tabular-nums" onDoubleClick={() => openCell(i, "price")}>{l.ret ? "− " : ""}{money(lineTotal(l))}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums" onDoubleClick={() => openCell(i, "remise")}>{cell?.i === i && cell.k === "remise"
                        ? <span className="inline-flex items-center gap-1">{cellBox(i, "remise", V.remise, null)}<b>{remiseUnit === "pct" ? "%" : "DH"}</b></span>
                        : l.discount ? <>{l.pct ? <span className="block text-xs font-semibold">{pctText(l.pct)} %</span> : null}{money(l.discount)}</> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#1f2436] p-3">
            <h2 className="mb-2 text-sm font-semibold">{c.held}</h2>
            {held.length === 0 ? <p className="py-3 text-center text-sm text-slate-500">{V.heldEmpty}</p> : (
              <ul className="flex max-h-20 flex-wrap gap-2 overflow-y-auto">
                {held.map((h) => (
                  <li key={h.id} className={`flex items-center gap-1 rounded-lg ps-3 ${h.id === heldId ? "bg-blue-600" : "bg-white/10"}`}>
                    <button type="button" onClick={() => resume(h.id)} disabled={pending || !live || h.id === heldId} title={live ? undefined : OFF_MSG} className="py-1.5 text-start text-xs disabled:opacity-60">
                      <span className="block font-semibold tabular-nums">{money(h.total)}</span>
                      <span className="text-slate-300">{h.clientName || new Date(h.date).toLocaleTimeString(lang === "ar" ? "ar-MA" : "fr-MA", { hour: "2-digit", minute: "2-digit", numberingSystem: "latn" })}</span>
                    </button>
                    <button type="button" onClick={() => removeHeld(h.id)} disabled={pending || !live || h.id === heldId} aria-label={c.deleteHeld}
                      className="grid size-8 place-items-center rounded-md text-slate-300 hover:text-red-400"><Trash2 className="size-4" aria-hidden /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 px-1">
            <div className="flex flex-col gap-2">
              {edit0 && (
                <p role="status" className="max-w-md rounded-lg bg-amber-500/20 px-3 py-2 text-sm font-semibold text-amber-200">
                  Modification du bon {edit0.saleNumber} · <button type="button" className="underline" onClick={() => { reset(); setMsg(null); }}>Annuler</button>
                </p>
              )}
              {msg && (
                <p role={msg.kind === "err" ? "alert" : "status"}
                  className={`max-w-md rounded-lg px-3 py-2 text-sm ${msg.kind === "err" ? "bg-red-500/15 text-red-300" : msg.kind === "ok" ? "bg-green-500/15 text-green-300" : "bg-white/10 text-slate-200"}`}>
                  {msg.text}{msg.local && off.snap && <> · <button type="button" onClick={() => setPrinting(msg.local!)} className="font-semibold underline">{c.printTicket}</button></>}
                  {msg.ticketId && <> · <a href={`/ticket/${msg.ticketId}`} target="_blank" className="font-semibold underline">{c.printTicket}</a>
                    {msg.doc && msg.doc !== "ticket" && <> · <a href={docUrl(msg.doc, msg.ticketId)} target="_blank" className="font-semibold underline">{V.docs[msg.doc]}</a></>}</>}
                </p>
              )}
              <span className="text-sm font-semibold text-amber-400">{userName}</span>
            </div>
            <dl className="grid w-full grid-cols-[auto_1fr] items-center gap-x-6 gap-y-1 text-lg sm:w-auto sm:min-w-64 xl:text-xl font-bold">
              <dt>{c.pay.versement} :</dt>
              <dd className="text-end">
                <input value={back ? "" : versement} disabled={back} onChange={(e) => setVersement(e.target.value)} placeholder={centsToInput(back ? 0 : total)} inputMode="decimal" dir="ltr"
                  aria-label={c.pay.versement} className="w-32 xl:w-40 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-end text-xl font-bold text-green-400 placeholder:text-green-400/60" />
              </dd>
              <dt>{c.pay.rendu} :</dt><dd className="text-end tabular-nums text-green-400">{money(rendu)}</dd>
              <dt>{c.pay.reste} :</dt><dd className={`text-end tabular-nums ${reste > 0 ? "text-amber-400" : "text-green-400"}`}>{money(reste)}</dd>
            </dl>
          </div>
        </section>
      </div>

      {printing && off.snap && <LocalPrint t={t} sale={printing} snap={off.snap} onDone={donePrint} />}

      {showDocs && client && <ClientDocs key={client.id} t={t} lang={lang} client={client} initialDoc={doc} onClose={closeDocs} />}

      {lineMenu && lines[lineMenu.i] && (() => {
        const l = lines[lineMenu.i];
        const go = (k: "qty" | "price" | "remise") => { setLineMenu(null); setSel(lineMenu.i); setPad(""); setMsg(null); setEdit(k); };
        const item = "flex items-center gap-2 rounded-md px-3 py-2 text-start hover:bg-blue-600 hover:text-white disabled:text-slate-400 disabled:hover:bg-transparent";
        return <>
          <div className="fixed inset-0 z-40" onClick={() => setLineMenu(null)} onContextMenu={(e) => { e.preventDefault(); setLineMenu(null); }} />
          <div role="menu" onKeyDown={(e) => { if (e.key === "Escape") { setLineMenu(null); focusScan(); } }}
            style={{ top: Math.min(lineMenu.y, window.innerHeight - 340), left: Math.min(lineMenu.x, window.innerWidth - 230) }}
            className="fixed z-50 flex w-56 flex-col rounded-lg border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-2xl">
            <div className="truncate border-b border-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">{l.name}</div>
            <button type="button" role="menuitem" autoFocus className={item} onClick={() => go("qty")}>Modifier la quantité</button>
            <button type="button" role="menuitem" className={item} disabled={!canEditPrice} onClick={() => go("price")}>Modifier le prix</button>
            <button type="button" role="menuitem" className={item} disabled={!canDiscount} onClick={() => go("remise")}>Remise</button>
            <button type="button" role="menuitem" className={item} disabled={!canEditPrice} onClick={() => { setLineMenu(null); openCell(lineMenu.i, "name"); }}>Modifier la désignation</button>
            {canReturn && !isReturn && <button type="button" role="menuitem" className={item} onClick={() => { const i = lineMenu.i; setLineMenu(null); setLines((ls) => ls.map((x, j) => (j === i ? { ...x, ret: !x.ret, damaged: false } : x))); focusScan(); }}>{l.ret ? V.unmarkReturn : V.markReturn}</button>}
            {l.productId && canEditProduct && live && <button type="button" role="menuitem" className={item} onClick={() => { setLineMenu(null); setSheet({ id: l.productId, name: catalog.find((x) => x.productId === l.productId)?.name ?? l.name, price: l.basePrice ?? l.unitPrice }); }}>{V.editSheet}</button>}
            <button type="button" role="menuitem" className="mt-1 flex items-center gap-2 rounded-md border-t border-slate-100 px-3 py-2 text-start text-red-700 hover:bg-red-600 hover:text-white"
              onClick={() => { const i = lineMenu.i; setLineMenu(null); setLineDel({ i, name: l.name }); }}>Supprimer la ligne</button>
          </div>
        </>;
      })()}

      {lineDel && (
        <AppDialog title="Supprimer la ligne" confirmLabel="Supprimer"
          message={<>Voulez-vous vraiment retirer <b>« {lineDel.name} »</b> du bon ?</>}
          onConfirm={() => { const i = lineDel.i; const next = lines.filter((_, j) => j !== i); setLines(next); setSel(Math.min(i, next.length - 1)); setLineDel(null); focusScan(); }}
          onClose={() => { setLineDel(null); focusScan(); }} />
      )}

      {ctx && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCtx(null)} onContextMenu={(e) => { e.preventDefault(); setCtx(null); }} />
          <div role="menu" className="fixed z-50 flex min-w-52 flex-col gap-0.5 rounded-lg border border-white/10 bg-[#2a3047] p-1 text-sm text-slate-100 shadow-2xl"
            style={{ left: Math.min(ctx.x, window.innerWidth - 220), top: Math.min(ctx.y, window.innerHeight - 190) }}>
            <div className="truncate px-3 py-1.5 text-xs text-slate-400">{ctx.p.name}</div>
            {canEditProduct && <button type="button" role="menuitem" autoFocus className="rounded-md px-3 py-2 text-start hover:bg-blue-600"
              onClick={() => { setFix({ p: ctx.p, field: "price", value: centsToInput(ctx.p.unitPrice) }); setCtx(null); }}>{V.fixPrice}</button>}
            {canEditStock && ctx.p.stockTracked && <button type="button" role="menuitem" className="rounded-md px-3 py-2 text-start hover:bg-blue-600"
              onClick={() => { setFix({ p: ctx.p, field: "stock", value: String(ctx.p.available).replace(".", ",") }); setCtx(null); }}>{V.fixStock}</button>}
            {canEditProduct && <button type="button" role="menuitem" className="rounded-md px-3 py-2 text-start hover:bg-blue-600"
              onClick={() => { setSheet({ id: ctx.p.productId, name: ctx.p.name, price: ctx.p.unitPrice }); setCtx(null); }}>{V.editSheet}</button>}
            {canEditProduct && <button type="button" role="menuitem" className="rounded-md px-3 py-2 text-start text-red-300 hover:bg-red-600 hover:text-white"
              onClick={() => { setDelProd({ p: ctx.p }); setCtx(null); }}>Supprimer</button>}
          </div>
        </>
      )}

      {fix && (
        <Modal title={`${fix.field === "price" ? V.fixPrice : V.fixStock} — ${fix.p.name}`} onClose={() => { setFix(null); focusScan(); }} closeLabel={c.close}>
          <form className="flex flex-col gap-3 text-slate-900" onSubmit={(e) => {
            e.preventDefault();
            const v = fix.field === "price" ? parseMoney(fix.value) : Number(fix.value.replace(",", "."));
            if (v === null || !Number.isFinite(v) || (fix.field === "price" && v < 0)) return setFix({ ...fix, err: c.err.badNumber });
            setFixing(true);
            quickEditAction(fix.p.productId, fix.field === "price" ? { sellingPrice: v } : { quantity: v }).then((r) => {
              setFixing(false);
              if ("error" in r) return setFix({ ...fix, err: r.error === "forbidden" ? c.err.forbidden : c.err.badNumber });
              const old = fix.p.unitPrice;
              setCatalog((cs) => cs.map((x) => (x.productId === fix.p.productId ? { ...x, unitPrice: r.unitPrice, available: r.available } : x)));
              // Lignes du panier encore au prix de base : elles prennent le nouveau prix
              if (fix.field === "price") setLines((ls) => ls.map((l) => (l.productId === fix.p.productId && l.unitPrice === old && !l.discount ? { ...l, unitPrice: r.unitPrice, basePrice: r.unitPrice } : l)));
              else setLines((ls) => ls.map((l) => (l.productId === fix.p.productId ? { ...l, available: r.available } : l)));
              setMsg({ kind: "ok", text: fix.field === "price" ? V.fixedPrice : V.fixedStock });
              setFix(null); focusScan();
            }).catch(() => { setFixing(false); setFix({ ...fix, err: c.err.server }); });
          }}>
            <p className="text-sm text-slate-600">{fix.field === "price" ? `${V.current} : ${money(fix.p.unitPrice)}` : `${V.current} : ${fix.p.available}`}</p>
            <input autoFocus value={fix.value} onFocus={(e) => e.target.select()} inputMode="decimal" dir="ltr"
              onChange={(e) => setFix({ ...fix, value: e.target.value.replace(/[^0-9.,-]/g, "").slice(0, 12), err: undefined })}
              aria-label={fix.field === "price" ? V.fixPrice : V.fixStock} className="h-14 w-full rounded-lg border-2 border-blue-500 px-3 text-end font-mono text-3xl" />
            <p className="text-xs text-slate-500">{fix.field === "price" ? V.fixPriceHint : V.fixStockHint}</p>
            {fix.err && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{fix.err}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => { setFix(null); focusScan(); }}>{c.pay.cancel}</button>
              <button type="submit" disabled={fixing} className="btn h-12 border-blue-600 bg-blue-600 px-6 font-semibold text-white hover:bg-blue-700">{fixing ? "…" : "OK"}</button>
            </div>
          </form>
        </Modal>
      )}

      {edit && sel >= 0 && lines[sel] && (
        <Modal title={`${edit === "qty" ? c.qty : edit === "price" ? c.price : V.remise} — ${lines[sel].name}`} onClose={() => { setEdit(null); setPad(""); setMsg(null); focusScan(); }} closeLabel={c.close}>
          <form className="flex flex-col gap-3 text-slate-900" onSubmit={(e) => { e.preventDefault(); submitEdit(); }}>
            {edit === "remise" && (
              <div role="group" aria-label={V.remiseUnit} className="grid grid-cols-2 gap-1.5">
                {(["pct", "dh"] as const).map((u) => (
                  <button key={u} type="button" aria-pressed={remiseUnit === u} onMouseDown={(e) => e.preventDefault()} onClick={() => pickUnit(u)}
                    className={`h-11 rounded-lg border-2 text-lg font-bold ${remiseUnit === u ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>{u === "pct" ? "%" : "DH"}</button>
                ))}
              </div>
            )}
            <input autoFocus value={pad} onFocus={(e) => e.target.select()}
              onKeyDown={(e) => { noRepeat(e); if (e.key === "Tab") { e.preventDefault(); applyEdit(e.shiftKey ? -1 : 1); } }} onChange={(e) => setPad(e.target.value.replace(/[^0-9.,]/g, "").replace(".", ",").slice(0, 12))}
              placeholder={edit === "qty" ? String(lines[sel].quantity).replace(".", ",") : edit === "price" ? centsToInput(lines[sel].unitPrice) : remiseText(lines[sel])}
              inputMode="decimal" dir="ltr" aria-label={edit === "qty" ? c.qty : edit === "price" ? c.price : V.remise}
              className="h-14 w-full rounded-lg border-2 border-blue-500 px-3 text-end font-mono text-3xl" />
            <div className="grid grid-cols-3 gap-1.5">
              {["7", "8", "9", "4", "5", "6", "1", "2", "3", ",", "0", "<"].map((k) => (
                <button key={k} type="button" onClick={() => press(k)} className={`h-12 rounded-lg text-2xl font-semibold ${PAD}`}>{k}</button>
              ))}
            </div>
            <p className="text-xs text-slate-500">{c.editHint}</p>
            {msg?.kind === "err" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{msg.text}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => { setEdit(null); setPad(""); setMsg(null); focusScan(); }}>{c.pay.cancel}</button>
              <button type="submit" className="btn h-12 border-blue-600 bg-blue-600 px-6 font-semibold text-white hover:bg-blue-700">OK</button>
            </div>
          </form>
        </Modal>
      )}

      {sheet && (
        <ProductSheet key={sheet.id} t={t} id={sheet.id} onClose={closeSheet}
          onSaved={async (p) => {
            const old = sheet;
            // Lignes du panier restées au nom / prix d'avant : elles suivent la fiche
            setLines((ls) => ls.map((l) => {
              if (l.productId !== p.productId) return l;
              const auto = !l.discount && l.unitPrice === priceFor({ unitPrice: old.price, tariffs: l.tariffs }, typeOf(clientId));
              return { ...l, name: l.name === old.name ? p.name : l.name, reference: p.reference, stockTracked: p.stockTracked, available: p.available, packQuantity: p.packQuantity, tariffs: p.tariffs,
                ...(auto ? { unitPrice: priceFor(p, typeOf(clientId)), basePrice: p.unitPrice } : {}) };
            }));
            setMsg({ kind: "ok", text: t.articles.saved });
            closeSheet();
            setCatalog(await catalogAction({ q, family, fav, sort }));
          }} />
      )}

      {unknown !== null && (
        <NewProduct t={t} term={unknown.term} typing={unknown.typing} families={families} suppliers={suppliers} showCost={showCost}
          onClose={() => { setUnknown(null); focusScan(); }}
          onCreated={async (p) => {
            setUnknown(null);
            if (autoAdd) add(p); else setQ(p.name);
            setMsg({ kind: "ok", text: `${p.name} ✓` });
            focusScan();
            if (autoAdd) setCatalog(await catalogAction({ q, family, fav, sort }));
          }} />
      )}

      {numPad && <NumberPad title={V.searchSale} busy={numPad.busy} error={numPad.error} onSubmit={findSale} onClose={() => { setNumPad(null); focusScan(); }} />}
      {replace && <AppDialog tone="info" title={`Ouvrir le bon ${replace.saleNumber} ?`} confirmLabel="Ouvrir"
        message="Le bon en cours dans la caisse sera vidé. Mettez-le en attente d'abord pour le garder."
        onConfirm={() => loadSale(replace)} onClose={() => { setReplace(null); focusScan(); }} />}
      {delAsk && (delAsk.err
        ? <AppDialog title="Suppression impossible" message={delAsk.err} onClose={() => { setDelAsk(null); focusScan(); }} />
        : <AppDialog title="Supprimer le client" busy={delBusy} confirmLabel="Supprimer"
            message={<>Voulez-vous vraiment supprimer <b>« {delAsk.name} »</b> ? Cette action est définitive.</>}
            onConfirm={confirmDelete} onClose={() => { setDelAsk(null); focusScan(); }} />)}

      {delProd && (delProd.err
        ? <AppDialog title="Suppression impossible" message={delProd.err} onClose={() => { setDelProd(null); focusScan(); }} />
        : <AppDialog title="Supprimer l'article" busy={delProdBusy} confirmLabel="Supprimer"
            message={<>Voulez-vous vraiment supprimer <b>« {delProd.p.name} »</b> ? Cette action est définitive.</>}
            onConfirm={confirmDeleteProduct} onClose={() => { setDelProd(null); focusScan(); }} />)}

      {pay && (
        <Modal title={c.pay.title} onClose={() => setPay(null)} closeLabel={c.close}>
          <div className="flex flex-col gap-4 text-slate-900">
            <div className="flex items-baseline justify-between"><span className="text-slate-600">{c.total}</span><span className="text-3xl font-bold tabular-nums">{back ? "− " : ""}{money(Math.abs(total))}</span></div>
            {returned > 0 && <p className="-mt-2 text-sm text-slate-600 tabular-nums">{V.delivered} {money(total + returned)} · {V.returned} − {money(returned)}</p>}
            {back ? (
              <>
                <p className="rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-900">
                  {client ? fmt(V.returnClient, { a: money(Math.abs(total)), c: client.name }) : fmt(V.returnCash, { a: money(Math.abs(total)) })}
                </p>
                {msg?.kind === "err" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{msg.text}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn" onClick={() => setPay(null)}>{c.pay.cancel}</button>
                  <button type="button" className="btn h-12 border-amber-500 bg-amber-500 px-6 font-semibold text-white hover:bg-amber-600" onClick={() => doCheckout(pay.key, 0)} disabled={pending}>
                    {pending ? c.pay.confirming : whole ? V.confirmReturn : c.pay.confirm}
                  </button>
                </div>
              </>
            ) : (<>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              {c.pay.versement}
              <input autoFocus inputMode="decimal" dir="ltr" value={versement} placeholder={centsToInput(total)} onChange={(e) => setVersement(e.target.value)}
                onFocus={(e) => e.target.select()} className="input h-14 text-2xl font-semibold" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn h-9" onClick={() => setVersement(centsToInput(total))}>{c.pay.exact}</button>
              {[2000, 5000, 10000, 20000].filter((v) => v > total).slice(0, 3).map((v) => (
                <button key={v} type="button" className="btn h-9" onClick={() => setVersement(centsToInput(v))}>{money(v)}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-green-50 p-3"><div className="text-xs text-green-900">{c.pay.rendu}</div><div className="text-xl font-bold text-green-900 tabular-nums">{money(rendu)}</div></div>
              <div className="rounded-lg bg-amber-50 p-3"><div className="text-xs text-amber-900">{c.pay.reste}</div><div className="text-xl font-bold text-amber-900 tabular-nums">{money(reste)}</div></div>
            </div>
            {reste > 0 && (client
              ? <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm">{client.name} — {fmt(c.clientCredit, { r: money(reste) })}</p>
              : <label className="flex flex-col gap-1.5 text-sm font-medium text-amber-900">{c.err.clientRequired}
                  <select value={clientId} onChange={(e) => changeClient(e.target.value)} className="input h-10 text-sm">
                    <option value="">—</option>
                    {clients.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.code})</option>)}
                  </select>
                </label>)}
            {msg?.kind === "err" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{msg.text}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => setPay(null)}>{c.pay.cancel}</button>
              <button type="button" className="btn btn-primary h-12 px-6 font-semibold"
                onClick={() => versementCents !== null && doCheckout(pay.key, versementCents)}
                disabled={pending || versementCents === null || (reste > 0 && !clientId)}>
                {pending ? c.pay.confirming : c.pay.confirm}
              </button>
            </div>
            </>)}
          </div>
        </Modal>
      )}
    </div>
  );
}

export function Modal({ title, onClose, closeLabel, children }: { title: string; onClose: () => void; closeLabel: string; children: React.ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 sm:max-w-lg sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="text-slate-500 hover:text-slate-900">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}
