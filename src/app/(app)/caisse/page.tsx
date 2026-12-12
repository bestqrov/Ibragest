import { getDict } from "@/i18n/server";
import { can, requireSession } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listFamilies } from "@/lib/products";
import { listHeld, openSaleForEdit, posCatalog } from "@/lib/sales";
import { getSettings } from "@/lib/settings";
import { Pos } from "./Pos";

export default async function CaissePage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await requireSession();
  const { edit } = await searchParams;
  const withCost = can(user, "viewPurchasePrices");
  const [{ lang, t }, catalog, clients, settings, families, held, initialEdit, suppliers] = await Promise.all([
    getDict(), posCatalog({}, withCost), partyOptions("client"), getSettings(), listFamilies(), listHeld(),
    edit && user.permissions.cancelSales ? openSaleForEdit(edit, withCost) : null,
    user.permissions.manageProducts ? partyOptions("supplier") : [],
  ]);
  return (
    <Pos key={`${lang}-${initialEdit?.id ?? ""}`} initialEdit={initialEdit} t={t} lang={lang} initialCatalog={catalog} clients={clients} families={families} suppliers={suppliers.map(({ id, name }) => ({ id, name }))} initialHeld={held}
      canEditPrice={user.permissions.editPrice} canDiscount={user.permissions.giveDiscount} canReturn={user.permissions.makeReturn} canEditProduct={user.permissions.manageProducts} canEditStock={user.permissions.manageStock} canClients={user.permissions.manageClients} canSales={user.permissions.viewSales} canAddProduct={user.permissions.manageProducts} showCost={withCost}
      autoPrint={settings.autoPrintTicket} defaultSearch={settings.defaultSearch} userName={user.fullName || user.username} />
  );
}
