import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { purchaseForEdit } from "@/lib/purchases";
import { getSettings } from "@/lib/settings";
import { PurchaseForm } from "../../PurchaseForm";

export default async function EditPurchasePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("admin");
  const { id } = await params;
  const [{ lang, t }, suppliers, settings, p] = await Promise.all([getDict(), partyOptions("supplier"), getSettings(), purchaseForEdit(id)]);
  if (!p) notFound();
  const d = new Date(p.date);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Pencil} grad="from-indigo-500 to-blue-700" title={`${t.purchases.editing} ${p.number}`} sub={t.purchases.editSub}>
        <Link href={`/achats/${p.id}`} className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.common.cancel}</Link>
      </PageHead>
      <PurchaseForm t={t} lang={lang} suppliers={suppliers} today={todayStr()} defaultVat={settings.vatRate}
        init={{ orderId: "", orderNumber: "", supplierId: p.supplierId ?? "", vatRate: p.vatRate, lines: p.lines,
          edit: { id: p.id, number: p.number, supplierInvoice: p.supplierInvoice, date: day, note: p.note, paid: p.paid, stamp: p.stamp, payMethod: p.payMethod } }} />
    </main>
  );
}
