import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { getSettings } from "@/lib/settings";
import { orderForReception } from "@/lib/supplierOrders";
import { PurchaseForm } from "../../../PurchaseForm";

export default async function EditSupplierOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("managePurchases");
  const { id } = await params;
  const [{ lang, t }, suppliers, settings, o] = await Promise.all([getDict(), partyOptions("supplier"), getSettings(), orderForReception(id)]);
  if (!o) redirect(`/achats/commandes/${id}`); // réceptionnée ou annulée : plus modifiable
  const d = new Date(o.date);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Pencil} grad="from-violet-500 to-purple-700" title={`${t.purchases.editingOrder} ${o.number}`} sub={t.purchases.editOrderSub}>
        <Link href={`/achats/commandes/${o.id}`} className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.common.cancel}</Link>
      </PageHead>
      <PurchaseForm t={t} lang={lang} suppliers={suppliers} today={todayStr()} defaultVat={settings.vatRate} mode="order"
        init={{ orderId: o.id, orderNumber: o.number, supplierId: o.supplierId, vatRate: o.vatRate, lines: o.lines, orderEdit: { date: day, note: o.note } }} />
    </main>
  );
}
