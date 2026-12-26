import type { SettingsData } from "@/models/Settings";

// Papier à en-tête des documents A4/A5 : vagues bleues en haut et en bas, logo + raison sociale + activité,
// pied avec adresse, téléphones et email. Les tailles sont en em pour suivre le format (A4 ou A5).
const NAVY = "#0b2a4a", BLUE = "#1565c0", SKY = "#bcd9f2";

function Waves({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 800 70" preserveAspectRatio="none" aria-hidden
      className={`pointer-events-none absolute inset-x-0 h-[5.5em] w-full ${flip ? "bottom-0 rotate-180" : "top-0"}`}>
      <path d="M0 0H800V34C640 14 470 40 300 52C180 60 80 64 0 70Z" fill={SKY} />
      <path d="M0 0H800V26C630 8 460 32 290 44C170 52 70 56 0 60Z" fill={BLUE} />
      <path d="M0 0H800V16C620 2 450 22 280 32C160 40 60 42 0 46Z" fill={NAVY} />
    </svg>
  );
}

/** Au-delà, le document peut déborder d'une feuille : marges d'impression entre les feuilles. */
const LONG = 15;
const TAIL = 3;
// Chrome coupe mal un flex sur plusieurs feuilles : document long = blocs simples, le pied suit le contenu.
const LONG_CSS = `.letter-doc { display: block !important; min-height: 0 !important } .letter-doc > header ~ * { margin-top: 20px } .letter-doc > .letter-tail { margin-top: -1px !important }`;

export type LetterCol = { label: string; w?: string; end?: boolean; bold?: boolean };

/**
 * Tableau d'un document à en-tête, suivi de sa fin (totaux, note, pied : children).
 * Les dernières lignes et la fin forment un bloc que l'impression ne coupe pas : jamais de dernière feuille presque vide.
 */
export function LetterTable({ cols, rows, children }: { cols: LetterCol[]; rows: React.ReactNode[][]; children: React.ReactNode }) {
  const at = rows.length > TAIL ? rows.length - TAIL : 0;
  const long = rows.length > LONG;
  const table = (part: React.ReactNode[][], head: boolean, first: number) => (
    <table className="w-full table-fixed border-collapse">
      <colgroup>{cols.map((c) => <col key={c.label} style={c.w ? { width: c.w } : undefined} />)}</colgroup>
      {head && <thead><tr className="bg-[#124464] text-white">{cols.map((c) => <th key={c.label} className={`border border-slate-400 px-2 py-1 ${c.end ? "text-end" : "text-start"}`}>{c.label}</th>)}</tr></thead>}
      <tbody>{part.map((r, k) => (
        <tr key={first + k} className="break-inside-avoid">{r.map((v, j) => (
          <td key={j} className={`border border-slate-300 px-2 py-1 [overflow-wrap:anywhere] ${cols[j].end ? "text-end" : ""} ${cols[j].bold ? "font-semibold" : ""}`}>{v}</td>
        ))}</tr>
      ))}</tbody>
    </table>
  );
  return (
    <>
      {/* Un seul texte : React glisse un commentaire entre deux textes, ce qui casserait la feuille de style */}
      <style>{`@page { size: A4 portrait; margin: ${long ? "8mm 0" : "0"} } @page :first { margin-top: 0 }
@media print { html, body, #app-root { background: #fff !important } ${long ? LONG_CSS : ""} }`}</style>
      {at > 0 && table(rows.slice(0, at), true, 0)}
      <div className={`letter-tail flex flex-1 break-inside-avoid flex-col gap-5 ${at > 0 ? "-mt-[21px]" : ""}`}>
        {table(rows.slice(at), at === 0, at)}
        {children}
      </div>
    </>
  );
}

export function LetterTop({ s, showLogo, title }: { s: SettingsData; showLogo: boolean; title?: React.ReactNode }) {
  return (
    <>
      <Waves />
      <header className="relative flex items-center justify-between gap-[2em] pt-[6.2em]">
        <div className="flex min-w-0 items-center gap-[1.2em]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {showLogo && <img src={s.logo || "/logo.png"} alt="" className="max-h-[7em] max-w-[9em] object-contain" />}
          <div className="text-center">
            <div className="font-serif text-[1.7em] font-bold uppercase leading-tight tracking-wide" style={{ color: NAVY }}>{s.companyName}</div>
            {s.activity && (
              <div className="mt-[0.2em] flex items-center justify-center gap-[0.6em] text-balance font-serif text-[1.1em] italic" style={{ color: BLUE }}>
                <span className="h-px w-[2em] shrink-0" style={{ background: BLUE }} />{s.activity}<span className="h-px w-[2em] shrink-0" style={{ background: BLUE }} />
              </div>
            )}
          </div>
        </div>
        {title && <div className="shrink-0 text-end">{title}</div>}
      </header>
    </>
  );
}

const Dot = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex size-[1.4em] items-center justify-center rounded-full text-[0.75em] text-white" style={{ background: BLUE }} aria-hidden>{children}</span>
);

export function LetterBottom({ s, extra }: { s: SettingsData; extra?: React.ReactNode }) {
  const ids = [["RC", s.rc], ["ICE", s.ice], ["IF", s.ai], ["Patente", s.nis]].filter(([, v]) => v).map(([k, v]) => `${k} : ${v}`).join(" · ");
  const phones = s.phone.split(/[;/,]/).map((x) => x.trim()).filter(Boolean);
  return (
    <div className="mt-auto flex break-inside-avoid flex-col items-center gap-[0.35em] border-t border-slate-300 pb-[5.8em] pt-[0.7em] text-[0.85em] text-slate-700">
      {extra}
      {s.address && <div className="flex items-center gap-[0.5em]"><Dot>⌂</Dot><strong>Adresse :</strong> {s.address}</div>}
      {phones.length > 0 && <div className="flex items-center gap-[0.5em]" dir="ltr">{phones.map((p, i) => <span key={i} className="flex items-center gap-[0.4em]">{i > 0 && <span className="text-slate-400">/</span>}<Dot>✆</Dot>{p}</span>)}</div>}
      {s.email && <div className="flex items-center gap-[0.5em]" dir="ltr"><Dot>✉</Dot>{s.email}</div>}
      {(ids || s.taxIds) && <div className="text-[0.9em] text-slate-500">{ids || s.taxIds}</div>}
      <Waves flip />
    </div>
  );
}
