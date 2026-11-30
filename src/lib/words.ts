// Montant en lettres (français), pour « Arrêtée la présente facture à la somme de … ».
const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const T = ["", "dix", "vingt", "trente", "quarante", "cinquante", "soixante"];

function below100(n: number): string {
  if (n <= 16) return U[n];
  if (n < 20) return `dix-${U[n - 10]}`;
  if (n < 70) {
    const t = Math.floor(n / 10), u = n % 10;
    return u === 0 ? T[t] : u === 1 ? `${T[t]} et un` : `${T[t]}-${U[u]}`;
  }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${below100(n - 60)}`;
  if (n === 80) return "quatre-vingts";
  return `quatre-vingt-${below100(n - 80)}`;
}

function below1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  const head = h === 0 ? "" : h === 1 ? "cent" : `${U[h]} cent${r === 0 ? "s" : ""}`;
  if (!r) return head;
  return head ? `${head} ${below100(r)}` : below100(r);
}

export function numberToFrench(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000), thousands = Math.floor((n % 1_000_000) / 1000), rest = n % 1000;
  if (millions) parts.push(`${millions === 1 ? "un" : below1000(millions)} million${millions > 1 ? "s" : ""}`);
  if (thousands) parts.push(thousands === 1 ? "mille" : `${below1000(thousands).replace(/cents$/, "cent")} mille`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

/** 125050 centimes -> « cent vingt-cinq dirhams et cinquante centimes » */
export function amountInWords(cents: number) {
  const dh = Math.floor(Math.abs(cents) / 100), c = Math.abs(cents) % 100;
  const main = `${numberToFrench(dh)} dirham${dh > 1 ? "s" : ""}`;
  return c ? `${main} et ${numberToFrench(c)} centime${c > 1 ? "s" : ""}` : main;
}
