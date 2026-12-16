"use client";

import { CloudOff, Printer, RefreshCw, Trash2, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AppDialog } from "@/components/AppDialog";
import { SaleSheet } from "@/components/SaleSheet";
import { TicketPaper } from "@/components/TicketPaper";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { formatMoney } from "@/lib/money";
import type { Snapshot } from "@/lib/offlineTypes";
import type { OfflineState, QueuedSale, TicketSale } from "./offline";
import { Modal } from "./Pos";

/** Raisons de refus du serveur, en clair pour le caissier. */
const REFUS: Record<string, string> = {
  clientRequired: "Vente à crédit : le client n'existe plus. Supprimez-la ou refaites-la avec un autre client.",
  forbidden: "Le compte connecté n'a pas le droit d'utiliser la caisse.",
  invalidLine: "Ligne de vente invalide.",
  invalidPayment: "Montant invalide.",
  empty: "Vente vide.",
  server: "Erreur du serveur, nouvel essai automatique.",
};

const when = (iso: string, lang: Lang) => new Date(iso).toLocaleString(lang === "ar" ? "ar-MA" : "fr-MA", { numberingSystem: "latn", dateStyle: "short", timeStyle: "short" });

/** Pastille d'état dans l'en-tête de la caisse + liste des ventes en attente. */
export function OfflineBadge({ off, lang, onPrint }: { off: OfflineState; lang: Lang; onPrint: (s: TicketSale) => void }) {
  const [open, setOpen] = useState(false);
  const n = off.queue.length, bad = off.queue.filter((q) => q.error).length;
  if (!off.offline && !n && !off.needLogin) return null;
  const [cls, text] = off.offline
    ? ["bg-red-600", n ? `Hors ligne · ${n} en attente` : "Hors ligne"]
    : off.needLogin ? ["bg-amber-600", `Reconnectez-vous pour envoyer ${n} vente${n > 1 ? "s" : ""}`]
    : bad ? ["bg-amber-600", `${bad} vente${bad > 1 ? "s" : ""} à vérifier`]
    : ["bg-blue-600", `Envoi de ${n} vente${n > 1 ? "s" : ""}…`];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Ventes gardées sur ce PC"
        className={`flex h-9 items-center gap-2 rounded-md px-3 text-sm font-bold text-white shadow ${cls}`}>
        {off.offline ? <WifiOff className="size-4" aria-hidden /> : <CloudOff className="size-4" aria-hidden />}{text}
      </button>
      {open && <QueueList off={off} lang={lang} onPrint={onPrint} onClose={() => setOpen(false)} />}
    </>
  );
}

