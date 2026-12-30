/** Services d'IA possibles pour lire les documents. Fichier partagé navigateur / serveur : aucune clé ici. */
export const AI_IDS = ["anthropic", "openai", "gemini", "openrouter", "custom"] as const;
export type AiId = (typeof AI_IDS)[number];
export const isAiId = (v: unknown): v is AiId => AI_IDS.includes(v as AiId);

export const AI: Record<AiId, { name: string; model: string; keyPh: string; keyUrl: string; key: RegExp }> = {
  anthropic: { name: "Claude (Anthropic)", model: "claude-opus-5-5", keyPh: "sk-ant-…", keyUrl: "https://platform.claude.com/settings/keys", key: /^sk-ant-[\w-]{20,300}$/ },
  openai: { name: "OpenAI (ChatGPT)", model: "gpt-6.2-sol", keyPh: "sk-…", keyUrl: "https://platform.openai.com/api-keys", key: /^sk-(?!ant-|or-)[\w-]{20,300}$/ },
  gemini: { name: "Google Gemini", model: "gemini-3.8-flash", keyPh: "AIza… / AQ.…", keyUrl: "https://aistudio.google.com/api-keys", key: /^(?!sk-)[\w.-]{20,300}$/ },
  openrouter: { name: "OpenRouter", model: "google/gemma-4-31b-it:free", keyPh: "sk-or-v1-…", keyUrl: "https://openrouter.ai/settings/keys", key: /^sk-or-[\w-]{20,300}$/ },
  custom: { name: "", model: "", keyPh: "", keyUrl: "", key: /^[\x21-\x7e]{8,300}$/ },
};
export const OPENROUTER_URL = "https://openrouter.ai/api/v1";
/** Modèles gratuits d'OpenRouter : nom terminé par « :free », ou choix automatique « openrouter/free ». */
const isFree = (id: AiId, model: string) => id === "openrouter" && /(:free|^openrouter\/free)$/.test(model);
/** Modèles gratuits d'OpenRouter qui lisent les images (vérifiés le 26/12/2026). Les autres modèles gratuits ne lisent que du texte ou du son. */
export const OPENROUTER_FREE: [string, string][] = [
  ["google/gemma-4-31b-it:free", "Gemma 4 31B"], ["google/gemma-4-26b-a4b-it:free", "Gemma 4 26B"], ["nvidia/nemotron-3.5-super-vl:free", "Nemotron 3.5 VL"],
  ["particle-ai/particle-1:free", "Particle 1"], ["openrouter/free", "Auto"],
];
export const isModel = (m: string) => /^[\w.:/@~-]{1,100}$/.test(m);

/** Adresse de base d'un service compatible OpenAI (https obligatoire), sans « / » final ; null si invalide. */
export function cleanBaseUrl(v: string): string | null {
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) return null;
    const h = u.hostname.toLowerCase();
    if (!h.includes(".") || h.startsWith("[") || /^[\d.]+$/.test(h) || /\.(local|localhost|internal|lan|home)$/.test(h)) return null;
    return `${u.origin}${u.pathname}`.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
  } catch { return null; }
}
export const hostOf = (url: string) => { try { return new URL(url).hostname; } catch { return ""; } };

// Tarif public par million de jetons (USD, entrée / sortie) et cours approximatif du dollar. Modèle absent = prix inconnu.
const USD: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "gpt-6.3-astra": [8, 40], "gpt-6.2-sol": [2, 10], "gpt-6.1-terra": [1, 5], "gpt-6-luna": [0.1, 0.5],
  "gemini-3.8-flash": [1.5, 7.5],
};
const DH_PER_USD = 10;
/** Coût en centimes de DH ; 0 = modèle gratuit ; null si le tarif du modèle n'est pas connu. */
export function aiCost(id: AiId, model: string, tokensIn: number, tokensOut: number): number | null {
  if (isFree(id, model)) return 0;
  const p = id === "custom" || id === "openrouter" ? undefined : USD[model];
  return p ? Math.max(1, Math.round(((tokensIn * p[0] + tokensOut * p[1]) / 1_000_000) * DH_PER_USD * 100)) : null;
}
/** Estimation par page (environ 6 000 jetons lus, 4 000 écrits), arrondie à 10 centimes. */
export const aiPerPage = (id: AiId, model: string) => { const c = aiCost(id, model, 6000, 4000); return !c ? c : Math.max(10, Math.round(c / 10) * 10); };
