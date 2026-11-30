import { ArrowDownToLine, ArrowUpFromLine, History, Info, Warehouse } from "lucide-react";
import Link from "next/link";
import { Badge, Pager, Table, Td, Th, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listMovements } from "@/lib/stockOps";
import { MoveForm } from "./MoveForm";
import { reasonLabel } from "@/lib/stockReasons";

export function MovementsTable({ t, lang, rows }: { t: Dict; lang: Lang; rows: Awaited<ReturnType<typeof listMovements>>["rows"] }) {
  const tone = { sale: "blue", purchase: "green", entry: "green", exit: "amber" } as const;
  return (
    <Table empty={rows.length === 0 && t.common.empty}
      head={<><Th>{t.common.date}</Th><Th>{t.common.product}</Th><Th>{t.common.status}</Th><Th end>{t.common.quantity}</Th><Th end>{t.stock.balanceAfter}</Th><Th>{t.stock.reason}</Th><Th>{t.common.number}</Th></>}>
      {rows.map((r) => (
        <tr key={r.id} className="hover:bg-slate-50">
          <Td muted className="whitespace-nowrap">{dateFmt(r.date, lang)}</Td>
          <Td>{r.product} <span className="text-xs text-slate-500">{r.reference}</span></Td>
          <Td><Badge tone={tone[r.type as keyof typeof tone] ?? "slate"}>{t.stock.types[r.type as keyof typeof t.stock.types]}</Badge></Td>
          <Td end>
            <span dir="ltr" className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold tabular-nums ${r.quantity < 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
              {r.quantity < 0 ? <ArrowUpFromLine className="size-3.5" aria-hidden /> : <ArrowDownToLine className="size-3.5" aria-hidden />}{r.quantity > 0 ? `+${r.quantity}` : r.quantity}
            </span>
          </Td>
          <Td end className="font-semibold tabular-nums">{r.balanceAfter ?? "—"}</Td>
          <Td>{reasonLabel(r.reason ?? "", lang)}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</Td>
          <Td muted>{r.docNumber}</Td>
        </tr>
      ))}
    </Table>
  );
}

export async function MoveView({ dir, page }: { dir: "entry" | "exit"; page: number }) {
  await requirePermission("manageStock");
  const [{ lang, t }, settings, moves] = await Promise.all([getDict(), getSettings(), listMovements({ type: dir, page })]);
  const S = t.stock;
  const entry = dir === "entry";
  const Icon = entry ? ArrowDownToLine : ArrowUpFromLine;
  return (
    <main className="flex flex-col gap-6 p-5 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className={`grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b text-white shadow-md ${entry ? "from-teal-400 to-teal-600" : "from-rose-400 to-red-600"}`}><Icon className="size-8" aria-hidden /></span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{entry ? S.entry : S.exit}</h1>
            <p className="mt-1 text-slate-500">{entry ? S.entrySub : S.exitSub}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <nav className="flex rounded-xl bg-slate-100 p-1">
            <Link href="/entree-stock" aria-current={entry ? "page" : undefined} className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${entry ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"}`}><ArrowDownToLine className="size-4" aria-hidden />{S.types.entry}</Link>
            <Link href="/sortie-stock" aria-current={!entry ? "page" : undefined} className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold ${!entry ? "bg-white text-red-700 shadow-sm" : "text-slate-600"}`}><ArrowUpFromLine className="size-4" aria-hidden />{S.types.exit}</Link>
          </nav>
          <Link href="/stock" className="btn h-12"><Warehouse className="size-4" aria-hidden />{S.back}</Link>
        </div>
      </header>
      <div className={`flex flex-wrap items-start gap-3 rounded-xl border p-4 ${entry ? "border-teal-200 bg-teal-50" : "border-rose-200 bg-rose-50"}`}>
        <Info className={`mt-0.5 size-5 shrink-0 ${entry ? "text-teal-700" : "text-rose-700"}`} aria-hidden />
        <p className="min-w-0 flex-1 text-sm leading-relaxed text-slate-700">{entry ? S.help.entry : S.help.exit}</p>
        {entry && <Link href="/achats/new" className="btn h-9 shrink-0 text-sm">{S.help.purchases}</Link>}
      </div>
      <MoveForm key={dir} t={t} lang={lang} dir={dir} reasons={settings.stockReasons} today={todayStr()} />
      <section className="card overflow-hidden">
        <h2 className="flex items-center gap-2 border-b border-slate-100 px-5 py-4 text-lg font-bold"><History className="size-5 text-slate-500" aria-hidden />{S.lastMoves}</h2>
        <MovementsTable t={t} lang={lang} rows={moves.rows} />
        <Pager t={t} page={moves.page} pages={moves.pages} total={moves.total} href={qsBuilder({})} />
      </section>
    </main>
  );
}