function QueueList({ off, lang, onPrint, onClose }: { off: OfflineState; lang: Lang; onPrint: (s: TicketSale) => void; onClose: () => void }) {
  const [del, setDel] = useState<QueuedSale | null>(null);
  const m = (v: number) => formatMoney(v, lang);
  return (
    <Modal title="Ventes hors ligne" onClose={onClose} closeLabel="Fermer">
      <div className="flex flex-col gap-3 text-slate-900">
        <p className={`rounded-lg px-3 py-2 text-sm ${off.offline ? "bg-red-50 text-red-900" : "bg-slate-100 text-slate-700"}`}>
          {off.offline
            ? "Pas de connexion. Vous pouvez continuer à vendre : les ventes sont gardées sur ce PC et partiront seules au retour d'internet."
            : off.needLogin ? <>La session a expiré. <a href="/login" target="_blank" className="font-semibold underline">Se reconnecter</a>, puis revenir ici : l&apos;envoi reprend seul.</>
            : "Connexion rétablie : les ventes sont envoyées au serveur."}
          {off.snap && <span className="mt-1 block text-xs opacity-80">Articles et clients du {when(off.snap.at, lang)}.</span>}
        </p>
        {off.queue.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">Aucune vente en attente.</p> : (
          <ul className="flex max-h-[50vh] flex-col divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
            {off.queue.map((q) => (
              <li key={q.body.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <span className="font-mono font-semibold">{q.body.no}</span>
                <span className="text-slate-500">{when(q.body.at, lang)}</span>
                <span className="truncate">{q.ticket.clientName || "Comptoir"}</span>
                <span className="ms-auto font-bold tabular-nums">{q.ticket.isReturn ? "− " : ""}{m(Math.abs(q.ticket.total))}</span>
                <button type="button" onClick={() => onPrint(q.ticket)} title="Imprimer le ticket" aria-label="Imprimer le ticket" className="grid size-9 place-items-center rounded-md hover:bg-slate-100"><Printer className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => setDel(q)} title="Supprimer" aria-label="Supprimer" className="grid size-9 place-items-center rounded-md text-red-700 hover:bg-red-50"><Trash2 className="size-4" aria-hidden /></button>
                {q.error && <span role="alert" className="basis-full text-xs text-amber-800">Refusée par le serveur : {REFUS[q.error] ?? q.error}</span>}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Fermer</button>
          <button type="button" className="btn btn-primary" disabled={off.sending || !off.queue.length} onClick={() => void off.retry()}>
            <RefreshCw className={`size-4 ${off.sending ? "animate-spin" : ""}`} aria-hidden />Envoyer maintenant
          </button>
        </div>
      </div>
      {del && (
        <AppDialog title="Supprimer la vente hors ligne" confirmLabel="Supprimer"
          message={<>La vente <b>{del.body.no}</b> ({m(Math.abs(del.ticket.total))}) ne sera jamais envoyée : ni le stock, ni la caisse, ni le solde du client n&apos;en tiendront compte. Continuer ?</>}
          onConfirm={() => { void off.removeSale(del.body.key); setDel(null); }} onClose={() => setDel(null)} />
      )}
    </Modal>
  );
}

/**
 * Impression d'un ticket sans serveur : le ticket est dessiné dans la page puis imprimé ;
 * tout le reste de la page est masqué à l'impression (classe local-printing sur body).
 */
export function LocalPrint({ t, sale, snap, onDone }: { t: Dict; sale: TicketSale; snap: Snapshot; onDone: () => void }) {
  const [box, setBox] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.createElement("div");
    el.id = "local-print";
    document.body.appendChild(el);
    setBox(el);
    return () => { el.remove(); document.body.classList.remove("local-printing"); };
  }, []);
  useEffect(() => {
    if (!box) return;
    let live = true;
    const h = setTimeout(async () => {
      // Attend le logo (3 s au plus), sinon il peut manquer sur le papier
      await Promise.race([Promise.all([...box.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 3000))]);
      if (!live) return;
      document.body.classList.add("local-printing");
      window.print();
      document.body.classList.remove("local-printing");
      onDone();
    }, 100);
    return () => { live = false; clearTimeout(h); };
  }, [box, onDone]);
  if (!box) return null;
  const paper = snap.paper, copies = Math.max(1, snap.copies || 1);
  const sheet = paper === "A4" || paper === "A5";
  const width = paper === "58" ? "58mm" : paper === "50" ? "50mm" : "80mm";
  return createPortal(
    <>
      <style>{sheet ? `@page { size: ${paper}; margin: 0 }` : `@page { size: ${width} auto; margin: 0 }`}</style>
      {sheet
        ? <SaleSheet t={t} sale={sale} s={snap.settings} paper={paper} copies={copies} number={sale.saleNumber}
            title={sale.isReturn ? "BON DE RETOUR" : "BON DE VENTE"} showLogo={snap.settings.logoOnTicket} payment footer={snap.settings.ticketFooter} />
        : Array.from({ length: copies }, (_, i) => <TicketPaper key={i} t={t} sale={sale} s={snap.settings} width={width} />)}
    </>,
    box,
  );
}
