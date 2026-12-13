/**
 * Lecture d'une facture / d'un bon de livraison : transforme les textes positionnés (OCR ou PDF) en tableau.
 * Module pur, utilisé dans le navigateur ; rien n'est inventé : une ligne dont le calcul ne tombe pas juste est signalée.
 */
export type Box = { x: number; y: number; w: number; h: number; t: string };
export type ParsedLine = { ref: string; name: string; qty: number | null; price: number | null; discount: number; total: number | null; ok: boolean };
export type ParsedScan = {
  invoice: string; date: string; vatRate: number | null; priceMode: "ht" | "ttc";
  totalHT: number | null; totalTTC: number | null; headText: string; lines: ParsedLine[];
};

export const normText = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** « 2 463,90 », « 2.463,90 », « 10.00 DH » → nombre ; null si ce n'est pas un nombre seul. */
export function readNumber(raw: string): number | null {
  let s = raw.replace(/(dhs?|mad|€)\.?$/i, "").replace(/[%|]/g, "").trim();
  if (/\d/.test(s)) s = s.replace(/([\d.,])[oO]/g, "$10").replace(/[oO](?=[\d.,])/g, "0");
  s = s.replace(/[\s  ']/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if (last < 0) return Number(s);
  const int = s.slice(0, last).replace(/[.,]/g, ""), dec = s.slice(last + 1);
  if (!dec) return Number(int);
  // Deux fois le même séparateur (1.234.567) = milliers
  if (s.split(s[last]).length > 2) return Number(int + dec);
  return Number(`${int || 0}.${dec}`);
}

const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
type Row = { y: number; cells: Box[] };

/** Regroupe les textes en lignes, même si la photo est penchée. */
function toRows(boxes: Box[]): { rows: Row[]; slope: number } {
  const bs = boxes.filter((b) => b.t.trim());
  const cy = (b: Box) => b.y + b.h / 2;
  let slope = 0;
  const link = (tol: number, maxGap: number) => {
    const next = new Map<number, number>(), taken = new Map<number, { i: number; gap: number }>();
    const cand: { i: number; j: number; gap: number; off: number }[] = [];
    bs.forEach((a, i) => bs.forEach((b, j) => {
      if (i === j) return;
      const gap = b.x - (a.x + a.w), h = Math.min(a.h, b.h);
      if (gap < -0.8 * h || b.x <= a.x + 0.3 * h || gap > maxGap * h) return;
      const off = Math.abs(cy(b) - cy(a) - slope * (b.x + b.w / 2 - a.x - a.w / 2));
      if (off < tol * h) cand.push({ i, j, gap: Math.max(0, gap), off });
    }));
    cand.sort((p, q) => p.gap + 3 * p.off - (q.gap + 3 * q.off));
    for (const c of cand) if (!next.has(c.i) && !taken.has(c.j)) { next.set(c.i, c.j); taken.set(c.j, c); }
    return { next, taken };
  };
  for (const [tol, gap] of [[0.6, 8], [0.5, 15], [0.5, 40]] as const) {
    const { next } = link(tol, gap);
    const s = [...next].map(([i, j]) => (cy(bs[j]) - cy(bs[i])) / Math.max(1, bs[j].x + bs[j].w / 2 - bs[i].x - bs[i].w / 2));
    if (s.length >= 4) slope = median(s);
  }
  const { next, taken } = link(0.55, 60);
  const rows: Row[] = [];
  bs.forEach((b, i) => {
    if (taken.has(i)) return;
    const cells = [b];
    for (let k = next.get(i); k !== undefined; k = next.get(k)) cells.push(bs[k]);
    rows.push({ y: median(cells.map((c) => cy(c) - slope * (c.x + c.w / 2))), cells });
  });
  return { rows: rows.sort((a, b) => a.y - b.y), slope };
}

type Kind = "ref" | "name" | "qty" | "price" | "disc" | "total" | "vat" | "unit" | "no";
const KINDS: [Kind, RegExp][] = [
  ["vat", /t\.?v\.?a|taxe/], ["disc", /rem(ise)?\b|rse|\brabais/], ["name", /desi?gn|libell|descript|produit|intitul|^articles?$/],
  ["ref", /\bref|\bcode|\bean\b|barre|^art\.?$/], ["qty", /\bq(te|t|uantite|ty|\.)|quant|\bnbre?\b/],
  ["total", /montant|total|\bmt\b|p\.?\s?t\.?(\s|$)/], ["price", /prix|p\.?\s?u\b|\bpu|p\.?\s?v\b|unitaire/],
  ["unit", /unite|^u\.?m?\.?$|condit|colis|carton/], ["no", /^n[°o]?\.?$|^#$|ordre/],
];
const kindOf = (s: string): Kind | null => KINDS.find(([, re]) => re.test(s))?.[0] ?? null;
type Col = { k: Kind; l: number; r: number; t: string };

function headerCols(row: Row): Col[] | null {
  const cols: Col[] = [];
  for (const c of row.cells) {
    const s = normText(c.t);
    if (readNumber(c.t) !== null) return null;
    // Plusieurs titres lus dans le même texte : « Qté P.U. HT Remise Montant HT »
    const starts = [...s.matchAll(/(?:^|\s)(qte|quantite|p\.?\s?u|prix|remise|montant|total|designation|reference|ref|tva)(?=[\s.]|$)/g)].map((m) => m.index + (m[0].startsWith(" ") ? 1 : 0))
      .filter((p, i, a) => !(i && /^(prix|montant)\s$/.test(s.slice(a[i - 1], p))));
    const parts = starts.length > 1 ? starts.map((p, i) => [i ? p : 0, starts[i + 1] ?? s.length]) : [[0, s.length]];
    for (const [a, b] of parts) {
      const t = s.slice(a, b).trim(), k = kindOf(t);
      if (k) cols.push({ k, t, l: c.x + (c.w * a) / s.length, r: c.x + (c.w * b) / s.length });
    }
  }
  const ks = new Set(cols.map((c) => c.k));
  return ks.size >= 2 && (ks.has("name") || ks.has("qty")) && (ks.has("qty") || ks.has("price") || ks.has("total")) ? cols : null;
}

const FOOTER = /^(sous.?)?total|net a payer|^t\.?v\.?a|arrete|^montant|toutes taxes|timbre|^base\b|^report|^a reporter|reglement|^mode de|signature|^page\b/;
const UNIT = /^(u|un|pcs?|pce|pieces?|bte|boites?|pqt?|paquets?|kg|ml|l|m|rame|lot)\.?$/i;
const fits = (q: number, p: number, d: number, t: number) => Math.abs(q * p * (1 - d / 100) - t) <= 0.011 + 0.0051 * q + t * 0.0002;

/** « 10 42,50 » lu en un seul texte : deux nombres. */
function splitNumbers(c: Box): Box[] {
  const s = c.t.trim();
  if (!/^[\d.,% ]+$/.test(s) || !s.includes(" ") || /^\d{1,3}( \d{3})+([.,]\d+)?$/.test(s)) return [c];
  let at = 0;
  return s.split(/ +/).map((t) => { const i = s.indexOf(t, at); at = i + t.length; return { ...c, t, x: c.x + (c.w * i) / s.length, w: (c.w * t.length) / s.length }; });
}

function readLine(cells: Box[], cols: Col[] | null): ParsedLine | null {
  const nameCol = cols?.find((c) => c.k === "name"), refCol = cols?.find((c) => c.k === "ref");
  const text: Box[] = [], nums: { b: Box; n: number }[] = [];
  const lastText = Math.max(-1, ...cells.map((c, i) => (/[a-z]{2}/i.test(c.t) && readNumber(c.t) === null ? i : -1)));
  let ref = "";
  cells.forEach((c, i) => {
    const digits = c.t.replace(/\s/g, "");
    // Code-barres ou code numérique placé à gauche de la désignation
    const leftCode = i < lastText && refCol && (!nameCol || refCol.l < nameCol.l) && /^\d+$/.test(digits) && Math.abs(c.x - refCol.l) < Math.abs(c.x + c.w - (cols?.find((k) => k.k === "qty")?.r ?? Infinity));
    if (!ref && (/^\d{8,14}$/.test(digits) || leftCode)) { ref = digits; return; }
    if (readNumber(c.t) === null) { if (!UNIT.test(c.t.trim())) text.push(c); return; }
    for (const b of splitNumbers(c)) { const n = readNumber(b.t); if (n !== null) nums.push({ b, n }); }
  });
  if (!text.length || !nums.length) return null;
  if (!ref && text.length > 1 && /^[\w.\-/]{2,20}$/.test(text[0].t.trim()) && (refCol || /\d/.test(text[0].t))) ref = text.shift()!.t.trim();
  else if (!ref && refCol && nameCol && text.length === 1) {
    const m = text[0].t.match(/^([A-Z0-9.\-/]*\d[A-Z0-9.\-/]*)\s+(.{3,})$/);
    if (m && text[0].x < nameCol.l - (nameCol.r - nameCol.l) * 0.5 && text[0].x < (refCol.l + refCol.r) / 2) { ref = m[1]; text[0] = { ...text[0], t: m[2] }; }
  }
  const name = text.map((c) => c.t.trim()).join(" ");
  if (name.length < 2) return null;

  const got: Partial<Record<Kind, number>> = {};
  if (cols) {
    const left = Math.min(...text.map((c) => c.x));
    const nc = cols.filter((c) => ["qty", "price", "disc", "total", "vat", "unit", "no"].includes(c.k)).sort((a, b) => a.l - b.l);
    if (nc.length === nums.length) nc.forEach((c, i) => { got[c.k] ??= nums[i].n; });
    else for (const { b, n } of nums) {
      const d = (c: Col) => Math.min(Math.abs(b.x - c.l), Math.abs(b.x + b.w - c.r), Math.abs(b.x + b.w / 2 - (c.l + c.r) / 2));
      const best = nc.filter((c) => got[c.k] === undefined && (c.k === "qty" || c.k === "no" || b.x > left)).sort((p, q) => d(p) - d(q))[0];
      if (best) got[best.k] = n;
    }
  }
  let { qty = null, price = null, total = null }: { qty?: number | null; price?: number | null; total?: number | null } = got;
  let disc = got.disc ?? 0;
  let ok = qty !== null && price !== null && total !== null && qty > 0 && fits(qty, price, disc, total);
  if (!ok) {
    // Titres absents ou décalés : on cherche les nombres qui vérifient quantité × prix (− remise) = total
    const v = nums.map((x) => x.n), D = [0, ...v.filter((x) => x > 0 && x <= 100)];
    search: for (let t = v.length - 1; t >= 0; t--) for (let q = 0; q < v.length; q++) for (let p = q + 1; p < v.length; p++) {
      if (t === q || t === p || v[q] <= 0 || v[p] <= 0 || v[t] <= 0) continue;
      for (const d of D) if (fits(v[q], v[p], d, v[t])) {
        // Dans un tableau sans titres, la quantité précède le prix ; les titres connus tranchent l'ordre
        const swap = price !== null && price === v[q] && price !== v[p];
        [qty, price, total, disc, ok] = [swap ? v[p] : v[q], swap ? v[q] : v[p], v[t], d, true];
        break search;
      }
    }
  }
  if (!ok && !cols) return null;
  if (qty === null && price === null && total === null) return null;
  // Un seul des trois manque : il se déduit, mais la ligne reste à vérifier
  if (!ok && qty && total !== null && price === null) price = Math.round((total / qty) * 100) / 100;
  if (!ok && qty === null && price && total !== null && Math.abs(total / price - Math.round(total / price)) < 0.005) qty = Math.round(total / price);
  return { ref, name, qty, price, discount: disc, total, ok };
}

const VAT = [0, 7, 10, 14, 20];
const iso = (d: number, m: number, y: number) => (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 2015 && y <= 2100 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "");

export function parseScan(pages: Box[][]): ParsedScan {
  const out: ParsedScan = { invoice: "", date: "", vatRate: null, priceMode: "ht", totalHT: null, totalTTC: null, headText: "", lines: [] };
  let cols: Col[] | null = null, modeFromHeader: "ht" | "ttc" | null = null, plain: number | null = null;
  const head: string[] = [];

  for (const page of pages) {
    const { rows, slope } = toRows(page);
    const straight = (b: Box): Box => ({ ...b, x: b.x + slope * (b.y + b.h / 2) });
    let inTable = false, seenLine = false;
    for (const row of rows) {
      const cells = row.cells.map(straight), joined = cells.map((c) => c.t.trim()).join("  "), n = normText(joined);
      const h = headerCols({ ...row, cells });
      if (h && !inTable) {
        cols = h; inTable = true;
        const heads = h.filter((c) => c.k === "price" || c.k === "total").map((c) => c.t).join(" ");
        modeFromHeader = /ttc/.test(heads) && !/\bh\.?t/.test(heads) ? "ttc" : /\bh\.?t/.test(heads) ? "ht" : null;
        continue;
      }
      const footer = FOOTER.test(n) || cells.some((c) => /^(total|net a payer|t\.?v\.?a\b)/.test(normText(c.t)));
      if (!footer) {
        const line = readLine(cells, inTable ? cols : null);
        if (line) { out.lines.push(line); seenLine = true; continue; }
        // Suite de la désignation sur la ligne du dessous
        if (inTable && seenLine && cells.length === 1 && cols) {
          const nm = cols.find((c) => c.k === "name"), prev = out.lines[out.lines.length - 1];
          if (nm && cells[0].x < nm.r + cells[0].h * 4 && /[a-z]{3}/i.test(cells[0].t) && !/:/.test(cells[0].t) && prev.name.length < 80) { prev.name += ` ${cells[0].t.trim()}`; continue; }
        }
      } else if (seenLine && !/^(a )?report/.test(n)) inTable = false;

      const values = cells.map((c) => readNumber(c.t)).filter((v): v is number => v !== null);
      // « TOTAL TTC : 2463.90 DH » lu en un seul texte
      const tail = values.length ? Math.max(...values) : readNumber((joined.match(/([\d][\d\s.,]*)\s*(dhs?|mad)?\.?$/i)?.[1] ?? "").trim());
      if (tail !== null) {
        if (/ttc|net a payer|toutes taxes/.test(n)) out.totalTTC = Math.max(out.totalTTC ?? 0, tail);
        else if (/(total|montant|net).{0,8}\bh\.?\s?t\b|hors taxe/.test(n)) out.totalHT ??= tail;
        else if (/^total/.test(n)) plain ??= tail;
      }
      const vat = n.match(/t\.?v\.?a[^0-9]{0,14}(\d{1,2})(?:[.,]0+)?\s*%/) ?? n.match(/(\d{1,2})(?:[.,]0+)?\s*%\s*t\.?v\.?a/);
      if (vat && VAT.includes(Number(vat[1])) && Number(vat[1])) out.vatRate ??= Number(vat[1]);
      if (!seenLine) head.push(joined);
      if (!/echeance/.test(n)) {
        const d = n.match(/(\d{1,2})\s?[/\-.]\s?(\d{1,2})\s?[/\-.]\s?(20\d\d|\d\d)(?!\d)/);
        if (d && !out.date) out.date = iso(Number(d[1]), Number(d[2]), d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3]));
      }
      if (!out.invoice) {
        const m = joined.match(/(?:facture|bon\s+de\s+livraison|\bb\.?\s?l\b|\bfact\b)[^\dA-Z]*(?:n\s?[°ºo:.]*|num[ée]ro)?[\s:°.]*([A-Z0-9][A-Z0-9/\-_.]*\d[A-Z0-9/\-_.]*)/i)
          ?? joined.match(/\bn\s?[°º]\s*:?\s*([A-Z0-9][A-Z0-9/\-_.]*\d[A-Z0-9/\-_.]*)/i);
        if (m && !/^\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}$/.test(m[1])) out.invoice = m[1].replace(/[.\-/]$/, "").slice(0, 40);
      }
    }
  }
  const sum = out.lines.reduce((s, l) => s + (l.total ?? (l.qty ?? 0) * (l.price ?? 0)), 0);
  const near = (a: number | null) => a !== null && sum > 0 && Math.abs(a - sum) <= 0.02 + sum * 0.001;
  out.priceMode = near(out.totalHT) ? "ht" : near(out.totalTTC) ? "ttc" : modeFromHeader ?? "ht";
  if (plain !== null && out.totalHT === null && out.totalTTC === null) { if (out.priceMode === "ht") out.totalHT = plain; else out.totalTTC = plain; }
  out.headText = head.join("\n").slice(0, 2000);
  return out;
}

