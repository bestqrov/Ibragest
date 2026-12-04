/** Totaux d'un bon de réception : lignes en HT, TVA du document, droit de timbre. Partagé client/serveur. */
export const VAT_RATES = [0, 7, 10, 14, 20] as const;
export const isVatRate = (v: unknown): v is number => VAT_RATES.includes(v as (typeof VAT_RATES)[number]);
/** Droit de timbre marocain : 0,25 % du TTC sur les règlements en espèces. */
export const suggestedStamp = (ttc: number, method: string) => (method === "cash" ? Math.round(ttc * 0.0025) : 0);
export function purchaseTotals(ht: number, vatRate: number, stamp: number) {
  const vat = Math.round((ht * vatRate) / 100);
  const ttc = ht + vat;
  return { ht, vat, ttc, stamp, total: ttc + stamp };
}
