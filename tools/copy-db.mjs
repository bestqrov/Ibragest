// IbraGest — copie une base Atlas vers une autre base du même cluster (ex. pour un essai d'installation).
//
//   node tools/copy-db.mjs ibragest ibragest_test          → refuse si la base cible n'est pas vide
//   node tools/copy-db.mjs ibragest ibragest_test --force  → vide la base cible avant la copie
//
// Lit MONGODB_URI dans .env.local. La base source n'est jamais modifiée.
import { readFileSync, existsSync } from "node:fs";
import { MongoClient } from "mongodb";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const [from, to] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const force = process.argv.includes("--force");
if (!from || !to) { console.error("Usage : node tools/copy-db.mjs <source> <cible> [--force]"); process.exit(1); }
if (from === to) { console.error("La source et la cible doivent être différentes."); process.exit(1); }
if (!process.env.MONGODB_URI) { console.error("MONGODB_URI manquant (.env.local)."); process.exit(1); }

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
try {
  const src = client.db(from), dst = client.db(to);
  const names = (await src.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith("system."));
  if (!names.length) throw new Error(`La base « ${from} » est vide ou introuvable.`);
  const existing = (await dst.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
  if (existing.length && !force) throw new Error(`La base « ${to} » n'est pas vide (${existing.length} collections). Relancez avec --force pour la remplacer.`);
  for (const n of existing) await dst.collection(n).drop().catch(() => {});
  for (const name of names) {
    let count = 0, batch = [];
    for await (const doc of src.collection(name).find()) {
      batch.push(doc);
      if (batch.length === 1000) { await dst.collection(name).insertMany(batch, { ordered: false }); count += batch.length; batch = []; }
    }
    if (batch.length) { await dst.collection(name).insertMany(batch, { ordered: false }); count += batch.length; }
    for (const ix of await src.collection(name).indexes()) {
      if (ix.name === "_id_") continue;
      const { key, name: ixName, v, ns, ...opts } = ix;
      await dst.collection(name).createIndex(key, { name: ixName, ...opts }).catch((e) => console.warn("index", name, ixName, e.message));
    }
    console.log(`${name} : ${count} documents`);
  }
  console.log(`Copie terminée : ${from} → ${to}`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await client.close();
}
