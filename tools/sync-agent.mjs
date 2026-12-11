// IbraGest — agent de synchronisation local → MongoDB Atlas.
//
// L'application écrit uniquement dans la base LOCALE (fonctionne sans internet).
// Cet agent :
//   1. écoute les changements de la base locale (change stream) et les note dans
//      la collection durable « _sync_outbox » (une entrée par document modifié) ;
//   2. dès qu'internet est disponible, recopie chaque document modifié vers Atlas
//      (remplacement complet, ou suppression) puis retire l'entrée de l'outbox ;
//   3. publie son état dans « _sync_state » (affiché dans la barre de l'application).
//
// Un seul PC écrit : la base locale fait foi, Atlas en est la copie.
//
// Usage :
//   node sync-agent.mjs                 → fonctionnement normal (boucle infinie)
//   node sync-agent.mjs --init-from-atlas → première installation : copie Atlas → local
//
// Variables (.env à côté du script ou environnement) :
//   LOCAL_MONGODB_URI  (défaut mongodb://127.0.0.1:27017/?replicaSet=rs0)
//   ATLAS_MONGODB_URI  (obligatoire)
//   MONGODB_DB         (défaut ibragest)

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";

const here = dirname(fileURLToPath(import.meta.url));
for (const f of [".env", ".env.local"]) {
  const p = join(here, f);
  if (!existsSync(p)) continue;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const LOCAL_URI = process.env.LOCAL_MONGODB_URI || "mongodb://127.0.0.1:27017/?replicaSet=rs0";
const ATLAS_URI = process.env.ATLAS_MONGODB_URI;
const DB = process.env.MONGODB_DB || "ibragest";
const PUSH_EVERY_MS = Number(process.env.SYNC_INTERVAL_MS || 15000);
const BATCH = 200;

const OUTBOX = "_sync_outbox";
const STATE = "_sync_state";
const isInternal = (name) => name.startsWith("_sync") || name.startsWith("system.");

if (!ATLAS_URI) {
  console.error("ATLAS_MONGODB_URI manquant");
  process.exit(1);
}

const log = (...a) => console.log(new Date().toISOString(), ...a);

const local = new MongoClient(LOCAL_URI);
await local.connect();
const ldb = local.db(DB);
const outbox = ldb.collection(OUTBOX);
const state = ldb.collection(STATE);

let atlas = null;
async function atlasDb() {
  if (!atlas) {
    const c = new MongoClient(ATLAS_URI, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 });
    try {
      await c.connect();
      await c.db(DB).command({ ping: 1 });
      atlas = c;
    } catch (e) {
      await c.close().catch(() => {});
      throw e;
    }
  }
  return atlas.db(DB);
}
async function dropAtlas() {
  const c = atlas;
  atlas = null;
  await c?.close().catch(() => {});
}

async function setState(patch) {
  await state.updateOne({ _id: "agent" }, { $set: { ...patch, heartbeat: new Date() } }, { upsert: true });
}
const keyOf = (coll, id) => `${coll}|${JSON.stringify(id)}`;

async function localCollections() {
  return (await ldb.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !isInternal(n));
}

// ---------- 0. Première installation : Atlas → local ----------
if (process.argv.includes("--init-from-atlas")) {
  const adb = await atlasDb();
  const cols = (await adb.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !isInternal(n));
  for (const name of cols) {
    const docs = await adb.collection(name).find().toArray();
    await ldb.collection(name).deleteMany({});
    for (let i = 0; i < docs.length; i += 1000) await ldb.collection(name).insertMany(docs.slice(i, i + 1000), { ordered: false });
    // index (unicité des codes, etc.)
    for (const ix of await adb.collection(name).indexes()) {
      if (ix.name === "_id_") continue;
      const { key, name: ixName, v, ns, ...opts } = ix;
      await ldb.collection(name).createIndex(key, { name: ixName, ...opts }).catch((e) => log("index", name, ixName, e.message));
    }
    log(`init: ${name} ← ${docs.length} documents`);
  }
  // ce qui vient d'être copié est déjà sur Atlas : on vide l'outbox et repart d'ici
  await outbox.deleteMany({});
  await state.deleteOne({ _id: "resume" });
  await setState({ initAt: new Date() });
  log("init terminé");
  await local.close();
  await dropAtlas();
  process.exit(0);
}

// ---------- 1. Capture des changements locaux ----------
let fullResyncRequested = false;

