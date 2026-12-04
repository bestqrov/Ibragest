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

export function LetterTop({ s, showLogo, title }: { s: SettingsData; showLogo: boolean; title?: React.ReactNode }) {
  return (
    <>
      <Waves />
      <header className="relative flex items-center justify-between gap-[2em] pt-[3em]">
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
        {title && <div className="shrink-0 text-end text-[1.8em] font-extrabold leading-tight tracking-wide" style={{ color: NAVY }}>{title}</div>}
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
