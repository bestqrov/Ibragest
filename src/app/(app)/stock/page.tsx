import { ClipboardCheck, ArrowDownToLine, ArrowUpFromLine, History, Search, Warehouse } from "lucide-react";
import Link from "next/link";
import { CameraSearch } from "@/components/CameraScan";
import { Pager, qsBuilder } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { can, requireSession } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listMovements, stockOverview } from "@/lib/stockOps";
import { listFamilies, listProducts } from "@/lib/products";
import { TablePrintStyle } from "@/components/TablePrintStyle";
import { PrintButton } from "../articles/_list/RowActions";
import { MovementsTable } from "../_stock/views";

type SP = { q?: string; by?: string; filter?: string; family?: string; view?: string; type?: string; page?: string; print?: string };

export default async function StockPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireSession();
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const s = t.stock;
  const m = (v: number) => formatMoney(v, lang);
  const showCost = can(user, "viewPurchasePrices");
  const manage = can(user, "manageStock");
  const moves = sp.view === "moves";
  const a = t.articles;
  const editProducts = user.permissions.manageProducts || user.role === "admin";

  return (
    <main className="flex flex-col gap-4 p-3 lg:p-5 print:gap-1 print:p-0">
      <TablePrintStyle />
      {/* En-tête */}
      <header className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-amber-400 to-amber-600 text-white shadow-md"><Warehouse className="size-8" aria-hidden /></span>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{s.title}</h1>
            <p className="mt-1 text-slate-500">{s.subtitle}</p>
          </div>
        </div>
        {manage && (
          <div className="flex flex-wrap gap-2">
            <Link href="/entree-stock" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-teal-400 to-teal-600 px-5 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              <ArrowDownToLine className="size-5" aria-hidden />{s.entry}
            </Link>
            <Link href="/sortie-stock" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-rose-400 to-red-600 px-5 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              <ArrowUpFromLine className="size-5" aria-hidden />{s.exit}
            </Link>
            <Link href="/inventaire" className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-700 px-5 font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              <ClipboardCheck className="size-5" aria-hidden />{t.inventory.title}
            </Link>
          </div>
        )}
      </header>

      <section className="card overflow-hidden print:border-0 print:shadow-none">
        {/* Onglets */}
        <nav className="grid grid-cols-2 border-b border-slate-200 print:hidden">
          {[{ on: !moves, href: "/stock", icon: Warehouse, label: s.title }, { on: moves, href: "/stock?view=moves", icon: History, label: s.movements }].map((x) => (
            <Link key={x.href} href={x.href} aria-current={x.on ? "page" : undefined}
              className={`flex items-center justify-center gap-2 border-b-[3px] px-3 py-4 font-semibold transition ${x.on ? "border-brand-600 bg-brand-50/70 text-brand-700" : "border-transparent text-slate-600 hover:bg-slate-50"}`}>
              <x.icon className="size-5" aria-hidden />{x.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-col gap-3 p-3 sm:p-4 print:p-0">
          {moves ? await (async () => {
            const r = await listMovements({ type: sp.type, page: Number(sp.page) || 1 });
            const types = [["", s.allTypes], ...(["sale", "purchase", "entry", "exit"] as const).map((k) => [k, s.types[k]])];
            return (
              <>
                <div className="flex flex-wrap gap-2">
                  {types.map(([k, label]) => (
                    <Link key={k} href={k ? `/stock?view=moves&type=${k}` : "/stock?view=moves"}
                      className={`h-9 rounded-full border px-4 text-sm font-medium leading-9 transition ${(sp.type ?? "") === k ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{label}</Link>
                  ))}
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <MovementsTable t={t} lang={lang} rows={r.rows} />
                  <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ view: "moves", type: sp.type })} />
                </div>
              </>
            );
          })() : await (async () => {
            // Comme la liste de stock de Gesfots : filtres en haut, tableau simple, valeurs d'achat et de vente par ligne.
            const q = sp.q ?? "";
            const by = sp.by === "barcode" || sp.by === "reference" ? sp.by : "name";
            // Par défaut « Stock disponible », comme Gesfots (filter=all pour tout voir).
            const f0 = sp.filter ?? "available";
            const stock = f0 === "available" || f0 === "out" || f0 === "alert" ? f0 : "";
            const family = sp.family ?? "";
            const printing = sp.print === "1";
            const [r, sum, families] = await Promise.all([
              listProducts({ q, by, stock, family, page: Number(sp.page) || 1, all: printing }), stockOverview({ page: 1 }), listFamilies(),
            ]);
            const keep = { q, by: by === "name" ? "" : by, filter: stock || "all", family };
            const qs = (p: Record<string, string>) => `/stock?${new URLSearchParams(Object.entries({ ...keep, ...p }).filter(([, v]) => v))}`;
            const val = (qty: number, price: number) => m(Math.round(Math.max(0, qty) * price));
            const th = "whitespace-nowrap px-3 py-2.5 font-bold";
            return (
              <>
                {printing && <PrintButton label={a.print} auto />}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm print:hidden">
                  {showCost && <span>{s.valueCost} : <b className="tabular-nums">{m(sum.valueCost)}</b></span>}
                  <span>{s.valueRetail} : <b className="tabular-nums">{m(sum.valueRetail)}</b></span>
                  <Link href={qs({ filter: "alert", page: "" })} className="text-amber-700 hover:underline">{s.alertCount} : <b>{sum.alertCount}</b></Link>
                  <Link href={qs({ filter: "out", page: "" })} className="text-red-700 hover:underline">{s.outCount} : <b>{sum.outCount}</b></Link>
                </div>
                <form className="flex flex-wrap items-center gap-2 print:hidden" role="search">
                  <select name="filter" defaultValue={stock || "all"} aria-label={a.stockAvailable} className="input h-10 w-auto text-sm">
                    <option value="all">{s.filterAll}</option><option value="available">{a.stockAvailable}</option>
                    <option value="alert">{s.filterAlert}</option><option value="out">{s.filterOut}</option>
                  </select>
                  <select name="family" defaultValue={family} aria-label={a.col.family} className="input h-10 w-auto max-w-48 text-sm">
                    <option value="">{a.noFamily}</option>{families.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                  <div className="relative min-w-48 flex-1">
                    <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                    <input name="q" defaultValue={q} placeholder={a.search} aria-label={a.search} autoFocus className="input h-10 ps-8 text-sm" />
                  </div>
                  <select name="by" defaultValue={by} aria-label={a.searchBtn} className="input h-10 w-auto text-sm">
                    {(["name", "barcode", "reference"] as const).map((k) => <option key={k} value={k}>{a.by[k]}</option>)}
                  </select>
                  <CameraSearch />
            <button className="btn btn-primary h-10 px-4">{a.searchBtn}</button>
                  <PrintButton label={a.print} href={qs({ print: "1" })} />
                </form>
                <div className="overflow-hidden rounded-lg border border-slate-300">
                  <div className="max-h-[calc(100dvh-20rem)] min-h-64 overflow-auto print:max-h-none">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 z-10 bg-[#1fb5c9] text-white">
                        <tr>
                          <th className={`${th} text-start`}>{a.col.reference}</th><th className={`${th} text-start`}>{a.col.barcode}</th>
                          <th className={`${th} text-start`}>{a.col.name}</th><th className={`${th} text-start`}>{a.col.location}</th>
                          <th className={`${th} text-end`}>{a.col.stock}</th>
                          {showCost && <><th className={`${th} text-end`}>{a.col.purchasePrice}</th><th className={`${th} text-end`}>{a.col.valueBuy}</th></>}
                          <th className={`${th} text-end`}>{a.col.sellingPrice}</th><th className={`${th} text-end`}>{a.col.valueSell}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.items.length === 0 && <tr><td colSpan={9} className="px-4 py-14 text-center text-slate-500">{t.common.noResult}</td></tr>}
                        {r.items.map((p) => {
                          const tracked = p.stockManagementEnabled;
                          const tone = !tracked ? "text-slate-400" : p.quantity <= 0 ? "text-red-700" : p.quantity <= p.alertQuantity ? "text-amber-700" : "";
                          return (
                            <tr key={p.id} className="border-b border-slate-200 hover:bg-cyan-50">
                              <td className="px-3 py-1.5" dir="ltr">{p.reference}</td>
                              <td className="px-3 py-1.5" dir="ltr">{p.barcode}</td>
                              <td className="px-3 py-1.5">{editProducts ? <Link href={`/articles/${p.id}`} className="hover:text-cyan-700 hover:underline">{p.name}</Link> : p.name}</td>
                              <td className="px-3 py-1.5">{p.location}</td>
                              <td className={`whitespace-nowrap px-3 py-1.5 text-end font-semibold tabular-nums ${tone}`}>{tracked ? p.quantity.toFixed(2) : "—"}</td>
                              {showCost && <>
                                <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">{m(p.purchasePrice)}</td>
                                <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">{tracked ? val(p.quantity, p.purchasePrice) : "—"}</td>
                              </>}
                              <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">{m(p.sellingPrice)}</td>
                              <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">{tracked ? val(p.quantity, p.sellingPrice) : "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {!printing && <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={qsBuilder({ ...keep })} />}
                </div>
              </>
            );
          })()}
        </div>
      </section>
    </main>
  );
}

