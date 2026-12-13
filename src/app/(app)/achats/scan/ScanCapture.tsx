"use client";

import { Camera, FileUp, RotateCw, ScanLine, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import { MAX_PAGES } from "@/lib/scanCalc";
import { loadPages, pageJpeg, readPage, rotatePage, type ScanPage } from "@/lib/scanEngine";
import { parseScan } from "@/lib/scanParse";
import { createScanAction } from "./actions";

type Item = ScanPage & { id: number };

function Thumb({ page }: { page: ScanPage }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, s = page.canvas;
    if (!c) return;
    const k = 480 / Math.max(s.width, s.height);
    c.width = s.width * k; c.height = s.height * k;
    c.getContext("2d")!.drawImage(s, 0, 0, c.width, c.height);
  }, [page]);
  return <canvas ref={ref} className="max-h-72 max-w-full rounded shadow" />;
}

/** Photo ou fichier → lecture gratuite sur l'appareil → document « en attente ». */
export function ScanCapture({ t }: { t: Dict }) {
  const s = t.purchases.scan;
  const router = useRouter();
  const [pages, setPages] = useState<Item[]>([]);
  const [step, setStep] = useState("");
  const [err, setErr] = useState("");
  const ids = useRef(0);
  const busy = step !== "";

  const add = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    setErr("");
    let left = MAX_PAGES - pages.length;
    for (const f of Array.from(files)) {
      if (left <= 0) { setErr(fmt(s.err.tooMany, { max: String(MAX_PAGES) })); break; }
      try {
        const r = await loadPages(f, left);
        left -= r.pages.length;
        setPages((ps) => [...ps, ...r.pages.map((p) => ({ ...p, id: ++ids.current }))]);
        if (r.more) setErr(fmt(s.err.tooMany, { max: String(MAX_PAGES) }));
      } catch { setErr(s.err.badFile); }
    }
  };

  const read = async () => {
    setErr("");
    try {
      const boxes = [];
      for (let i = 0; i < pages.length; i++) { setStep(fmt(s.reading, { p: String(i + 1), n: String(pages.length) })); boxes.push(await readPage(pages[i])); }
      setStep(s.saving);
      const parsed = parseScan(boxes), images = [];
      for (const p of pages) images.push(await pageJpeg(p));
      const r = await createScanAction(images, parsed).catch(() => ({ error: "server" as const }));
      if ("error" in r) { setErr(s.err[r.error]); return setStep(""); }
      router.push(`/achats/scan/${r.id}`);
    } catch (e) {
      console.error("scan", e);
      setErr(s.err.engine); setStep("");
    }
  };

  const pick = "flex min-h-28 flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center font-semibold transition focus-within:ring-2 focus-within:ring-indigo-300";
  return (
    <section className="card flex min-w-0 flex-col gap-4 p-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}>
      <div className={`flex flex-col gap-3 sm:flex-row ${busy ? "pointer-events-none opacity-50" : ""}`}>
        <label className={`${pick} border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100`}>
          <Camera className="size-9" aria-hidden />{s.photo}
          <input type="file" accept="image/*" capture="environment" disabled={busy} className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </label>
        <label className={`${pick} border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100`}>
          <FileUp className="size-9" aria-hidden />{s.file}<span className="text-xs font-normal text-slate-500">{s.dropHint}</span>
          <input type="file" accept="image/*,application/pdf" multiple disabled={busy} className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      {err && <Notice kind="err">{err}</Notice>}
      {pages.length === 0 ? <p className="text-sm text-slate-500">{s.tips}</p> : (
        <>
          <p className="text-sm text-slate-600">{fmt(s.pagesHint, { n: String(pages.length), max: String(MAX_PAGES) })}</p>
          <ul className="flex flex-wrap gap-3">
            {pages.map((p) => (
              <li key={p.id} className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 p-2">
                <Thumb page={p} />
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => setPages(pages.map((x) => (x.id === p.id ? { ...rotatePage(x), id: ++ids.current } : x)))} className="btn h-9 px-3"><RotateCw className="size-4" aria-hidden />{s.rotate}</button>
                  <button type="button" disabled={busy} onClick={() => setPages(pages.filter((x) => x.id !== p.id))} className="btn h-9 px-3"><X className="size-4 text-red-600" aria-hidden />{s.remove}</button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" onClick={read} disabled={busy} aria-live="polite"
            className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-indigo-500 to-blue-700 text-lg font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-80">
            <ScanLine className={`size-6 ${busy ? "animate-pulse" : ""}`} aria-hidden />{step || s.read}
          </button>
          <p className="text-xs text-slate-500">{s.firstTime}</p>
        </>
      )}
    </section>
  );
}
