import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { PurchaseForm } from "../PurchaseForm";

export default async function NewPurchasePage() {
  await requirePermission("managePurchases");
  const [{ lang, t }, suppliers] = await Promise.all([getDict(), partyOptions("supplier")]);
  return (
    <>
      <Topbar title={t.purchases.new} lang={lang} t={t}><Link href="/achats" className="text-sm text-brand-700 hover:underline">{t.purchases.title}</Link></Topbar>
      <main className="p-5 lg:p-7"><PurchaseForm t={t} lang={lang} suppliers={suppliers} today={todayStr()} /></main>
    </>
  );
}
