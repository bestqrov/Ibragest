import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { Badge, Pager, Table, Td, Th, dateFmt, qsBuilder, todayStr } from "@/components/ui";
import type { Dict, Lang } from "@/i18n/dictionaries";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listMovements } from "@/lib/stockOps";
import { MoveForm } from "./MoveForm";

export function MovementsTable({ t, lang, rows }: { t: Dict; lang: Lang; rows: Awaited<ReturnType<typeof listMovements>>["rows"] }) {
  const tone = { sale: "blue", purchase: "green", entry: "green", exit: "amber" } as const;
  return (
    <Table empty={rows.length === 0 && t.common.empty}
      head={<><Th>{t.common.date}</Th><Th>{t.common.product}</Th><Th>{t.common.status}</Th><Th end>{t.common.quantity}</Th><Th end>{t.stock.balanceAfter}</Th><Th>{t.stock.reason}</Th><Th>{t.common.number}</Th></>}>
      {rows.map((r) => (
        <tr key={r.id}>
          <Td muted className="whitespace-nowrap">{dateFmt(r.date, lang)}</Td>
          <Td>{r.product} <span className="text-xs text-slate-500">{r.reference}</span></Td>
          <Td><Badge tone={tone[r.type as keyof typeof tone] ?? "slate"}>{t.stock.types[r.type as keyof typeof t.stock.types]}</Badge></Td>
          <Td end className={r.quantity < 0 ? "text-red-700" : "text-green-700"}><span dir="ltr">{r.quantity > 0 ? `+${r.quantity}` : r.quantity}</span></Td>
          <Td end>{r.balanceAfter ?? "—"}</Td>
          <Td>{r.reason}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</Td>
          <Td muted>{r.docNumber}</Td>
        </tr>
      ))}
    </Table>
  );
}

export async function MoveView({ dir, page }: { dir: "entry" | "exit"; page: number }) {
  await requirePermission("manageStock");
  const [{ lang, t }, settings, moves] = await Promise.all([getDict(), getSettings(), listMovements({ type: dir, page })]);
  return (
    <>
      <Topbar title={dir === "entry" ? t.stock.entry : t.stock.exit} lang={lang} t={t}>
        <Link href="/stock" className="text-sm text-brand-700 hover:underline">{t.stock.title}</Link>
      </Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <MoveForm t={t} dir={dir} reasons={settings.stockReasons} today={todayStr()} />
        <section className="card overflow-hidden">
          <h2 className="px-4 py-3 font-semibold">{t.stock.lastMoves}</h2>
          <MovementsTable t={t} lang={lang} rows={moves.rows} />
          <Pager t={t} page={moves.page} pages={moves.pages} total={moves.total} href={qsBuilder({})} />
        </section>
      </main>
    </>
  );
}
