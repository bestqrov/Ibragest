"use client";

// Caisse hors ligne : copie des articles / clients dans IndexedDB, ventes gardées sur le PC
// et envoyées une par une au retour d'internet (clé unique par vente = jamais de doublon).
import { useCallback, useEffect, useRef, useState } from "react";
import type { OfflineSaleBody, Snapshot, SnapProduct } from "@/lib/offlineTypes";
import type { PosProduct } from "@/lib/sales";

/** Vente prête à imprimer (même forme que getSale, utilisée par TicketPaper). */
export type TicketSale = {
  id: string; saleNumber: string; date: string; status: "completed"; isReturn: boolean; clientId: string | null; clientName: string; by: string;
  items: { reference: string; name: string; quantity: number; unitPrice: number; discount: number; lineTotal: number; condition?: string }[];
  total: number; payment: { versement: number; paid: number; rendu: number; reste: number; method: "cash" };
};
export type QueuedSale = { body: OfflineSaleBody; ticket: TicketSale; tries: number; error?: string };

// ── IndexedDB ────────────────────────────────────────────────
const DB_NAME = "ibragest-offline";
let dbp: Promise<IDBDatabase> | null = null;
function openDb() {
  dbp ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
      if (!d.objectStoreNames.contains("queue")) d.createObjectStore("queue", { keyPath: "body.key" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => { dbp = null; reject(r.error); };
  });
  return dbp;
}
async function run<T>(store: "kv" | "queue", mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
const kvGet = <T,>(k: string) => run<T | undefined>("kv", "readonly", (s) => s.get(k) as IDBRequest<T | undefined>);
const kvSet = (k: string, v: unknown) => run("kv", "readwrite", (s) => s.put(v, k));
const queueAll = () => run<QueuedSale[]>("queue", "readonly", (s) => s.getAll() as IDBRequest<QueuedSale[]>);
const queuePut = (q: QueuedSale) => run("queue", "readwrite", (s) => s.put(q));
const queueDel = (key: string) => run("queue", "readwrite", (s) => s.delete(key));
const byDate = (a: QueuedSale, b: QueuedSale) => a.body.at.localeCompare(b.body.at);

// ── Réseau ───────────────────────────────────────────────────
export class NetError extends Error {}
/** Erreur de réseau (pas de réponse du serveur) : on passe hors ligne. Une erreur du serveur, elle, reste affichée. */
export const isNetError = (e: unknown) => e instanceof NetError || e instanceof TypeError || (e instanceof DOMException && e.name === "AbortError");
/** Internet coupé mais box allumée : une requête peut attendre très longtemps. Au-delà du délai, on considère la connexion perdue. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const h = setTimeout(() => reject(new NetError("timeout")), ms);
    p.then((v) => { clearTimeout(h); resolve(v); }, (e) => { clearTimeout(h); reject(e); });
  });
}
async function getJson(url: string, ms: number, init?: RequestInit) {
  const ctl = new AbortController();
  const h = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { cache: "no-store", ...init, signal: ctl.signal });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } finally { clearTimeout(h); }
}

// ── Recherche dans la copie locale (mêmes règles que le serveur) ──
const toPos = (p: SnapProduct, withCost: boolean): PosProduct => ({
  productId: p.productId, reference: p.reference, name: p.name, unitPrice: p.unitPrice, stockTracked: p.stockTracked,
  available: p.available, packQuantity: p.packQuantity, ...(p.tariffs ? { tariffs: p.tariffs } : {}), ...(p.img ? { img: p.img } : {}),
  ...(withCost && p.purchasePrice !== undefined ? { purchasePrice: p.purchasePrice } : {}),
});
const has = (p: SnapProduct, t: string) => p.name.toLowerCase().includes(t) || p.reference.toLowerCase().includes(t);

export function localSearch(snap: Snapshot, q: string, withCost: boolean) {
  const term = q.trim().slice(0, 100);
  if (!term) return { exact: null, exactQty: 1, results: [] as PosProduct[] };
  const lc = term.toLowerCase();
  const code = snap.products.find((p) => p.barcodes.some((b) => b.toLowerCase() === lc) || (p.packBarcode && p.packBarcode.toLowerCase() === lc));
  if (code) {
    const pos = toPos(code, withCost);
    return { exact: pos, exactQty: code.packBarcode?.toLowerCase() === lc ? code.packQuantity : 1, results: [pos] };
  }
  const t = term.toLowerCase();
  const results = snap.products.filter((p) => has(p, t)).sort((a, b) => a.name.localeCompare(b.name, "fr")).slice(0, 40).map((p) => toPos(p, withCost));
  return { exact: null, exactQty: 1, results };
}

export function localCatalog(snap: Snapshot, f: { q: string; family: string; fav: boolean; sort: string }, withCost: boolean) {
  const t = f.q.trim().toLowerCase();
  let list = snap.products.filter((p) => (!t || has(p, t) || p.barcodes.includes(f.q.trim())) && (!f.fav || p.fav) && (!f.family || p.family === f.family));
  const cmp: Record<string, (a: SnapProduct, b: SnapProduct) => number> = {
    reference: (a, b) => a.reference.localeCompare(b.reference, "fr"),
    price: (a, b) => a.unitPrice - b.unitPrice,
    stock: (a, b) => b.available - a.available,
  };
  list = list.sort(cmp[f.sort] ?? ((a, b) => a.name.localeCompare(b.name, "fr")));
  return list.slice(0, 300).map((p) => toPos(p, withCost));
}

// ── Numéro provisoire HL-XXXX-0001 (XXXX = ce PC, pour ne pas confondre deux caisses) ──
async function nextNo() {
  let dev = await kvGet<string>("device");
  if (!dev) { dev = crypto.randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase(); await kvSet("device", dev); }
  const n = ((await kvGet<number>("seq")) ?? 0) + 1;
  await kvSet("seq", n);
  return `HL-${dev}-${String(n).padStart(4, "0")}`;
}

export type SendError = "auth" | "server" | string;

/**
 * État de la caisse hors ligne. offline passe à vrai dès qu'un appel au serveur échoue faute de réseau ;
 * un test toutes les 15 s le remet à faux, puis les ventes en attente partent.
 */
export function useOffline() {
  const [offline, setOffline] = useState(false);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [queue, setQueue] = useState<QueuedSale[]>([]);
  const [needLogin, setNeedLogin] = useState(false);
  const [sending, setSending] = useState(false);
  const snapRef = useRef<Snapshot | null>(null);
  const busy = useRef(false);
  const offlineRef = useRef(false);

  const goOffline = useCallback(() => { offlineRef.current = true; setOffline(true); }, []);
  const reloadQueue = useCallback(async () => { try { setQueue((await queueAll()).sort(byDate)); } catch { /* IndexedDB indisponible */ } }, []);

  const refreshSnapshot = useCallback(async () => {
    try {
      const r = await getJson("/api/offline/snapshot", 30_000);
      if (r.status === 401) { setNeedLogin(true); return; }
      if (r.status !== 200 || !Array.isArray(r.data?.products)) return;
      snapRef.current = r.data as Snapshot;
      setSnap(snapRef.current);
      await kvSet("snapshot", snapRef.current);
    } catch (e) { if (isNetError(e)) goOffline(); }
  }, [goOffline]);

  /** Envoie les ventes en attente, dans l'ordre. S'arrête au premier problème de réseau ou de session. */
  const flush = useCallback(async () => {
    if (busy.current) return;
    busy.current = true; setSending(true);
    let sentAny = false;
    try {
      const send = async () => {
        for (const q of (await queueAll()).sort(byDate)) {
          let r: { status: number; data: { error?: string } };
          try {
            r = await getJson("/api/offline/sale", 30_000, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q.body) });
          } catch (e) { if (isNetError(e)) goOffline(); return; }
          if (r.status === 401) { setNeedLogin(true); return; }
          setNeedLogin(false);
          if (r.status === 200) { await queueDel(q.body.key); sentAny = true; continue; }
          // Refus du serveur (ex. client à crédit supprimé) : la vente reste, avec la raison, pour décision.
          await queuePut({ ...q, tries: q.tries + 1, error: r.data?.error ?? "server" });
          if (r.status >= 500) return; // serveur en difficulté : on réessaiera plus tard
        }
      };
      // Un seul onglet envoie à la fois (la clé de vente évite déjà tout doublon côté serveur).
      if (navigator.locks) await navigator.locks.request("ibragest-offline-sync", send); else await send();
    } finally {
      busy.current = false; setSending(false);
      await reloadQueue();
      if (sentAny) void refreshSnapshot(); // soldes et stock à jour après l'envoi
    }
  }, [goOffline, reloadQueue, refreshSnapshot]);

  const ping = useCallback(async () => {
    try {
      const r = await getJson("/api/offline/ping", 6000);
      if (r.status === 401) { setNeedLogin(true); offlineRef.current = false; setOffline(false); return; }
      if (r.status !== 200) return;
      offlineRef.current = false; setOffline(false); setNeedLogin(false);
      void flush();
    } catch { /* toujours hors ligne */ }
  }, [flush]);

  // Démarrage : copie locale et ventes en attente, puis copie fraîche si internet répond.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const s = await kvGet<Snapshot>("snapshot");
        if (live && s && !snapRef.current) { snapRef.current = s; setSnap(s); }
      } catch { /* IndexedDB indisponible */ }
      await reloadQueue();
      if (!live) return;
      await refreshSnapshot();
      if (live && !offlineRef.current) void flush();
    })();
    return () => { live = false; };
  }, [reloadQueue, refreshSnapshot, flush]);

  // Hors ligne : test toutes les 15 s. En ligne : nouvel essai des ventes refusées par minute, copie fraîche toutes les 15 min.
  useEffect(() => {
    const h = setInterval(() => {
      if (offlineRef.current) void ping();
    }, 15_000);
    const h2 = setInterval(() => { if (!offlineRef.current) void flush(); }, 60_000);
    const h3 = setInterval(() => { if (!offlineRef.current) void refreshSnapshot(); }, 15 * 60_000);
    const on = () => void ping();
    const off = () => goOffline();
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { clearInterval(h); clearInterval(h2); clearInterval(h3); window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, [ping, flush, refreshSnapshot, goOffline]);

  /** Garde une vente faite sans internet. Le stock affiché baisse tout de suite sur ce PC. */
  const saveSale = useCallback(async (body: Omit<OfflineSaleBody, "no" | "at">, ticket: Omit<TicketSale, "saleNumber" | "date" | "id">) => {
    const no = await nextNo(), at = new Date().toISOString();
    const q: QueuedSale = { body: { ...body, no, at }, ticket: { ...ticket, id: body.key, saleNumber: no, date: at }, tries: 0 };
    await queuePut(q);
    const s = snapRef.current;
    if (s) {
      const delta = new Map<string, number>();
      // Repris en bon état : remis en stock. Abîmé : le stock ne bouge pas.
      for (const l of body.lines) if (l.productId && l.ret !== "damaged") delta.set(l.productId, (delta.get(l.productId) ?? 0) + (l.ret || body.mode === "return" ? -l.quantity : l.quantity));
      snapRef.current = { ...s, products: s.products.map((p) => (p.stockTracked && delta.has(p.productId) ? { ...p, available: p.available - delta.get(p.productId)! } : p)) };
      setSnap(snapRef.current);
      kvSet("snapshot", snapRef.current).catch(() => {});
    }
    await reloadQueue();
    return q;
  }, [reloadQueue]);

  const removeSale = useCallback(async (key: string) => { await queueDel(key); await reloadQueue(); }, [reloadQueue]);
  const retry = useCallback(async () => { if (offlineRef.current) await ping(); else await flush(); }, [ping, flush]);

  return { offline, goOffline, snap, queue, needLogin, sending, saveSale, removeSale, retry };
}
export type OfflineState = ReturnType<typeof useOffline>;
