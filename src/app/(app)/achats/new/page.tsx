import { ArrowLeft, Truck } from "lucide-react";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { getSettings } from "@/lib/settings";
import { orderForReception } from "@/lib/supplierOrders";
import { PurchaseForm } from "../PurchaseForm";

export default async function NewPurchasePage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  await requirePermission("managePurchases");
  const { order } = await searchParams;
  const o = order ? await orderForReception(order) : null;
  const [{ lang, t }, suppliers, settings] = await Promise.all([getDict(), partyOptions("supplier"), getSettings()]);
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Truck} grad="from-indigo-500 to-blue-700" title={t.purchases.new} sub={t.purchases.newSub}>
        <Link href="/achats" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.purchases.back}</Link>
      </PageHead>
      <PurchaseForm t={t} lang={lang} suppliers={suppliers} today={todayStr()} defaultVat={settings.vatRate}
        init={o && { orderId: o.id, orderNumber: o.number, supplierId: o.supplierId, vatRate: o.vatRate, lines: o.lines }} />
    </main>
  );
}
