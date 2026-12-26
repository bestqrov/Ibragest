import type { Box } from "./scanParse";

/**
 * Lecture gratuite dans le navigateur : texte du PDF s'il existe, sinon reconnaissance PP-OCR (public/scan).
 * L'image ne quitte pas l'appareil pour être lue ; seule la photo compressée est enregistrée avec le document.
 */
export type ScanPage = { canvas: HTMLCanvasElement; boxes: Box[] | null };

const LONG = 2400; // côté long gardé en mémoire et envoyé à l'IA : les petits caractères doivent rester lisibles
const OCR = 2000; // côté long utilisé pour la lecture gratuite
const canvasOf = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function draw(src: CanvasImageSource, w: number, h: number, long: number) {
  const k = Math.min(1, long / Math.max(w, h)), c = canvasOf(w * k, h * k), g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

async function imagePage(file: File): Promise<ScanPage> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // l'orientation de la photo (EXIF) est appliquée par le navigateur
    return { canvas: draw(img, img.naturalWidth, img.naturalHeight, LONG), boxes: null };
  } finally { URL.revokeObjectURL(url); }
}

type PdfItem = { str?: string; transform: number[]; width: number; height: number };
type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number; convertToViewportPoint(x: number, y: number): number[] };
  render(o: object): { promise: Promise<void> }; getTextContent(): Promise<{ items: PdfItem[] }>;
};
type PdfLib = { GlobalWorkerOptions: { workerSrc: string }; getDocument(o: object): { promise: Promise<{ numPages: number; getPage(n: number): Promise<PdfPage> }>; destroy(): Promise<void> } };

async function pdfPages(file: File, max: number): Promise<{ pages: ScanPage[]; more: boolean }> {
  const base = "/scan/";
  const lib = (await import(/* webpackIgnore: true */ `${base}pdf.min.mjs`)) as PdfLib;
  lib.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try {
    const doc = await task.promise, pages: ScanPage[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
      const p = await doc.getPage(i), one = p.getViewport({ scale: 1 });
      const vp = p.getViewport({ scale: LONG / Math.max(one.width, one.height) }), canvas = canvasOf(vp.width, vp.height);
      const g = canvas.getContext("2d")!;
      g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height);
      await p.render({ canvas, canvasContext: g, viewport: vp }).promise;
      const k = vp.width / one.width;
      const items = (await p.getTextContent()).items.filter((t) => t.str?.trim()).map((t): Box => {
        const [x, y] = vp.convertToViewportPoint(t.transform[4], t.transform[5]), h = (t.height || Math.abs(t.transform[3]) || 8) * k;
        return { x, y: y - h, w: t.width * k, h, t: t.str! };
      });
      const boxes = mergeWords(items);
      pages.push({ canvas, boxes: boxes.reduce((s, b) => s + b.t.length, 0) > 60 ? boxes : null });
    }
    return { pages, more: doc.numPages > max };
  } finally { await task.destroy(); }
}

/** Les PDF donnent parfois le texte mot par mot : on recolle les mots d'une même cellule. */
export function mergeWords(items: Box[]): Box[] {
  const out: Box[] = [];
  for (const b of [...items].sort((p, q) => (Math.abs(p.y - q.y) < Math.min(p.h, q.h) * 0.4 ? p.x - q.x : p.y - q.y))) {
    const a = out.find((o) => Math.abs(o.y + o.h - b.y - b.h) < 0.35 * Math.min(o.h, b.h) && b.x - (o.x + o.w) < 0.55 * b.h && b.x - (o.x + o.w) > -0.3 * b.h);
    if (!a) { out.push({ ...b }); continue; }
    a.t += (b.x - (a.x + a.w) > 0.12 * b.h && !a.t.endsWith(" ") ? " " : "") + b.t;
    a.w = b.x + b.w - a.x; a.h = Math.max(a.h, b.h);
  }
  return out.map((b) => ({ ...b, t: b.t.trim() }));
}

export async function loadPages(file: File, max: number): Promise<{ pages: ScanPage[]; more: boolean }> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return pdfPages(file, max);
  return { pages: [await imagePage(file)], more: false };
}

/** Quart de tour vers la droite (photo prise de côté). */
export function rotatePage(p: ScanPage): ScanPage {
  const c = canvasOf(p.canvas.height, p.canvas.width), g = c.getContext("2d")!;
  g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(p.canvas, 0, 0);
  return { canvas: c, boxes: null };
}

const blobOf = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("toBlob"))), "image/jpeg", q));

/** Photo compressée conservée avec le document (base64, sans en-tête). */
export async function pageJpeg(p: ScanPage): Promise<string> {
  // 1,1 Mo au plus : 5 pages doivent passer dans un seul envoi (8 Mo en base64)
  let b: Blob | null = null;
  for (const [long, q] of [[LONG, 0.8], [LONG, 0.6], [2000, 0.6], [1600, 0.5]]) {
    b = await blobOf(draw(p.canvas, p.canvas.width, p.canvas.height, long), q);
    if (b.size <= 1_100_000) break;
  }
  const bytes = new Uint8Array(await b!.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

let worker: Worker | null = null, seq = 0;
/** Textes positionnés d'une page. */
export async function readPage(p: ScanPage): Promise<Box[]> {
  if (p.boxes) return p.boxes;
  const image = await (await blobOf(draw(p.canvas, p.canvas.width, p.canvas.height, OCR), 0.92)).arrayBuffer();
  const w = (worker ??= new Worker("/scan/ocr-worker.js", { type: "module" })), id = ++seq;
  return new Promise<Box[]>((ok, ko) => {
    const end = () => { w.removeEventListener("message", msg); w.removeEventListener("error", bad); };
    const bad = () => { end(); w.terminate(); worker = null; ko(new Error("ocr")); };
    const msg = (e: MessageEvent<{ id: number; boxes?: Box[]; error?: string }>) => {
      if (e.data.id !== id) return;
      end();
      if (e.data.boxes) ok(e.data.boxes); else ko(new Error(e.data.error));
    };
    w.addEventListener("message", msg); w.addEventListener("error", bad);
    w.postMessage({ id, image }, [image]);
  });
}
