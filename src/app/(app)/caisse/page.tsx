import { getDict } from "@/i18n/server";
import { can, requireSession } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listFamilies } from "@/lib/products";
import { listHeld, posCatalog } from "@/lib/sales";
import { getSettings } from "@/lib/settings";
import { Pos } from "./Pos";

export default async function CaissePage() {
  const user = await requireSession();
  const withCost = can(user, "viewPurchasePrices");
  const [{ lang, t }, catalog, clients, settings, families, held] = await Promise.all([
    getDict(), posCatalog({}, withCost), partyOptions("client"), getSettings(), listFamilies(), listHeld(),
  ]);
  return (
    <Pos key={lang} t={t} lang={lang} initialCatalog={catalog} clients={clients} families={families} initialHeld={held}
      canEditPrice={user.permissions.editPrice} canDiscount={user.permissions.giveDiscount} canReturn={user.permissions.makeReturn} canEditProduct={user.permissions.manageProducts} canEditStock={user.permissions.manageStock} canClients={user.permissions.manageClients} canSales={user.permissions.viewSales} canAddProduct={user.permissions.manageProducts} showCost={withCost}
      autoPrint={settings.autoPrintTicket} defaultSearch={settings.defaultSearch} userName={user.fullName || user.username} />
  );
}
