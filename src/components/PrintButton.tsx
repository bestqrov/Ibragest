"use client";

import { useEffect } from "react";

export function PrintButton({ label, auto = false }: { label: string; auto?: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const h = setTimeout(() => window.print(), 300);
    return () => clearTimeout(h);
  }, [auto]);
  return <button type="button" className="btn btn-primary print:hidden" onClick={() => window.print()}>{label}</button>;
}
