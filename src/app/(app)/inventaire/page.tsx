import { ClipboardCheck, Plus } from "lucide-react";
import Link from "next/link";
import { MainButton, PageHead } from "@/components/PageHead";
import { Pager, dateFmt, qsBuilder } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { listInventories } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";

export default async function InventoriesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePermission("manageStock");
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const I = t.inventory;
  const r = await listInventories(Number(sp.page) || 1);
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={ClipboardCheck} grad="from-amber-400 to-amber-700" title={I.list} sub={I.sub}>
        <Link href="/stock" className="btn h-12">{t.modules.stock}</Link>
        <MainButton href="/inventaire/new" grad="from-amber-400 to-amber-700" icon={Plus}>{I.new}</MainButton>
      </PageHead>
      <section className="card overflow-hidden">
        {r.rows.length === 0 ? <p className="py-14 text-center text-slate-500">{t.common.empty}</p> : (
          <ul className="divide-y divide-slate-100">
            {r.rows.map((x) => (
              <li key={x.id}>
                <Link href={`/inventaire/${x.id}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="min-w-0"><b>{x.number}</b> <span className="text-slate-500">· {x.count} {I.lines}{x.note && ` · ${x.note}`}</span>
                    <span className="block text-xs text-slate-500">{dateFmt(x.date, lang)}{x.by && ` · ${x.by}`}</span></span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${x.status === "draft" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{x.status === "draft" ? I.draft : I.validated}</span>
                  <span className={`text-end font-bold tabular-nums ${x.value < 0 ? "text-red-700" : "text-emerald-700"}`}>{formatMoney(x.value, lang)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({})} />
      </section>
    </main>
  );
}
