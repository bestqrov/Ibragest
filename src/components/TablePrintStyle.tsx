import { getSettings } from "@/lib/settings";

/** « Format d'impression des tables » (Paramètres › Impression) : A4 ou rouleau ticket pour les listes imprimées. */
export async function TablePrintStyle() {
  const s = await getSettings();
  const css = s.tablePaper === "ticket"
    ? `@page { size: ${s.ticketWidth}mm 297mm; margin: 2mm } @media print { body { font-size: 8pt } main { padding: 0 !important; gap: 4px !important } main table { font-size: 8pt } main th, main td { padding: 2px 3px !important } }`
    : `@page { size: A4 portrait; margin: 10mm }`;
  return <style>{css}</style>;
}
