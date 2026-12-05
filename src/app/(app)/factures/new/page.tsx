import { requirePermission } from "@/lib/auth";
import { getDict } from "@/i18n/server";
import { unbilledSales } from "@/lib/invoices";
import { partyOptions } from "@/lib/parties";
import { todayStr } from "@/components/ui";
import { InvoiceForm } from "./InvoiceForm";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requirePermission("viewSales");
  const { client } = await searchParams;
  const [{ lang, t }, clients] = await Promise.all([getDict(), partyOptions("client")]);
  const clientId = clients.some((c) => c.id === client) ? client! : "";
  const bons = clientId ? await unbilledSales(clientId) : [];
  return (
    <main className="flex flex-col gap-4 p-5 lg:p-8">
      <h1 className="text-2xl font-bold">Créer une facture</h1>
      <InvoiceForm t={t} lang={lang} clients={clients} initialClient={clientId} initialBons={bons} today={todayStr()} />
    </main>
  );
}
