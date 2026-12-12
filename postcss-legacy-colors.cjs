/**
 * Compatibilité Windows 7 / 8 (Chrome 109 au maximum).
 * Tailwind 4 écrit ses couleurs en oklch(), color-mix() et « in oklab » (Chrome 111+) :
 * sans conversion, les fonds et dégradés disparaissent. On les convertit en hexadécimal au build.
 */
const clamp = (x) => Math.min(1, Math.max(0, x));
const hex2 = (x) => Math.round(clamp(x) * 255).toString(16).padStart(2, "0");
const num = (s) => (s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s));

function oklabToHex([L, a, b], alpha = 1) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  return "#" + rgb.map(hex2).join("") + (alpha < 1 ? hex2(alpha) : "");
}

function hexToOklab(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

const OKLCH = /oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?)\s*)?\)/g;
const toHex = (v) =>
  v.replace(OKLCH, (_, L, C, H, A) => {
    const h = (parseFloat(H) * Math.PI) / 180;
    return oklabToHex([num(L), C * Math.cos(h), C * Math.sin(h)], A ? num(A) : 1);
  });

// Mélange de deux couleurs opaques, la première pouvant être une variable du thème.
const MIX = /color-mix\(in oklab,\s*(var\((--[\w-]+)\)|#[\da-f]{3,6})\s+([\d.]+)%,\s*(#[\da-f]{3,6}|white|black)\s*\)/gi;

module.exports = () => ({
  postcssPlugin: "legacy-colors",
  OnceExit(root) {
    const theme = new Map();
    root.walkDecls((d) => {
      d.value = toHex(d.value);
      if (d.prop.startsWith("--tw-gradient-position")) d.value = d.value.replace(/\s+in oklab\b/, "");
      const inRoot = d.parent.type === "rule" && /:root/.test(d.parent.selector);
      if (inRoot && /^#[\da-f]{3,6}$/i.test(d.value)) theme.set(d.prop, d.value);
    });
    root.walkDecls((d) => {
      if (!d.value.includes("color-mix(")) return;
      d.value = d.value.replace(MIX, (all, first, name, pct, second) => {
        const a = name ? theme.get(name) : first;
        if (!a) return all;
        const b = { white: "#ffffff", black: "#000000" }[second.toLowerCase()] ?? second;
        const p = parseFloat(pct) / 100;
        const [x, y] = [hexToOklab(a), hexToOklab(b)];
        return oklabToHex(x.map((c, i) => c * p + y[i] * (1 - p)));
      });
    });
  },
});
module.exports.postcss = true;
