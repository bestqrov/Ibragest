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
    let off = false, stream: MediaStream | null = null, stopZx: (() => void) | undefined;
    const found = (code: string) => {
      if (off || !code) return;
      off = true; navigator.vibrate?.(80); stopZx?.(); stream?.getTracks().forEach((t) => t.stop());
      done.current(code.trim());
    };
    (async () => {
      try {
        // Haute résolution + mise au point continue : indispensable pour les codes-barres (1D)
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] },
        });
        if (off) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        // 1) Détecteur natif du téléphone (Chrome Android, iPhone récent) : rapide et fiable
        const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
        if (BD) {
          const det = new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93", "itf", "codabar", "qr_code"] });
          const tick = async () => {
            if (off) return;
            try { const r = await det.detect(v); if (r[0]?.rawValue) return found(r[0].rawValue); } catch { /* image pas prête */ }
            setTimeout(tick, 120);
          };
          return void tick();
        }
        // 2) Sinon ZXing en mode « essayer plus fort » sur les formats des produits
        const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
        const hints = new Map();
        hints.set(DecodeHintType.TRY_HARDER, true);
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.CODABAR, BarcodeFormat.QR_CODE]);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100 });
        const ctl = await reader.decodeFromVideoElement(v, (res) => { if (res) found(res.getText()); });
        stopZx = () => ctl.stop();
        if (off) ctl.stop();
      } catch {
        setErr("Caméra indisponible : autorisez la caméra pour ce site (HTTPS requis).");
      }
    })();
    return () => { off = true; stopZx?.(); stream?.getTracks().forEach((t) => t.stop()); };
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
        // Un article scanné doit apparaître même à 0 en stock ou dans une autre famille
        const filter = form.elements.namedItem("filter"), family = form.elements.namedItem("family"), stock = form.elements.namedItem("stock");
        if (filter instanceof HTMLSelectElement) filter.value = "all";
        if (stock instanceof HTMLSelectElement) stock.value = "";
        if (family instanceof HTMLSelectElement) family.value = "";
        form.requestSubmit();
      }} />
    </span>
  );
}
