import { ArrowLeft, ClipboardList } from "lucide-react";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { getSettings } from "@/lib/settings";
import { PurchaseForm } from "../../PurchaseForm";

export default async function NewSupplierOrderPage({ searchParams }: { searchParams: Promise<{ supplier?: string }> }) {
  await requirePermission("managePurchases");
  const { supplier } = await searchParams;
  const [{ lang, t }, suppliers, settings] = await Promise.all([getDict(), partyOptions("supplier"), getSettings()]);
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={ClipboardList} grad="from-violet-500 to-purple-700" title={t.purchases.newOrder} sub={t.purchases.newOrderSub}>
        <Link href="/achats/commandes" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.purchases.backOrders}</Link>
      </PageHead>
      <PurchaseForm t={t} lang={lang} suppliers={suppliers} today={todayStr()} defaultVat={settings.vatRate} mode="order" supplier={suppliers.find((s) => s.id === supplier)?.id} />
    </main>
  );
}
