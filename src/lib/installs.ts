import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import mongoose from "mongoose";
import { connectDB } from "./db";
import type { TarEntry } from "./tarStream";
import { walk } from "./tarStream";

/**
 * Installation de la version hors ligne sur un PC, lancée depuis le site.
 * Données dans « _sync_installs » : le préfixe _sync exclut la collection de la synchronisation
 * (jamais copiée sur le PC, jamais effacée par lui sur Atlas).
 *
 * Un seul PC à la fois : l'agent rend Atlas identique au PC, deux PC s'effaceraient l'un l'autre.
 */
type Doc =
  | { _id: string; kind: "token"; createdBy: string; createdAt: Date; expiresAt: Date; usedAt?: Date | null }
  | { _id: "active"; kind: "active"; device: string; at: Date; by: string };

export const TOKEN_HOURS = 2;
/** Ce serveur est-il lui-même un PC installé (mode hors ligne) ? Il ne distribue alors rien. */
export const isLocalServer = () => process.env.SYNC_ENABLED === "1";

async function col() {
  await connectDB();
  return mongoose.connection.db!.collection<Doc>("_sync_installs");
}
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type ActiveInstall = { device: string; at: string; by: string } | null;
export async function activeInstall(): Promise<ActiveInstall> {
  if (isLocalServer()) return null;
  const d = await (await col()).findOne({ _id: "active" });
  return d && d.kind === "active" ? { device: d.device, at: d.at.toISOString(), by: d.by } : null;
}

export async function freeInstall() {
  await (await col()).deleteOne({ _id: "active" });
}

export async function createToken(by: string) {
  const token = randomBytes(24).toString("hex");
  const now = new Date();
  const c = await col();
  await c.deleteMany({ kind: "token", expiresAt: { $lt: now } });
  await c.insertOne({ _id: hash(token), kind: "token", createdBy: by, createdAt: now, expiresAt: new Date(now.getTime() + TOKEN_HOURS * 3600_000), usedAt: null });
  return token;
}

/** Jeton encore valable et pas encore utilisé. */
export async function tokenValid(token: string | null) {
  if (isLocalServer() || !token || !/^[a-f0-9]{48}$/.test(token)) return false;
  const d = await (await col()).findOne({ _id: hash(token), kind: "token" });
  return Boolean(d && d.kind === "token" && !d.usedAt && d.expiresAt > new Date());
}

/**
 * Dernière étape de l'installation : jeton consommé (une seule fois) et PC enregistré comme PC du magasin.
 * Refusé si un autre PC est déjà installé ; le même PC (réinstallation) est accepté.
 */
export async function consumeToken(token: string, device: string): Promise<"ok" | "invalid" | "other"> {
  if (!(await tokenValid(token))) return "invalid";
  const c = await col();
  const active = await c.findOne({ _id: "active" });
  if (active && active.kind === "active" && active.device !== device) return "other";
  const r = await c.updateOne({ _id: hash(token), kind: "token", usedAt: null }, { $set: { usedAt: new Date() } });
  if (!r.modifiedCount) return "invalid";
  const t = await c.findOne({ _id: hash(token) });
  await c.updateOne({ _id: "active" }, { $set: { kind: "active", device, at: new Date(), by: t?.kind === "token" ? t.createdBy : "" } }, { upsert: true });
  return "ok";
}

/**
 * Fichiers de l'application à copier sur le PC.
 * Serveur en ligne (image Docker) : le dossier standalone est le dossier courant.
 * Poste de développement : sortie de « next build » (.next/standalone) + fichiers statiques + scripts.
 */
export async function bundleEntries(): Promise<TarEntry[] | null> {
  const root = process.cwd();
  const skipTop = (rel: string) => /^(\.env|windows$|dist$|\.git$)/.test(rel);
  if (existsSync(join(root, "server.js"))) {
    return (await walk(root, skipTop)).map((rel) => ({ src: join(root, rel), dest: rel }));
  }
  const sa = join(root, ".next", "standalone");
  if (!existsSync(join(sa, "server.js"))) return null;
  const from = async (dir: string, prefix: string) => (await walk(dir)).map((rel) => ({ src: join(dir, rel), dest: `${prefix}${rel}` }));
  return [
    // public est repris plus bas depuis le projet (le standalone peut en contenir une copie)
    ...(await walk(sa, (rel) => skipTop(rel) || rel === "public")).map((rel) => ({ src: join(sa, rel), dest: rel })),
    ...(await from(join(root, ".next", "static"), ".next/static/")),
    ...(await from(join(root, "public"), "public/")),
    ...["tools/sync-agent.mjs", "windows/start-app.mjs", "windows/rs-init.mjs"].map((f) => ({ src: join(root, f), dest: f.split("/")[1] })),
  ];
}

/** Script d'installation (copié dans l'image Docker sous windows/install.ps1). */
export const installScriptPath = () => join(process.cwd(), "windows", "install.ps1");

/** .env du PC : base locale + Atlas (celle de ce serveur) pour la synchronisation. */
export function pcEnv() {
  const lines = [
    "MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0",
    `MONGODB_DB=${process.env.MONGODB_DB ?? "ibragest"}`,
    `SESSION_SECRET=${process.env.SESSION_SECRET ?? ""}`,
    `ATLAS_MONGODB_URI=${process.env.MONGODB_URI ?? ""}`,
    "SYNC_ENABLED=1",
    "PORT=3000",
    "HOSTNAME=127.0.0.1",
  ];
  if (process.env.ANTHROPIC_API_KEY) lines.push(`ANTHROPIC_API_KEY=${process.env.ANTHROPIC_API_KEY}`);
  return lines.join("\r\n") + "\r\n";
}
