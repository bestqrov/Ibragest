import { requirePermission } from "@/lib/auth";
import { getDict } from "@/i18n/server";
import { unbilledSales } from "@/lib/invoices";
import { partyOptions } from "@/lib/parties";
import { todayStr } from "@/components/ui";
import { InvoiceForm } from "./InvoiceForm";
import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import { ListHead } from "@/components/PageHead";
import { getSettings } from "@/lib/settings";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requirePermission("viewSales");
  const { client } = await searchParams;
  const [{ lang, t }, clients, settings] = await Promise.all([getDict(), partyOptions("client"), getSettings()]);
  const clientId = clients.some((c) => c.id === client) ? client! : "";
  const bons = clientId ? await unbilledSales(clientId) : [];
  return (
    <main className="flex min-h-[calc(100dvh-4rem)] flex-col gap-3 bg-slate-100 p-3 lg:p-5">
      <ListHead icon={FileText} grad="from-indigo-500 to-blue-800" title="Créer une facture" sub="Client enregistré (ses bons) ou client libre, avec articles ajoutés.">
        <Link href="/factures" className="btn h-10 text-sm"><ArrowLeft className="size-4" aria-hidden />Liste des factures</Link>
      </ListHead>
      <InvoiceForm vatRate={settings.vatRate} t={t} lang={lang} clients={clients} initialClient={clientId} initialBons={bons} today={todayStr()} />
    </main>
  );
}
