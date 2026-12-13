// Lecture gratuite des documents : PP-OCR (PaddleOCR) exécuté dans le navigateur, hors du fil principal.
import * as ort from "onnxruntime-web";
import { PaddleOcrService } from "ppu-paddle-ocr/web";

ort.env.wasm.wasmPaths = { wasm: new URL("ort.wasm", self.location.href).href };
ort.env.wasm.numThreads = 1;
const at = (f) => new URL(f, self.location.href).href;
let ready = null;
const service = () => (ready ??= (async () => {
  const s = new PaddleOcrService({
    model: { detection: at("det.ort"), recognition: at("rec.ort"), charactersDictionary: at("dict.txt") },
    session: { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
  });
  await s.initialize();
  return s;
})().catch((e) => { ready = null; throw e; }));

self.onmessage = async ({ data: { id, image } }) => {
  try {
    const r = await (await service()).recognize(image, { flatten: true, strategy: "per-box", noCache: true });
    self.postMessage({ id, boxes: r.results.map((x) => ({ x: x.box.x, y: x.box.y, w: x.box.width, h: x.box.height, t: x.text })) });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message ?? e) });
  }
};
