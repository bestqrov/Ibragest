import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { AI, AI_IDS, hostOf, type AiId } from "./aiProviders";
import { connectDB } from "./db";
import { Secret } from "@/models/Secret";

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

/** Clés API de l'IA saisies dans Paramètres, une par service. Une seule est active : en activer une arrête les autres. */
export type AiCard = { id: AiId; saved: boolean; server: boolean; active: boolean; last4: string; status: string; at: string; model: string; baseUrl: string };
export type AiKeyInfo = { cards: AiCard[] };
export type AiConfig = { id: AiId; key: string; model: string; baseUrl: string };

const load = async () => {
  await connectDB();
  const docs = await Secret.find({ _id: { $in: [...AI_IDS] } }).lean();
  const dated = docs.filter((d) => d.activeAt).sort((a, b) => b.activeAt!.getTime() - a.activeAt!.getTime());
  const active = dated[0] ?? docs.find((d) => d.activeAt === undefined && d._id === "anthropic") ?? null;
  return { docs, active };
};
type Doc = Awaited<ReturnType<typeof load>>["docs"][number];
const toConfig = (d: Doc): AiConfig | null => {
  const key = open(d.enc), id = d._id as AiId;
  return key ? { id, key, model: d.model || AI[id].model, baseUrl: d.baseUrl ?? "" } : null;
};
/** Clé du serveur (ANTHROPIC_API_KEY) : utilisée quand aucune clé de l'application n'est active. */
const serverConfig = (): AiConfig | null => (process.env.ANTHROPIC_API_KEY ? { id: "anthropic", key: process.env.ANTHROPIC_API_KEY, model: AI.anthropic.model, baseUrl: "" } : null);

export async function activeAi(): Promise<AiConfig | null> {
  const { active } = await load();
  return (active && toConfig(active)) || serverConfig();
}
export async function savedAi(id: AiId): Promise<AiConfig | null> {
  const { docs } = await load(), d = docs.find((x) => x._id === id);
  return (d && toConfig(d)) || (id === "anthropic" ? serverConfig() : null);
}
/** Service actif, sans la clé (affichage). */
export async function activeAiPublic() {
  const c = await activeAi();
  return c && { id: c.id, name: AI[c.id].name || hostOf(c.baseUrl), model: c.model };
}
export async function aiKeyInfo(): Promise<AiKeyInfo> {
  const { docs, active } = await load();
  const on = (active && toConfig(active)?.id) || (serverConfig() ? "anthropic" : null);
  return {
    cards: AI_IDS.map((id) => {
      const d = docs.find((x) => x._id === id), c = d ? toConfig(d) : null;
      const base = { id, active: on === id, model: d?.model || AI[id].model, baseUrl: d?.baseUrl ?? "" };
      return d && c ? { ...base, saved: true, server: false, last4: d.last4, status: d.status, at: d.updatedAt.toISOString() }
        : { ...base, saved: false, server: id === "anthropic" && Boolean(serverConfig()), last4: "", status: "ok", at: "" };
    }),
  };
}
export async function saveAi(c: AiConfig, status: string) {
  await connectDB();
  // Une nouvelle clé est « arrêtée » tant qu'elle n'est pas activée ; une clé existante garde son état
  await Secret.updateOne({ _id: c.id }, { $set: { enc: seal(c.key), last4: c.key.slice(-4), status, model: c.model, baseUrl: c.baseUrl }, $setOnInsert: { activeAt: null } }, { upsert: true });
}
export async function setAiStatus(id: AiId, status: string) {
  await connectDB();
  await Secret.updateOne({ _id: id }, { $set: { status } });
}
/** Active ce service et arrête tous les autres. Pour la clé du serveur (rien d'enregistré), arrêter les autres suffit. */
export async function activateAi(id: AiId) {
  await connectDB();
  await Secret.updateOne({ _id: id }, { $set: { activeAt: new Date() } });
  await Secret.updateMany({ _id: { $in: AI_IDS.filter((x) => x !== id) } }, { $set: { activeAt: null } });
}
/** Supprime la clé ; aucune autre n'est activée à sa place. */
export async function deleteAi(id: AiId) {
  const { active } = await load();
  if (active?._id === id) await Secret.updateMany({ _id: { $in: [...AI_IDS] } }, { $set: { activeAt: null } });
  await Secret.deleteOne({ _id: id });
}
