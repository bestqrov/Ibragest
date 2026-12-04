export const FONT_KEYS = ["inter", "roboto", "opensans", "cairo", "tajawal", "kufi", "almarai"] as const;
export type FontKey = (typeof FONT_KEYS)[number];
export const FONT_SIZES = [85, 90, 100, 110, 120, 130, 140] as const;

/** Imprimantes déclarées dans les paramètres. Le navigateur choisit l'imprimante physique ; on règle ici le papier et les copies. */
export const PRINTER_ROLES = ["ticket", "facture", "etiquette"] as const;
export type PrinterRole = (typeof PRINTER_ROLES)[number];
export const PAPERS: Record<PrinterRole, readonly string[]> = { ticket: ["80", "58", "50", "A5", "A4"], facture: ["A4", "A5"], etiquette: ["A4", "rouleau"] };
export type Printer = { name: string; role: PrinterRole; paper: string; copies: number };

export function cleanPrinters(raw: unknown): Printer[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 20).flatMap((p) => {
    const role = (PRINTER_ROLES as readonly string[]).includes(p?.role) ? (p.role as PrinterRole) : null;
    const name = String(p?.name ?? "").trim().slice(0, 80);
    if (!role || !name) return [];
    const paper = PAPERS[role].includes(p?.paper) ? String(p.paper) : PAPERS[role][0];
    const copies = Math.min(5, Math.max(1, Math.round(Number(p?.copies) || 1)));
    return [{ name, role, paper, copies }];
  });
}
