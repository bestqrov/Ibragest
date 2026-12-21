"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Lecture d'un code-barres avec la caméra du téléphone (ZXing, Android et iPhone).
 * Bouton affiché seulement sur petit écran ; le site doit être en HTTPS.
 */
export function CameraScan({ onCode, className = "" }: { onCode: (code: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Scanner avec la caméra" title="Scanner avec la caméra"
        className={`grid shrink-0 place-items-center rounded-lg bg-slate-800 text-white sm:hidden ${className || "size-10"}`}>
        <Camera className="size-5" aria-hidden />
      </button>
      {open && <Viewer onClose={() => setOpen(false)} onCode={(c) => { setOpen(false); onCode(c); }} />}
    </>
  );
}

function Viewer({ onClose, onCode }: { onClose: () => void; onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  const done = useRef(onCode);
  done.current = onCode;

  useEffect(() => {
    let stop: (() => void) | undefined, off = false;
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const ctl = await reader.decodeFromConstraints({ video: { facingMode: "environment" } }, video.current!, (res) => {
          if (res && !off) { off = true; navigator.vibrate?.(80); ctl.stop(); done.current(res.getText().trim()); }
        });
        stop = () => ctl.stop();
        if (off) ctl.stop();
      } catch {
        setErr("Caméra indisponible : autorisez la caméra pour ce site (HTTPS requis).");
      }
    })();
    return () => { off = true; stop?.(); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-label="Scanner un code-barres">
      <button type="button" onClick={onClose} aria-label="Fermer" className="absolute end-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-white/20 text-white">
        <X className="size-6" aria-hidden />
      </button>
      <video ref={video} className="h-full w-full object-cover" muted playsInline />
      <div className="pointer-events-none absolute inset-x-8 top-1/2 h-32 -translate-y-1/2 rounded-xl border-4 border-emerald-400/80" aria-hidden />
      <p className="absolute inset-x-0 bottom-8 px-4 text-center text-sm text-white">{err || "Placez le code-barres dans le cadre"}</p>
    </div>
  );
}

/** Pour les formulaires de recherche (GET) : met le code dans « q », choisit « code-barres » et envoie. */
export function CameraSearch() {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span ref={ref} className="contents">
      <CameraScan onCode={(code) => {
        const form = ref.current?.closest("form");
        if (!form) return;
        const q = form.elements.namedItem("q"), by = form.elements.namedItem("by");
        if (q instanceof HTMLInputElement) q.value = code;
        if (by instanceof HTMLSelectElement) by.value = "barcode";
        form.requestSubmit();
      }} />
    </span>
  );
}
