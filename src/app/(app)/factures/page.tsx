import { FileText, Plus, Printer } from "lucide-react";
import Link from "next/link";
import { dateFmt, Pager } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { listInvoices } from "@/lib/invoices";
import { formatMoney } from "@/lib/money";
import { getParty } from "@/lib/parties";

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ client?: string; page?: string }> }) {
  await requirePermission("viewSales");
  const sp = await searchParams;
  const [{ lang, t }, r, client] = await Promise.all([
    getDict(), listInvoices({ clientId: sp.client, page: Number(sp.page) || 1 }), sp.client ? getParty("client", sp.client) : null,
  ]);
  const m = (v: number) => formatMoney(v, lang);
  return (
    <main className="flex flex-col gap-4 p-5 lg:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <FileText className="size-7 text-blue-600" aria-hidden />
        <h1 className="text-2xl font-bold">Factures{client ? ` — ${client.name}` : ""}</h1>
        {client && <Link href="/factures" className="btn h-9 text-sm">Tous les clients</Link>}
        <Link href={`/factures/new${client ? `?client=${client.id}` : ""}`} className="btn btn-primary ms-auto h-10"><Plus className="size-4" aria-hidden />Créer une facture</Link>
      </div>
      <section className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr><th className="px-4 py-3 text-start">N°</th><th className="px-4 py-3 text-start">{t.common.date}</th><th className="px-4 py-3 text-start">Client</th><th className="px-4 py-3 text-start">Bons</th><th className="px-4 py-3 text-end">{t.common.total}</th><th /></tr>
          </thead>
          <tbody>
            {!r.rows.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">Aucune facture.</td></tr>}
            {r.rows.map((x) => (
              <tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-2.5 font-semibold">{x.number}</td>
                <td className="px-4 py-2.5">{dateFmt(x.date, lang)}</td>
                <td className="px-4 py-2.5">{x.clientName}</td>
                <td className="max-w-64 truncate px-4 py-2.5 text-slate-500" title={x.bons.join(", ")}>{x.bons.join(", ") || "—"}</td>
                <td className="px-4 py-2.5 text-end font-semibold tabular-nums">{m(x.total)}</td>
                <td className="px-4 py-2 text-end"><a href={`/imprimer-facture/${x.id}`} target="_blank" className="btn h-9 text-sm"><Printer className="size-4" aria-hidden />Imprimer</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <Pager t={t} page={r.page} pages={r.pages} total={r.total} href={(p) => `/factures?${new URLSearchParams({ ...(sp.client ? { client: sp.client } : {}), page: String(p) })}`} />
    </main>
  );
}
