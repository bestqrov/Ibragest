import { isValidQty } from "./saleCalc";

/** Calculs d'une ligne scannée, partagés client/serveur. */
export type ScanLineState = "ok" | "check" | "new";
export type ScanLineInput = { ref: string; text: string; qty: string; price: string; pack: string; sell: string; ok: boolean; productId: string | null; state: ScanLineState };

export const MAX_PAGES = 5;
/** Estimation affichée avant une lecture par l'IA (centimes de DH par page). Le coût réel est calculé après. */
export const AI_CENTS_PER_PAGE = 100;

const dec = (s: string) => { const v = s.trim().replace(/\s/g, "").replace(",", "."); return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null; };
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Quantité en unités et prix d'achat unitaire HT en centimes ; null si la ligne est invalide. */
export function scanLine(l: Pick<ScanLineInput, "qty" | "price" | "pack">, priceMode: "ht" | "ttc", vatRate: number): { quantity: number; unitCost: number } | null {
  const q = dec(l.qty), p = dec(l.price), k = dec(l.pack || "1");
  if (q === null || p === null || !k) return null;
  const quantity = round3(q * k);
  if (!isValidQty(quantity)) return null;
  return { quantity, unitCost: Math.round((p * 100) / k / (priceMode === "ttc" ? 1 + vatRate / 100 : 1)) };
}
