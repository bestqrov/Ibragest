"use client";

import { Download, PlusSquare, Share } from "lucide-react";
import { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "ibg-install-later";

/**
 * Téléphone : à la première ouverture, propose d'installer IbraGest sur l'écran d'accueil.
 * Android (Chrome) : vraie boîte d'installation. iPhone (Safari) : explication Partager → « Sur l'écran d'accueil ».
 */
export function InstallPrompt() {
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  /** iPhone : Chrome (CriOS), Firefox (FxiOS)… ont le bouton Partager en haut, pas en bas. */
  const [iosBrowser, setIosBrowser] = useState<"safari" | "chrome" | "other">("safari");
  const [evt, setEvt] = useState<BIP | null>(null);
  // Bouton vert du haut : visible tant que l'application n'est pas installée (même après « Plus tard »)
  const [bar, setBar] = useState<"android" | "ios" | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    const later = Number(localStorage.getItem(KEY) || 0) > Date.now();
    if (!phone || installed) return;
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (ios) setIosBrowser(/CriOS/i.test(navigator.userAgent) ? "chrome" : /FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent) ? "other" : "safari");
    setBar(ios ? "ios" : "android");
    setMode(ios ? "ios" : "android");
    if (!later && ios) setOpen(true);
    if (ios) return;
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); if (!later) setOpen(true); };
    const onDone = () => { setBar(null); setOpen(false); };
    addEventListener("beforeinstallprompt", onBip);
    addEventListener("appinstalled", onDone);
    return () => { removeEventListener("beforeinstallprompt", onBip); removeEventListener("appinstalled", onDone); };
  }, []);

  if (!bar) return null;
  // « Plus tard » : la fenêtre se rouvre dans 3 jours ; le bouton vert reste
  const later = () => { localStorage.setItem(KEY, String(Date.now() + 3 * 864e5)); setOpen(false); };
  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const r = await evt.userChoice.catch(() => null);
    setEvt(null); setOpen(false);
    if (r?.outcome === "accepted") setBar(null);
  };

  return (
    <>
      <button type="button" onClick={() => (evt ? void install() : setOpen(true))}
        className="theme-fixed flex w-full items-center justify-center gap-2 bg-emerald-600 py-2.5 text-sm font-semibold text-white shadow-md active:bg-emerald-700 print:hidden">
        <Download className="size-4" aria-hidden />Installer l&apos;application sur ce téléphone
      </button>
      {open && <div className="fixed inset-0 z-[60] flex items-end bg-black/40 print:hidden" role="dialog" aria-label="Installer IbraGest">
      <div className="w-full rounded-t-3xl bg-white px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 text-slate-900 shadow-2xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden />
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="size-16 rounded-2xl shadow-md" />
          <div>
            <p className="text-lg font-bold">Installer IbraGest</p>
            <p className="text-sm text-slate-500">Ajoutez l&apos;application à l&apos;écran d&apos;accueil de votre téléphone.</p>
          </div>
        </div>
        {mode === "android" && !evt && (
          <ol className="mt-5 space-y-3 rounded-2xl bg-slate-100 p-4 text-sm">
            <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-lg font-bold text-slate-700 shadow-sm">⋮</span><span>Touchez le menu <b>⋮</b> en haut de Chrome</span></li>
            <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-slate-700 shadow-sm"><PlusSquare className="size-5" /></span><span>Choisissez <b>Installer l&apos;application</b> ou <b>Ajouter à l&apos;écran d&apos;accueil</b></span></li>
          </ol>
        )}
        {mode === "ios" ? (
          // Étapes en texte seulement (pas d'aspect bouton) : le site ne peut pas installer lui-même sur iPhone
          <ol className="mt-5 space-y-3 text-sm text-slate-800">
            <li className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Sur iPhone, l&apos;installation se fait depuis le menu du navigateur (Apple ne permet pas de bouton direct).</li>
            {(iosBrowser === "chrome"
              ? [<>Touchez <Share className="mx-0.5 inline size-4 text-blue-600" /> <b>Partager</b> en haut à droite (dans la barre d&apos;adresse) — ou <b>•••</b> en bas, puis <b>Partager</b></>]
              : iosBrowser === "other" ? [<>Ouvrez le menu du navigateur et touchez <b>Partager</b></>]
              : [<>En bas de Safari, touchez <b>☰</b> ou <b>•••</b> à côté de l&apos;adresse</>, <>Touchez <Share className="mx-0.5 inline size-4 text-blue-600" /> <b>Partager</b></>]
            ).concat([
              <>Faites défiler et choisissez <PlusSquare className="mx-0.5 inline size-4" /> <b>Sur l&apos;écran d&apos;accueil</b></>,
              <>Laissez <b>Ouvrir comme app web</b> activé, puis touchez <b>Ajouter</b></>,
            ]).map((step, i) => (
              <li key={i} className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#0b2257] text-xs font-bold text-white">{i + 1}</span><span>{step}</span></li>
            ))}
            {iosBrowser !== "safari" && <li className="text-xs text-slate-500">Si l&apos;option n&apos;apparaît pas, ouvrez ce site dans <b>Safari</b> et refaites ces étapes.</li>}
          </ol>
        ) : null}
        <div className="mt-5 flex gap-3">
          <button onClick={later} className="h-12 flex-1 rounded-full border border-slate-300 font-semibold text-slate-700">{mode === "ios" || !evt ? "Compris" : "Plus tard"}</button>
          {mode === "android" && evt && (
            <button onClick={install} className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-full bg-[#0b2257] font-semibold text-white shadow-md">
              <Download className="size-5" aria-hidden />Installer
            </button>
          )}
        </div>
      </div>
    </div>}
    </>
  );
}
