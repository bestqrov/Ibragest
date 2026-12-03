import Link from "next/link";

/** Choix du format de papier, au-dessus de l'aperçu. Le document change de mise en page selon le format. */
export function PaperPicker({ papers, current, base, label }: { papers: readonly string[]; current: string; base: string; label: string }) {
  return (
    <nav aria-label={label} className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-1 print:hidden">
      {papers.map((p) => (
        <Link key={p} href={`${base}${base.includes("?") ? "&" : "?"}paper=${p}`} replace aria-current={p === current ? "true" : undefined}
          className={`rounded-md px-3 py-1.5 text-sm font-semibold ${p === current ? "bg-brand-600 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
          {/^\d+$/.test(p) ? `${p} mm` : p}
        </Link>
      ))}
    </nav>
  );
}
