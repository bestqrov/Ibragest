/** Commande fournisseur envoyée par WhatsApp : numéro au format international et texte du message. */

/** Premier numéro utilisable (mobile de préférence) → « 2126… ». Les numéros locaux (0…) sont marocains. "" si aucun. */
export function whatsappNumber(phone: string): string {
  const nums = phone.split(/[;/,|]|\s-\s/).map((x) => {
    const s = x.replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
    if (s.startsWith("+")) return s.slice(1).replace(/^2120/, "212");
    if (s.startsWith("00")) return s.slice(2).replace(/^2120/, "212");
    if (/^0[5-8]\d{8}$/.test(s)) return `212${s.slice(1)}`;
    return /^212\d{9}$/.test(s) ? s : "";
  }).filter((s) => /^\d{9,15}$/.test(s));
  return nums.find((s) => /^212[67]/.test(s)) ?? nums[0] ?? "";
}

/** Au-delà, WhatsApp peut refuser le lien : les lignes en trop sont annoncées dans le message (le PDF les contient toutes). */
const MAX_ENCODED = 6000;

export function orderMessage(o: {
  company: string; number: string; date: string; note: string; total: string;
  items: { name: string; quantity: number; price: string }[];
}, withPrices: boolean): { text: string; omitted: number } {
  const lines = o.items.map((i, k) => `${k + 1}. ${i.name} : ${String(i.quantity).replace(".", ",")}${withPrices ? ` × ${i.price}` : ""}`);
  const build = (n: number) => [
    `Bonjour, voici notre commande ${o.number} du ${o.date}${o.company ? ` (${o.company})` : ""} :`, "",
    ...lines.slice(0, n), ...(n < lines.length ? [`… et ${lines.length - n} autre(s) article(s), voir le bon de commande.`] : []),
    ...(withPrices ? ["", `Total : ${o.total}`] : []), ...(o.note ? ["", `Remarque : ${o.note}`] : []), "", "Merci de confirmer la disponibilité.",
  ].join("\n");
  let n = lines.length;
  while (n > 0 && encodeURIComponent(build(n)).length > MAX_ENCODED) n--;
  return { text: build(n), omitted: lines.length - n };
}
