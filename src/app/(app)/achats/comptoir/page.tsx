import { getDict } from "@/i18n/server";
import { can, requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listFamilies } from "@/lib/products";
import { PurchasePos } from "./PurchasePos";

export default async function AchatComptoirPage() {
  const user = await requirePermission("managePurchases");
  const [{ lang, t }, suppliers, families] = await Promise.all([getDict(), partyOptions("supplier"), listFamilies()]);
  return <PurchasePos t={t} lang={lang} suppliers={suppliers} families={families}
    canAddProduct={user.permissions.manageProducts} showCost={can(user, "viewPurchasePrices")} />;
}
