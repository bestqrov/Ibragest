import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import mongoose from "mongoose";
import { connectDB } from "./db";
import { getSettings } from "./settings";

/** Sauvegardes de la base (« sauv du AAAA_MM_JJ ») : JSON étendu compressé, stocké dans GridFS « backups ». */
const BUCKET = "backups";
const KEEP_AUTO = 14;
/** Photos des factures scannées : trop lourdes pour les sauvegardes quotidiennes, une récupération n'y touche pas. */
const SCAN_IMAGES = "scan_images";
const { GridFSBucket, ObjectId } = mongoose.mongo;
const { EJSON } = mongoose.mongo.BSON;

export type BackupRow = { id: string; name: string; date: string; size: number; auto: boolean; by: string; counts: Record<string, number> };

async function bucket() {
  await connectDB();
  return new GridFSBucket(mongoose.connection.db!, { bucketName: BUCKET });
}

async function dataCollections() {
  const cols = await mongoose.connection.db!.listCollections({}, { nameOnly: true }).toArray();
  return cols.map((c) => c.name).filter((n) => !n.startsWith(`${BUCKET}.`) && !n.startsWith("system.") && !n.startsWith("_sync") && n !== SCAN_IMAGES && n !== "app_secrets").sort();
}

const stamp = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}_${p(d.getMonth() + 1)}_${p(d.getDate())} ${p(d.getHours())}h${p(d.getMinutes())}`;
};

export async function createBackup(by: string, auto = false, note = ""): Promise<BackupRow> {
  const b = await bucket();
  const db = mongoose.connection.db!;
  const data: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const name of await dataCollections()) {
    data[name] = await db.collection(name).find().toArray();
    counts[name] = data[name].length;
  }
  const buf = gzipSync(Buffer.from(EJSON.stringify({ version: 1, createdAt: new Date(), collections: data }, { relaxed: false })));
  const now = new Date();
  const name = `sauv du ${stamp(now)}${note ? ` (${note})` : ""}`;
  const id = new ObjectId();
  await new Promise<void>((res, rej) => {
    const up = b.openUploadStreamWithId(id, `${name}.json.gz`, { metadata: { auto, by, counts } });
    up.on("finish", () => res()).on("error", rej);
    up.end(buf);
  });
  if (auto) {
    const old = await b.find({ "metadata.auto": true }).sort({ uploadDate: -1 }).skip(KEEP_AUTO).toArray();
    for (const f of old) await b.delete(f._id);
  }
  return { id: String(id), name, date: now.toISOString(), size: buf.length, auto, by, counts };
}

export async function listBackups(): Promise<BackupRow[]> {
  const b = await bucket();
  return (await b.find().sort({ uploadDate: -1 }).limit(200).toArray()).map((f) => ({
    id: String(f._id), name: f.filename.replace(/\.json\.gz$/, ""), date: f.uploadDate.toISOString(), size: f.length,
    auto: Boolean(f.metadata?.auto), by: String(f.metadata?.by ?? ""), counts: (f.metadata?.counts ?? {}) as Record<string, number>,
  }));
}

export async function readBackupFile(id: string): Promise<{ name: string; data: Buffer } | null> {
  if (!ObjectId.isValid(id)) return null;
  const b = await bucket();
  const f = (await b.find({ _id: new ObjectId(id) }).toArray())[0];
  if (!f) return null;
  const chunks: Buffer[] = [];
  for await (const c of b.openDownloadStream(f._id)) chunks.push(c as Buffer);
  return { name: f.filename, data: Buffer.concat(chunks) };
}

export async function deleteBackup(id: string) {
  if (!ObjectId.isValid(id)) return false;
  const b = await bucket();
  try { await b.delete(new ObjectId(id)); return true; } catch { return false; }
}

/** Récupérer : sauvegarde de sécurité d'abord, puis chaque collection est remplacée par son contenu sauvegardé. */
export async function restoreBackup(id: string, by: string): Promise<{ ok: true; safety: string } | { error: "notFound" | "invalid" }> {
  const file = await readBackupFile(id);
  if (!file) return { error: "notFound" };
  let parsed: { version?: number; collections?: Record<string, Record<string, unknown>[]> };
  try { parsed = EJSON.parse(gunzipSync(file.data).toString("utf8"), { relaxed: false }) as typeof parsed; } catch { return { error: "invalid" }; }
  if (parsed.version !== 1 || !parsed.collections) return { error: "invalid" };
  const safety = await createBackup(by, false, "avant récupération");
  const db = mongoose.connection.db!;
  const keep = new Set(Object.keys(parsed.collections));
  for (const name of await dataCollections()) if (!keep.has(name)) await db.collection(name).deleteMany({});
  for (const [name, docs] of Object.entries(parsed.collections)) {
    if (name.startsWith(`${BUCKET}.`) || name.startsWith("system.") || name.startsWith("_sync")) continue;
    const col = db.collection(name);
    await col.deleteMany({});
    for (let i = 0; i < docs.length; i += 1000) await col.insertMany(docs.slice(i, i + 1000), { ordered: false });
  }
  return { ok: true, safety: safety.name };
}

let lastCheck = 0;
/** Sauvegarde automatique : une par jour au plus, déclenchée par l'activité dans l'application. */
export async function autoBackupIfDue() {
  if (Date.now() - lastCheck < 60 * 60 * 1000) return;
  lastCheck = Date.now();
  try {
    if (!(await getSettings()).autoBackup) return;
    const b = await bucket();
    const last = (await b.find({ "metadata.auto": true }).sort({ uploadDate: -1 }).limit(1).toArray())[0];
    if (last && Date.now() - last.uploadDate.getTime() < 24 * 60 * 60 * 1000) return;
    await createBackup("auto", true);
  } catch (e) {
    console.error("autoBackup", e instanceof Error ? e.message : e);
  }
}
