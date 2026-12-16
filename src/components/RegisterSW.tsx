"use client";

import { useEffect } from "react";

export function RegisterSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // updateViaCache "none" : une nouvelle version de sw.js est prise tout de suite, sans cache HTTP.
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    // Demande au navigateur de ne pas effacer les ventes gardées hors ligne quand le disque se remplit.
    navigator.storage?.persist?.().catch(() => {});
  }, []);
  return null;
}
