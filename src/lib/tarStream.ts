import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { createGzip } from "node:zlib";

/**
 * Archive .tar.gz écrite au fil de l'eau (sans fichier temporaire), lue sous Windows 10/11 par « tar -xzf ».
 * Chemins longs (node_modules) : en-tête PAX, comme GNU tar / bsdtar.
 */
export type TarEntry = { src: string; dest: string };

const BLOCK = 512;

function header(name: string, size: number, mode: number, mtime: number, type: "0" | "x") {
  const b = Buffer.alloc(BLOCK, 0);
  const put = (s: string, off: number, len: number) => b.write(s, off, len, "utf8");
  const num = (n: number, off: number, len: number) => b.write(n.toString(8).padStart(len - 1, "0") + "\0", off, len, "ascii");
  put(name, 0, 100);
  num(mode, 100, 8);
  num(0, 108, 8);
  num(0, 116, 8);
  num(size, 124, 12);
  num(Math.floor(mtime / 1000), 136, 12);
  b.write("        ", 148, 8, "ascii"); // somme de contrôle calculée avec des espaces
  b.write(type, 156, 1, "ascii");
  b.write("ustar\0", 257, 6, "ascii");
  b.write("00", 263, 2, "ascii");
  let sum = 0;
  for (const x of b) sum += x;
  b.write(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
  return b;
}

const pad = (size: number) => Buffer.alloc((BLOCK - (size % BLOCK)) % BLOCK, 0);

/** Enregistrement PAX « path=… » : sa longueur se compte elle-même. */
function paxPath(path: string) {
  const body = ` path=${path}\n`;
  let len = Buffer.byteLength(body) + 1;
  while (String(len).length + Buffer.byteLength(body) !== len) len = String(len).length + Buffer.byteLength(body);
  return Buffer.from(`${len}${body}`, "utf8");
}

/** Tous les fichiers d'un dossier, chemins relatifs avec « / ». Les liens et dossiers vides sont ignorés. */
export async function walk(dir: string, skip: (rel: string) => boolean = () => false, base = ""): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (skip(rel)) continue;
    if (e.isDirectory()) out.push(...(await walk(join(dir, e.name), skip, rel)));
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

async function* tarChunks(entries: TarEntry[]) {
  for (const { src, dest } of entries) {
    const st = await stat(src);
    const name = dest.replace(/\\/g, "/");
    if (Buffer.byteLength(name) > 100) {
      const pax = paxPath(name);
      yield header(`PaxHeader/${name.slice(-80)}`, pax.length, 0o644, st.mtimeMs, "x");
      yield pax;
      yield pad(pax.length);
    }
    yield header(name, st.size, st.mode & 0o111 ? 0o755 : 0o644, st.mtimeMs, "0");
    let n = 0;
    for await (const chunk of createReadStream(src)) { n += (chunk as Buffer).length; yield chunk as Buffer; }
    if (n !== st.size) throw new Error(`fichier modifié pendant l'archivage : ${name}`);
    yield pad(st.size);
  }
  yield Buffer.alloc(BLOCK * 2, 0); // fin d'archive
}

/** Flux .tar.gz pour une réponse HTTP. */
export function tarGz(entries: TarEntry[]) {
  return Readable.from(tarChunks(entries)).pipe(createGzip({ level: 6 }));
}
