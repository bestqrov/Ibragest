import { ArrowLeft, ScanLine } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { activeAiPublic } from "@/lib/aiKey";
import { can, requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listFamilies } from "@/lib/products";
import { getScan } from "@/lib/scans";
import { ScanReview } from "./ScanReview";

export default async function ScanReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("managePurchases");
  const { id } = await params;
  const [{ lang, t }, scan, suppliers, families, ai] = await Promise.all([getDict(), getScan(id), partyOptions("supplier"), listFamilies(), activeAiPublic()]);
  if (!scan) notFound();
  const s = t.purchases.scan;
  return (
    <main className="flex flex-col gap-4 p-4 lg:px-6 lg:py-5">
      <PageHead icon={ScanLine} grad="from-indigo-500 to-blue-700" title={s.reviewTitle} sub={s.reviewSub}>
        <Link href="/achats/scan" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.common.back}</Link>
      </PageHead>
      <ScanReview t={t} lang={lang} scan={scan} today={todayStr()} suppliers={suppliers.map(({ id, name, code }) => ({ id, name, code }))} families={families}
        isAdmin={user.role === "admin"} canAddProduct={can(user, "manageProducts")} showCost={can(user, "viewPurchasePrices")} ai={ai} />
    </main>
  );
}
