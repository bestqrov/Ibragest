import { TablePrintStyle } from "@/components/TablePrintStyle";
import { AlertTriangle, Barcode, FileUp, LayoutGrid, List, Package, Plus, Search, Star, Tag } from "lucide-react";
import Link from "next/link";
import { ColorTile, MainButton, PageHead, Pill } from "@/components/PageHead";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { fmt } from "@/i18n/dictionaries";
import { listFamilies, listProducts } from "@/lib/products";
import { stockOverview } from "@/lib/stockOps";
import { formatMoney } from "@/lib/money";
import { PrintButton, RowActions } from "./_list/RowActions";

type SP = { q?: string; by?: string; fav?: string; stock?: string; family?: string; view?: string; page?: string; print?: string };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const q = sp.q ?? "";
  const by = sp.by === "barcode" || sp.by === "reference" ? sp.by : "name";
  const fav = sp.fav === "1";
  const stock = sp.stock === "available" || sp.stock === "out" ? sp.stock : "";
  const family = sp.family ?? "";
  const gallery = sp.view === "fiches";
  const printing = sp.print === "1";
  const { lang, t } = await getDict();
  const a = t.articles;
  const m = (v: number) => formatMoney(v, lang);
  const manage = user.permissions.manageProducts || user.role === "admin";
  const [{ items, total, page, pages }, all, favs, st, families] = await Promise.all([
    listProducts({ q, by, fav, stock, family, page: Number(sp.page) || 1, all: printing, images: gallery }),
    listProducts({ page: 1 }), listProducts({ fav: true, page: 1 }), stockOverview({ page: 1 }), listFamilies(),
  ]);
  const keep = { q, by: by === "name" ? "" : by, fav: fav ? "1" : "", stock, family, view: gallery ? "fiches" : "" };
  const qs = (p: Partial<Record<keyof SP, string>>) =>
    `/articles?${new URLSearchParams(Object.entries({ ...keep, ...p }).filter(([, v]) => v) as [string, string][])}`;
  const purple = "border-violet-600 bg-violet-600 text-white";
  const val = (qty: number, price: number) => m(Math.round(qty * price));
  const labels = { edit: a.edit, del: a.del, confirm: a.confirmDelete, used: a.usedAsComponent };
  const th = "px-3 py-3 font-semibold";

  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <TablePrintStyle />
      <div className="print:hidden"><PageHead icon={Package} grad="from-violet-500 to-purple-700" title={t.modules.articles} sub={a.subtitle}>
        <PrintButton label={a.print} href={qs({ print: "1" })} />
        {manage && <>
          <Link href="/import?type=products" className="btn h-12"><FileUp className="size-4" aria-hidden />{t.importer.button}</Link>
          <Link href="/etiquettes" className="btn h-12"><Barcode className="size-4" aria-hidden />{t.labels.button}</Link>
          <MainButton href="/articles/new" grad="from-violet-500 to-purple-700" icon={Plus}>{a.newProduct}</MainButton>
        </>}
      </PageHead></div>
      {printing && <PrintButton label={a.print} auto />}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
        <ColorTile icon={Package} grad="from-violet-500 to-purple-700" label={a.total} value={String(all.total)} href="/articles" />
        <ColorTile icon={Star} grad="from-amber-400 to-orange-500" label={a.favs} value={String(favs.total)} href="/articles?fav=1" />
        <ColorTile icon={AlertTriangle} grad="from-rose-500 to-red-700" label={a.lowStock} value={String(st.alertCount + st.outCount)} href="/stock?filter=alert" />
        <ColorTile icon={Tag} grad="from-blue-500 to-indigo-700" label={t.stock.valueRetail} value={m(st.valueRetail)} href="/stock" />
      </div>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <nav className="flex gap-1 rounded-xl bg-slate-100 p-1" aria-label={a.viewList}>
          <Link href={qs({ view: "" })} className={`flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${!gallery ? "bg-white text-violet-700 shadow" : "text-slate-600"}`}><List className="size-4" aria-hidden />{a.viewList}</Link>
          <Link href={qs({ view: "fiches" })} className={`flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${gallery ? "bg-white text-violet-700 shadow" : "text-slate-600"}`}><LayoutGrid className="size-4" aria-hidden />{a.viewGallery}</Link>
        </nav>
        <form className="flex min-w-0 flex-[1_1_640px] flex-wrap gap-2" role="search">
          {gallery && <input type="hidden" name="view" value="fiches" />}
          {fav && <input type="hidden" name="fav" value="1" />}
          <select name="stock" defaultValue={stock} aria-label={a.stockAvailable} className="input h-9 w-auto text-sm">
            <option value="">{a.stockAll}</option><option value="available">{a.stockAvailable}</option><option value="out">{a.stockOut}</option>
          </select>
          <select name="family" defaultValue={family} aria-label={a.col.family} className="input h-9 w-auto text-sm max-w-56">
            <option value="">{a.noFamily}</option>{families.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select name="by" defaultValue={by} aria-label={a.searchBtn} className="input h-9 w-auto text-sm">
            {(["name", "barcode", "reference"] as const).map((k) => <option key={k} value={k}>{a.by[k]}</option>)}
          </select>
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={q} placeholder={a.search} aria-label={a.search} autoFocus className="input h-9 ps-8 text-sm" />
          </div>
          <button className="btn btn-primary h-9 px-4">{a.searchBtn}</button>
        </form>
        <nav className="flex gap-2">
          <Pill href={qs({ fav: "" })} on={!fav} active={purple}>{a.all}</Pill>
          <Pill href={qs({ fav: "1" })} on={fav} active={purple}><Star className="size-4" aria-hidden />{a.favs}</Pill>
        </nav>
      </div>

      <section className="card overflow-hidden">
        {items.length === 0 ? (
          <p className="px-6 py-14 text-center text-slate-500">{q || fav || stock || family ? a.noResult : a.empty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {gallery ? <>
                    <th className={`${th} text-start`}>{a.col.image}</th><th className={`${th} text-start`}>{a.col.family}</th>
                    <th className={`${th} text-start`}>{a.col.reference}</th><th className={`${th} text-start`}>{a.col.name}</th>
                  </> : <>
                    <th className={`${th} text-start`}>{a.col.reference}</th><th className={`${th} text-start`}>{a.col.barcode}</th>
                    <th className={`${th} text-start`}>{a.col.name}</th><th className={`${th} text-start`}>{a.col.location}</th>
                  </>}
                  <th className={`${th} text-end`}>{a.col.stock}</th>
                  <th className={`${th} text-end`}>{a.col.purchasePrice}</th><th className={`${th} text-end`}>{a.col.valueBuy}</th>
                  <th className={`${th} text-end`}>{a.col.sellingPrice}</th><th className={`${th} text-end`}>{a.col.valueSell}</th>
                  {manage && <th className={`${th} text-end print:hidden`}>{a.col.actions}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => {
                  const out = p.stockManagementEnabled && p.quantity <= 0;
                  const low = p.stockManagementEnabled && !out && p.quantity <= p.alertQuantity;
                  const name = (
                    <span className="flex items-center gap-1.5 font-semibold">
                      {p.isFavorite && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label={a.col.fav} />}
                      {manage ? <Link href={`/articles/${p.id}`} className="hover:text-violet-700">{p.name}</Link> : p.name}
                    </span>
                  );
                  const qtyCell = p.stockManagementEnabled
                    ? <span className={`inline-block min-w-12 rounded-full px-2.5 py-1 text-center text-sm font-bold tabular-nums ${out ? "bg-red-100 text-red-700" : low ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-700"}`} title={low || out ? a.alert : undefined}>{p.quantity}</span>
                    : <span className="text-xs text-slate-400">{a.noStock}</span>;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      {gallery ? <>
                        <td className="px-3 py-2">
                          {p.image
                            ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" className="size-14 rounded-lg object-contain" />
                            : <span className="grid size-14 place-items-center rounded-lg bg-violet-100 text-lg font-bold text-violet-700">{p.name.trim().charAt(0).toUpperCase()}</span>}
                        </td>
                        <td className="px-3 py-2">{p.family && <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{p.family}</span>}</td>
                        <td className="px-3 py-2 text-slate-600" dir="ltr">{p.reference}</td>
                        <td className="px-3 py-2">{name}</td>
                      </> : <>
                        <td className="px-3 py-2 text-slate-600" dir="ltr">{p.reference}</td>
                        <td className="px-3 py-2 text-slate-600" dir="ltr">{p.barcode}</td>
                        <td className="px-3 py-2">{name}</td>
                        <td className="px-3 py-2 text-slate-600">{p.location}</td>
                      </>}
                      <td className="whitespace-nowrap px-3 py-2 text-end">{qtyCell}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums">{m(p.purchasePrice)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums text-slate-600">{p.stockManagementEnabled ? val(p.quantity, p.purchasePrice) : "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-bold tabular-nums">{m(p.sellingPrice)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular-nums text-slate-600">{p.stockManagementEnabled ? val(p.quantity, p.sellingPrice) : "—"}</td>
                      {manage && <td className="px-3 py-2 print:hidden"><RowActions id={p.id} labels={labels} /></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 print:hidden">
          <span>{fmt(a.count, { n: String(total) })} · {fmt(a.pageOf, { p: String(page), n: String(pages) })}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link className="btn h-9" href={qs({ page: String(page - 1) })}>{a.prev}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{a.prev}</span>}
            {page < pages ? <Link className="btn h-9" href={qs({ page: String(page + 1) })}>{a.next}</Link> : <span className="btn h-9 opacity-50" aria-disabled>{a.next}</span>}
          </div>
        </div>
      </section>
    </main>
  );
}
