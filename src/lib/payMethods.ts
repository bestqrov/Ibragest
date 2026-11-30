export const PAY_METHODS = ["cash", "card", "check", "transfer", "other"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const asMethod = (v: unknown): PayMethod => (PAY_METHODS.includes(v as PayMethod) ? (v as PayMethod) : "cash");

/** Banques au Maroc (proposées dans les champs « Banque »). */
export const BANKS_MA = [
  "Attijariwafa bank", "Banque Populaire", "Bank of Africa (BMCE)", "CIH Bank", "Saham Bank (Société Générale)", "BMCI",
  "Crédit Agricole du Maroc", "Crédit du Maroc", "Al Barid Bank", "CFG Bank", "Arab Bank", "Citibank Maghreb",
  "Umnia Bank", "Bank Assafa", "Al Akhdar Bank", "Bank Al Yousr", "Dar Al Amane",
];
