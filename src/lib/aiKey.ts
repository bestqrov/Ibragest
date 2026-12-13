import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { connectDB } from "./db";
import { Secret } from "@/models/Secret";

/** Clé API de l'IA saisie dans Paramètres ; à défaut, celle du serveur (ANTHROPIC_API_KEY). */
const ID = "anthropic";
const cryptKey = () => {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET manquant");
  return createHash("sha256").update(`ibragest-secret:${s}`).digest();
};
function seal(text: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cryptKey(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
function open(enc: string): string | null {
  try {
    const b = Buffer.from(enc, "base64"), d = createDecipheriv("aes-256-gcm", cryptKey(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch { return null; } // secret du serveur changé : la clé est à ressaisir
}

export type AiKeyInfo = { source: "app" | "server" | "none"; last4: string; status: string; at: string };

export async function getAiKey(): Promise<string | null> {
  await connectDB();
  const d = await Secret.findById(ID).lean();
  return (d && open(d.enc)) || process.env.ANTHROPIC_API_KEY || null;
}
export async function aiKeyInfo(): Promise<AiKeyInfo> {
  await connectDB();
  const d = await Secret.findById(ID).lean();
  if (d && open(d.enc)) return { source: "app", last4: d.last4, status: d.status, at: d.updatedAt.toISOString() };
  return { source: process.env.ANTHROPIC_API_KEY ? "server" : "none", last4: "", status: "ok", at: "" };
}
export async function saveAiKey(key: string, status: string) {
  await connectDB();
  await Secret.updateOne({ _id: ID }, { $set: { enc: seal(key), last4: key.slice(-4), status } }, { upsert: true });
}
export async function setAiKeyStatus(status: string) {
  await connectDB();
  await Secret.updateOne({ _id: ID }, { $set: { status } });
}
export async function deleteAiKey() {
  await connectDB();
  await Secret.deleteOne({ _id: ID });
}
