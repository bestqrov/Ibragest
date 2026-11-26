import type { Dict, Lang } from "@/i18n/dictionaries";

/** En-tête de page (titre + actions). La langue est dans la barre d'outils principale. */
export function Topbar({ title, children }: { title: string; lang?: Lang; t?: Dict; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 py-3 lg:px-7">
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}