/* ---- Rapprochement avec nos articles ---- */
export const scanKey = (s: string) => normText(s).replace(/[^a-z0-9؀-ۿ]+/g, " ").trim();
const tokens = (s: string) => [...new Set(scanKey(s).replace(/(\d)([a-z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").split(" ").filter(Boolean))];
export type Tokens = string[];
export const nameTokens = tokens;

/** Ressemblance 0..1 entre deux désignations ; des nombres différents (200 / 100 pages) font chuter la note. */
export function similarity(a: Tokens, b: Tokens): number {
  if (!a.length || !b.length) return 0;
  const isNum = (t: string) => /^\d+$/.test(t), w = (t: string) => (isNum(t) ? 3 : Math.min(6, t.length));
  const cover = (x: Tokens, y: Tokens) => {
    let hit = 0, all = 0;
    for (const t of x) {
      all += w(t);
      if (y.includes(t)) hit += w(t);
      else if (!isNum(t) && t.length >= 3 && y.some((u) => u.length >= 3 && (u.startsWith(t) || t.startsWith(u)))) hit += w(t) * 0.8;
    }
    return hit / all;
  };
  const ca = cover(a, b), cb = cover(b, a);
  if (!ca || !cb) return 0;
  const na = a.filter(isNum), nb = b.filter(isNum);
  const clash = na.length && nb.length && !na.some((t) => nb.includes(t));
  return ((2 * ca * cb) / (ca + cb)) * (clash ? 0.6 : 1);
}
