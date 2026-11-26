// Calculs partagés : le client les utilise pour l'aperçu, le serveur pour la valeur finale.
export type CalcLine = { quantity: number; unitPrice: number };

export const MAX_QTY = 100000;

export function isValidQty(q: number) {
  return Number.isFinite(q) && q > 0 && q <= MAX_QTY && Math.round(q * 1000) === q * 1000;
}

export function lineTotal(l: CalcLine) {
  return Math.round(l.quantity * l.unitPrice);
}

export function saleTotal(lines: CalcLine[]) {
  return lines.reduce((s, l) => s + lineTotal(l), 0);
}

export function paymentOf(total: number, versement: number) {
  return { rendu: Math.max(0, versement - total), reste: Math.max(0, total - versement) };
}
