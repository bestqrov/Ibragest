"use client";

import { useEffect } from "react";

export function PrintButton({ label, auto = false }: { label: string; auto?: boolean }) {
  useEffect(() => {
    if (!auto) return;
    let live = true;
    // Attend que le logo soit chargé, sinon il peut manquer sur le papier (3 s au plus)
    const images = Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    const h = setTimeout(() => {
      void Promise.race([images, new Promise((r) => setTimeout(r, 3000))]).then(() => { if (live) window.print(); });
    }, 300);
    return () => { live = false; clearTimeout(h); };
  }, [auto]);
  return <button type="button" className="btn btn-primary print:hidden" onClick={() => window.print()}>{label}</button>;
}
