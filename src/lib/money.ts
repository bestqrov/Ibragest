/** "12,50" | "12.5" -> 1250 (centimes). Retourne null si invalide. */
export function parseMoney(v: string): number | null {
  const s = v.trim().replace(/\s/g, "").replace(",", ".");
  if (s === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [i, d = ""] = s.split(".");
  return Number(i) * 100 + Number(d.padEnd(2, "0"));
}

export function centsToInput(c: number) {
  return (c / 100).toFixed(2).replace(".", ",");
}

export function formatMoney(c: number, lang: "fr" | "ar") {
  const n = new Intl.NumberFormat(lang === "ar" ? "ar-MA" : "fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(c / 100);
  return lang === "ar" ? `${n} د.م` : `${n} DH`;
}
