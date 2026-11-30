/** Traduction arabe des motifs de stock par défaut (la valeur enregistrée reste en français). */
const AR: Record<string, string> = {
  Inventaire: "جرد", Casse: "كسر", Perte: "ضياع", "Usage interne": "استعمال داخلي",
  "Retour client": "إرجاع من زبون", "Retour fournisseur": "إرجاع إلى المورد", Don: "هبة / تبرع",
};
export const reasonLabel = (r: string, lang: string) => (lang === "ar" ? AR[r] ?? r : r);