async function capture() {
  const resume = await state.findOne({ _id: "resume" });
  const opts = resume?.token ? { resumeAfter: resume.token } : {};
  let stream;
  try {
    stream = ldb.watch([], opts);
  } catch (e) {
    log("watch:", e.message);
    setTimeout(capture, 5000);
    return;
  }
  if (!resume?.token) {
    // jamais capturé (ou jeton perdu) : on ne sait pas ce qui a changé → tout renvoyer une fois
    fullResyncRequested = true;
  }
  stream.on("change", async (ev) => {
    try {
      const coll = ev.ns?.coll;
      if (coll && isInternal(coll)) {
        await state.updateOne({ _id: "resume" }, { $set: { token: ev._id } }, { upsert: true });
        return;
      }
      if (["insert", "update", "replace", "delete"].includes(ev.operationType)) {
        const id = ev.documentKey._id;
        await outbox.updateOne(
          { _id: keyOf(coll, id) },
          { $set: { coll, docId: id, at: new Date() }, $inc: { v: 1 } },
          { upsert: true },
        );
      } else if (["drop", "rename", "dropDatabase", "invalidate"].includes(ev.operationType)) {
        fullResyncRequested = true;
      }
      await state.updateOne({ _id: "resume" }, { $set: { token: ev._id } }, { upsert: true });
    } catch (e) {
      log("capture:", e.message);
    }
  });
  stream.on("error", async (e) => {
    log("change stream erreur:", e.message);
    // jeton trop ancien (oplog dépassé) : repartir de zéro + resynchronisation complète
    await state.deleteOne({ _id: "resume" }).catch(() => {});
    fullResyncRequested = true;
    setTimeout(capture, 3000);
  });
}

// ---------- 2. Envoi vers Atlas ----------
async function pushOutbox(adb) {
  let sent = 0;
  for (;;) {
    const items = await outbox.find().sort({ at: 1 }).limit(BATCH).toArray();
    if (!items.length) break;
    for (const it of items) {
      const doc = await ldb.collection(it.coll).findOne({ _id: it.docId });
      if (doc) await adb.collection(it.coll).replaceOne({ _id: it.docId }, doc, { upsert: true });
      else await adb.collection(it.coll).deleteOne({ _id: it.docId });
      // retirer seulement si le document n'a pas rechangé entre-temps
      await outbox.deleteOne({ _id: it._id, v: it.v });
      sent++;
    }
  }
  return sent;
}

async function fullResync(adb) {
  log("resynchronisation complète…");
  const names = await localCollections();
  for (const name of names) {
    const lc = ldb.collection(name), ac = adb.collection(name);
    const ids = new Set();
    for await (const doc of lc.find()) {
      ids.add(JSON.stringify(doc._id));
      await ac.replaceOne({ _id: doc._id }, doc, { upsert: true });
    }
    const extra = [];
    for await (const d of ac.find({}, { projection: { _id: 1 } })) if (!ids.has(JSON.stringify(d._id))) extra.push(d._id);
    if (extra.length) await ac.deleteMany({ _id: { $in: extra } });
  }
  // collections supprimées localement
  const aNames = (await adb.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !isInternal(n));
  for (const n of aNames) if (!names.includes(n)) await adb.collection(n).deleteMany({});
  log("resynchronisation complète terminée");
}

let busy = false;
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const req = await state.findOne({ _id: "request" });
    if (req) await state.deleteOne({ _id: "request" });
    let adb;
    try {
      adb = await atlasDb();
    } catch (e) {
      await setState({ online: false, pending: await outbox.countDocuments(), lastError: "hors ligne" });
      return;
    }
    if (fullResyncRequested) {
      fullResyncRequested = false;
      // les entrées en attente seront de toute façon couvertes
      const before = new Date();
      await fullResync(adb);
      await outbox.deleteMany({ at: { $lt: before } });
    }
    const sent = await pushOutbox(adb);
    if (sent) log(`${sent} document(s) envoyé(s) vers Atlas`);
    await setState({ online: true, pending: await outbox.countDocuments(), lastSyncAt: new Date(), lastError: null });
  } catch (e) {
    log("sync:", e.message);
    await dropAtlas();
    await setState({ online: false, pending: await outbox.countDocuments().catch(() => -1), lastError: String(e.message).slice(0, 200) }).catch(() => {});
  } finally {
    busy = false;
  }
}

await outbox.createIndex({ at: 1 });
await capture();
await tick();
setInterval(tick, PUSH_EVERY_MS);
// « Synchroniser maintenant » depuis l'application : vérifié chaque seconde
setInterval(async () => {
  if (!busy && (await state.countDocuments({ _id: "request" }).catch(() => 0))) tick();
}, 1000);
log(`agent démarré — local=${DB}, envoi toutes les ${PUSH_EVERY_MS / 1000}s`);
