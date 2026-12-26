// Calculs partagés : le client les utilise pour l'aperçu, le serveur pour la valeur finale.
// discount = remise en centimes sur la ligne (toujours positive, appliquée dans le sens de la quantité).
export type CalcLine = { quantity: number; unitPrice: number; discount?: number };

export const MAX_QTY = 100000;

export function isValidQty(q: number) {
  return Number.isFinite(q) && q > 0 && q <= MAX_QTY && Math.round(q * 1000) === q * 1000;
}

export function grossTotal(l: CalcLine) {
  return Math.round(l.quantity * l.unitPrice);
}

/** Remise en % d'une ligne → montant en centimes, le seul enregistré. */
export function pctDiscount(l: CalcLine, pct: number) {
  return Math.round((grossTotal(l) * pct) / 100);
}

export function lineTotal(l: CalcLine) {
  const d = l.discount ?? 0;
  return grossTotal(l) - (l.quantity < 0 ? -d : d);
}

export function saleTotal(lines: CalcLine[]) {
  return lines.reduce((s, l) => s + lineTotal(l), 0);
}

export function paymentOf(total: number, versement: number) {
  return { rendu: Math.max(0, versement - total), reste: Math.max(0, total - versement) };
}
