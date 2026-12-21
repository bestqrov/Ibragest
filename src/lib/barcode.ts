/**
 * Variantes d'un code-barres lu : la caméra et la douchette ne rendent pas toujours le même texte
 * (UPC-A en 12 chiffres ou EAN-13 avec un 0 devant, espaces, caractères invisibles).
 */
export function codeVariants(raw: string): string[] {
  const t = raw.replace(/[\s\u0000-\u001f]/g, "");
  const out = new Set([raw.trim(), t]);
  if (/^\d+$/.test(t)) {
    out.add("0" + t);
    out.add(t.replace(/^0+/, ""));
  }
  return [...out].filter(Boolean);
}
