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
  const [evt, setEvt] = useState<BIP | null>(null);

  useEffect(() => {
    const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    const later = Number(localStorage.getItem(KEY) || 0) > Date.now();
    if (!phone || installed || later) return;
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) { setMode("ios"); return; }
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); setMode("android"); };
    const onDone = () => setMode(null);
    addEventListener("beforeinstallprompt", onBip);
    addEventListener("appinstalled", onDone);
    return () => { removeEventListener("beforeinstallprompt", onBip); removeEventListener("appinstalled", onDone); };
  }, []);

  if (!mode) return null;
  // « Plus tard » : on redemande dans 3 jours
  const later = () => { localStorage.setItem(KEY, String(Date.now() + 3 * 864e5)); setMode(null); };
  const install = async () => { if (!evt) return; await evt.prompt(); await evt.userChoice.catch(() => null); setEvt(null); setMode(null); };

  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/40 print:hidden" role="dialog" aria-label="Installer IbraGest">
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
        {mode === "ios" ? (
          <ol className="mt-5 space-y-3 rounded-2xl bg-slate-100 p-4 text-sm">
            <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-blue-600 shadow-sm"><Share className="size-5" /></span><span>Touchez le bouton <b>Partager</b> en bas de Safari</span></li>
            <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-white text-slate-700 shadow-sm"><PlusSquare className="size-5" /></span><span>Choisissez <b>Sur l&apos;écran d&apos;accueil</b></span></li>
          </ol>
        ) : null}
        <div className="mt-5 flex gap-3">
          <button onClick={later} className="h-12 flex-1 rounded-full border border-slate-300 font-semibold text-slate-700">{mode === "ios" ? "Compris" : "Plus tard"}</button>
          {mode === "android" && (
            <button onClick={install} className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-full bg-[#0b2257] font-semibold text-white shadow-md">
              <Download className="size-5" aria-hidden />Installer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
