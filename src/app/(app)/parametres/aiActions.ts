"use server";

import { requirePermission } from "@/lib/auth";
import { activateAi, aiKeyInfo, deleteAi, saveAi, savedAi, setAiStatus, type AiConfig, type AiKeyInfo } from "@/lib/aiKey";
import { AI, cleanBaseUrl, isAiId, isModel, type AiId } from "@/lib/aiProviders";
import { testAi, type AiError } from "@/lib/scanAi";

export type AiForm = { key: string; model: string; baseUrl: string };
export type AiKeyResult = {
  info: AiKeyInfo | null; error: AiError | "format" | "url" | "model" | "server" | null; detail: string;
  saved: boolean; activated: boolean;
};

/**
 * « Appliquer » : essaie la clé pour de vrai, l'enregistre puis l'active ; les autres services s'arrêtent.
 * Clé vide = clé déjà enregistrée. En cas d'échec, l'IA active avant reste active.
 */
export async function applyAiAction(id: AiId, form: AiForm): Promise<AiKeyResult> {
  await requirePermission("admin");
  const out = async (r: Partial<AiKeyResult>): Promise<AiKeyResult> => ({ info: await aiKeyInfo(), error: null, detail: "", saved: false, activated: false, ...r });
  try {
    if (!isAiId(id)) return await out({ error: "server" });
    const typed = String(form.key ?? "").trim(), old = await savedAi(id);
    const baseUrl = id === "custom" ? cleanBaseUrl(String(form.baseUrl ?? "")) : "";
    if (baseUrl === null) return await out({ error: "url" });
    const model = String(form.model ?? "").trim() || AI[id].model;
    if (!isModel(model)) return await out({ error: "model" });
    if (typed && !AI[id].key.test(typed)) return await out({ error: "format" });
    // Une clé enregistrée n'est jamais envoyée à une autre adresse que la sienne
    const key = typed || (old && old.baseUrl === baseUrl ? old.key : "");
    if (!key) return await out({ error: "noKey" });
    const before = await aiKeyInfo(), card = before.cards.find((c) => c.id === id)!;
    const next: AiConfig = { id, key, model, baseUrl }, isNew = Boolean(typed) || model !== old?.model;
    const r = await testAi(next);
    if (r) {
      // Clé reconnue mais sans crédit : gardée, sauf si elle remplacerait une clé qui marche
      const known = r.error === "credit" || r.error === "limit";
      const keep = Boolean(typed) && known && !(card.saved && card.status === "ok");
      if (keep) {
        await saveAi(next, r.error);
        const running = before.cards.some((c) => c.active && (c.id !== id || c.server));
        if (!running) await activateAi(id);
        return await out({ error: r.error, detail: r.detail, saved: true, activated: !running });
      }
      if (!isNew && card.saved && r.error !== "busy" && r.error !== "network") await setAiStatus(id, r.error);
      return await out({ error: r.error, detail: r.detail });
    }
    // Clé du serveur sans changement : rien à enregistrer
    if (typed || card.saved || model !== AI[id].model) await saveAi(next, "ok");
    await activateAi(id);
    return await out({ saved: true, activated: true });
  } catch (e) {
    console.error("aiKey", e instanceof Error ? e.message : e);
    return { info: null, error: "server", detail: "", saved: false, activated: false };
  }
}
/** Essaie la clé enregistrée sans rien activer. */
export async function testAiAction(id: AiId): Promise<AiKeyResult> {
  await requirePermission("admin");
  try {
    const c = isAiId(id) ? await savedAi(id) : null;
    const r = c ? await testAi(c) : { error: "noKey" as const, detail: "" };
    if (c && r?.error !== "busy" && r?.error !== "network") await setAiStatus(id, r?.error ?? "ok");
    return { info: await aiKeyInfo(), error: r?.error ?? null, detail: r?.detail ?? "", saved: false, activated: false };
  } catch (e) {
    console.error("aiKey", e instanceof Error ? e.message : e);
    return { info: null, error: "server", detail: "", saved: false, activated: false };
  }
}
export async function deleteAiAction(id: AiId): Promise<AiKeyInfo | null> {
  await requirePermission("admin");
  if (!isAiId(id)) return null;
  try { await deleteAi(id); return await aiKeyInfo(); } catch (e) { console.error("aiKey", e instanceof Error ? e.message : e); return null; }
}
