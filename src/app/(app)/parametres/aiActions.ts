"use server";

import { requirePermission } from "@/lib/auth";
import { aiKeyInfo, deleteAiKey, getAiKey, saveAiKey, setAiKeyStatus, type AiKeyInfo } from "@/lib/aiKey";
import { testAiKey, type AiError } from "@/lib/scanAi";

export type AiKeyResult = { info: AiKeyInfo | null; error: AiError | "format" | "server" | null; saved: boolean; detail: string };

/** key = nouvelle clé à essayer puis enregistrer ; null = essayer la clé déjà enregistrée. */
export async function testAiKeyAction(key: string | null): Promise<AiKeyResult> {
  await requirePermission("admin");
  try {
    const typed = key === null ? null : String(key).trim();
    if (typed !== null && !/^sk-ant-[\w-]{20,300}$/.test(typed)) return { info: await aiKeyInfo(), error: "format", saved: false, detail: "" };
    const k = typed ?? await getAiKey();
    if (!k) return { info: await aiKeyInfo(), error: "noKey", saved: false, detail: "" };
    const r = await testAiKey(k);
    // Clé reconnue (même sans crédit) : on la garde. Refusée ou non vérifiée : l'ancienne reste en place.
    const known = !r || r.error === "credit" || r.error === "limit";
    if (typed !== null && known) await saveAiKey(typed, r?.error ?? "ok");
    else if (typed === null && (known || r?.error === "auth" || r?.error === "denied")) await setAiKeyStatus(r?.error ?? "ok");
    return { info: await aiKeyInfo(), error: r?.error ?? null, saved: typed !== null && known, detail: r?.detail ?? "" };
  } catch (e) {
    console.error("aiKey", e instanceof Error ? e.message : e);
    return { info: null, error: "server", saved: false, detail: "" };
  }
}
export async function deleteAiKeyAction(): Promise<AiKeyInfo | null> {
  await requirePermission("admin");
  try { await deleteAiKey(); return await aiKeyInfo(); } catch (e) { console.error("aiKey", e instanceof Error ? e.message : e); return null; }
}
