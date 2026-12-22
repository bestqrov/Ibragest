import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listPriceTypes } from "@/lib/priceTypes";
import { listFamilies } from "@/lib/products";
import { NewProductForm } from "../NewProductForm";

export default async function NewProductPage() {
  await requirePermission("manageProducts");
  const [{ t }, families, suppliers, priceTypes] = await Promise.all([getDict(), listFamilies(), partyOptions("supplier"), listPriceTypes()]);
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 p-3 sm:p-5 lg:p-8">
      <NewProductForm t={t} product={null} families={families} suppliers={suppliers} priceTypes={priceTypes} saved={false} />
    </main>
  );
}
