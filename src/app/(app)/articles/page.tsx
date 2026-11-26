import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { fmt } from "@/i18n/dictionaries";
import { listProducts } from "@/lib/products";
import { formatMoney } from "@/lib/money";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ q?: string; fav?: string; page?: string }> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const q = sp.q ?? "";
  const fav = sp.fav === "1";
  const { lang, t } = await getDict();
  const a = t.articles;
  const { items, total, page, pages } = await listProducts({ q, fav, page: Number(sp.page) || 1 });
  const qs = (p: number) => `?${new URLSearchParams({ ...(q && { q }), ...(fav && { fav: "1" }), page: String(p) })}`;

  return (
    <>
      <Topbar title={t.modules.articles} lang={lang} t={t}>
        {user.permissions.manageProducts && <Link href="/articles/new" className="btn btn-primary">+ {a.newProduct}</Link>}
      </Topbar>
      <main className="flex flex-col gap-4 p-5 lg:p-7">
        <form className="card flex flex-wrap items-center gap-3 p-3" role="search">
          <input name="q" defaultValue={q} placeholder={a.search} aria-label={a.search} className="input min-w-0 flex-[1_1_260px]" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="fav" value="1" defaultChecked={fav} className="size-4" /> {a.onlyFav}
          </label>
          <button className="btn">{a.searchBtn}</button>
        </form>

        <section className="card overflow-hidden">
          {items.length === 0 ? (
            <p className="px-6 py-14 text-center text-slate-500">{q || fav ? a.noResult : a.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    {[a.col.reference, a.col.name, a.col.family].map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>)}
                    <th className="px-4 py-3 text-end font-semibold">{a.col.sellingPrice}</th>
                    <th className="px-4 py-3 text-end font-semibold">{a.col.stock}</th>
                    <th className="px-4 py-3 text-center font-semibold">{a.col.fav}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => {
                    const low = p.stockManagementEnabled && p.quantity <= p.alertQuantity;
                    return (
                      <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">{p.reference}</td>
                        <td className="px-4 py-3 font-medium">{user.permissions.manageProducts ? <Link href={`/articles/${p.id}`} className="hover:text-brand-700 hover:underline">{p.name}</Link> : p.name}</td>
                        <td className="px-4 py-3">{p.family}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-end tabular-nums">{formatMoney(p.sellingPrice, lang)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-end tabular-nums">
                          {p.stockManagementEnabled ? (
                            <span className={low ? "rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900" : ""} title={low ? a.alert : undefined}>{p.quantity}</span>
                          ) : <span className="text-slate-500">{a.noStock}</span>}
                        </td>
                        <td className="px-4 py-3 text-center">{p.isFavorite ? <span aria-label={a.col.fav} className="text-amber-500">★</span> : ""}</td>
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
              {page > 1 ? <Link className="btn h-9" href={qs(page - 1)}>{a.prev}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{a.prev}</span>}
              {page < pages ? <Link className="btn h-9" href={qs(page + 1)}>{a.next}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{a.next}</span>}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
