import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { PurchasePos } from "./PurchasePos";

export default async function AchatComptoirPage() {
  await requirePermission("managePurchases");
  const [{ lang, t }, suppliers] = await Promise.all([getDict(), partyOptions("supplier")]);
  return <PurchasePos t={t} lang={lang} suppliers={suppliers} />;
}
