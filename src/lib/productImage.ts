import { useRef, useState } from "react";

/**
 * Photo d'un article choisie par l'utilisateur → JPEG de 400 px au plus (data URL), quelle que soit la taille d'origine.
 * Les photos iPhone (HEIC), que Chrome et Edge n'ouvrent pas, sont converties, même si le fichier s'appelle « .jpeg ».
 */
const LONG = 400; // côté long, en pixels
const MAX_LENGTH = 400_000; // même limite que saveProduct (lib/products.ts)

function toJpeg(src: CanvasImageSource, w: number, h: number) {
  if (!w || !h) throw new Error("image vide");
  const k = Math.min(1, LONG / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // PNG transparent : fond blanc, pas noir
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  let out = "";
  for (const q of [0.8, 0.6, 0.4]) if ((out = c.toDataURL("image/jpeg", q)).length <= MAX_LENGTH) break;
  if (!out.startsWith("data:image/jpeg;base64,")) throw new Error("conversion impossible");
  return out;
}

async function decode(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return toJpeg(img, img.naturalWidth, img.naturalHeight);
  } finally { URL.revokeObjectURL(url); }
}

export async function productImage(file: Blob): Promise<string> {
  try { return await decode(file); }
  catch (e) {
    // Reconnu par le contenu (« ftyp »), pas par l'extension. Le convertisseur (~3 Mo) n'est chargé que dans ce cas.
    const head = String.fromCharCode(...new Uint8Array(await file.slice(4, 8).arrayBuffer()));
    if (head !== "ftyp") throw e;
    const { heicTo } = await import("heic-to/next");
    return decode(await heicTo({ blob: file, type: "image/jpeg", quality: 0.9 }));
  }
}

/** Photo prise dans l'état de la page au moment de l'envoi, pas dans un champ caché du formulaire. */
export function putImage(fd: FormData, image: string, before = "") {
  if (image === before) fd.set("imageKeep", "1");
  else { fd.set("image", image); fd.set("imageLength", String(image.length)); }
}

/** Choix de la photo : `busy` pendant la conversion, `failed` si le fichier n'est pas une image lisible. */
export function useProductImage(onImage: (dataUrl: string) => void) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const last = useRef(0);
  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    const n = ++last.current;
    setBusy(true); setFailed(false);
    try {
      const out = await productImage(file);
      if (n === last.current) onImage(out);
    } catch (e) {
      console.error("productImage", e);
      if (n === last.current) setFailed(true);
    }
    input.value = ""; // permet de rechoisir le même fichier
    if (n === last.current) setBusy(false);
  };
  return { busy, failed, pick };
}
