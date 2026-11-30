import { AlertTriangle, Barcode, FileUp, Package, Plus, Search, Star, Tag } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill } from "@/components/PageHead";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { fmt } from "@/i18n/dictionaries";
import { listProducts } from "@/lib/products";
import { stockOverview } from "@/lib/stockOps";
import { formatMoney } from "@/lib/money";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ q?: string; fav?: string; page?: string }> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const q = sp.q ?? "";
  const fav = sp.fav === "1";
  const { lang, t } = await getDict();
  const a = t.articles;
  const manage = user.permissions.manageProducts || user.role === "admin";
  const [{ items, total, page, pages }, all, favs, st] = await Promise.all([
    listProducts({ q, fav, page: Number(sp.page) || 1 }),
    listProducts({ page: 1 }), listProducts({ fav: true, page: 1 }), stockOverview({ page: 1 }),
  ]);
  const qs = (p: Record<string, string>) => `?${new URLSearchParams({ ...(q && { q }), ...p })}`;
  const purple = "border-violet-600 bg-violet-600 text-white";

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Package} grad="from-violet-500 to-purple-700" title={t.modules.articles} sub={a.subtitle}>
        {manage && <>
          <Link href="/import?type=products" className="btn h-12"><FileUp className="size-4" aria-hidden />{t.importer.button}</Link>
          <Link href="/etiquettes" className="btn h-12"><Barcode className="size-4" aria-hidden />{t.labels.button}</Link>
          <MainButton href="/articles/new" grad="from-violet-500 to-purple-700" icon={Plus}>{a.newProduct}</MainButton>
        </>}
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ColorTile icon={Package} grad="from-violet-500 to-purple-700" label={a.total} value={String(all.total)} href="/articles" />
        <ColorTile icon={Star} grad="from-amber-400 to-orange-500" label={a.favs} value={String(favs.total)} href="/articles?fav=1" />
        <ColorTile icon={AlertTriangle} grad="from-rose-500 to-red-700" label={a.lowStock} value={String(st.alertCount + st.outCount)} href="/stock?filter=alert" />
        <ColorTile icon={Tag} grad="from-blue-500 to-indigo-700" label={t.stock.valueRetail} value={formatMoney(st.valueRetail, lang)} href="/stock" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form className="flex min-w-0 flex-[1_1_320px] gap-2" role="search">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={q} placeholder={a.search} aria-label={a.search} autoFocus className="input h-12 ps-11" />
          </div>
          {fav && <input type="hidden" name="fav" value="1" />}
          <button className="btn h-12 px-5">{a.searchBtn}</button>
        </form>
        <nav className="flex gap-2">
          <Pill href={qs({})} on={!fav} active={purple}>{a.all}</Pill>
          <Pill href={qs({ fav: "1" })} on={fav} active={purple}><Star className="size-4" aria-hidden />{a.favs}</Pill>
        </nav>
      </div>

      <section className="card overflow-hidden">
        {items.length === 0 ? (
          <p className="px-6 py-14 text-center text-slate-500">{q || fav ? a.noResult : a.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">{a.col.name}</th>
                  <th className="hidden px-4 py-3 text-start font-semibold md:table-cell">{a.col.family}</th>
                  <th className="px-4 py-3 text-end font-semibold">{a.col.sellingPrice}</th>
                  <th className="px-4 py-3 text-end font-semibold">{a.col.stock}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => {
                  const out = p.stockManagementEnabled && p.quantity <= 0;
                  const low = p.stockManagementEnabled && !out && p.quantity <= p.alertQuantity;
                  const name = (
                    <span className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-violet-100 font-bold text-violet-700">{p.name.trim().charAt(0).toUpperCase()}</span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-semibold">{p.isFavorite && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label={a.col.fav} />}<span className="truncate">{p.name}</span></span>
                        <span className="block text-xs text-slate-500">{p.reference}</span>
                      </span>
                    </span>
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">{manage ? <Link href={`/articles/${p.id}`} className="block hover:text-violet-700">{name}</Link> : name}</td>
                      <td className="hidden px-4 py-2.5 md:table-cell">{p.family && <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{p.family}</span>}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-end text-base font-bold tabular-nums">{formatMoney(p.sellingPrice, lang)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-end">
                        {p.stockManagementEnabled
                          ? <span className={`inline-block min-w-12 rounded-full px-2.5 py-1 text-center text-sm font-bold tabular-nums ${out ? "bg-red-100 text-red-700" : low ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-700"}`} title={low || out ? a.alert : undefined}>{p.quantity}</span>
                          : <span className="text-xs text-slate-400">{a.noStock}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
          <span>{fmt(a.count, { n: String(total) })} · {fmt(a.pageOf, { p: String(page), n: String(pages) })}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link className="btn h-9" href={qs({ ...(fav && { fav: "1" }), page: String(page - 1) })}>{a.prev}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{a.prev}</span>}
            {page < pages ? <Link className="btn h-9" href={qs({ ...(fav && { fav: "1" }), page: String(page + 1) })}>{a.next}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{a.next}</span>}
          </div>
        </div>
      </section>
    </main>
  );
}
