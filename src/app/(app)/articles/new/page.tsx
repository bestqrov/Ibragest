import { ArrowLeft, PackagePlus } from "lucide-react";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listPriceTypes } from "@/lib/priceTypes";
import { listFamilies } from "@/lib/products";
import { ProductForm } from "../ProductForm";

export default async function NewProductPage() {
  await requirePermission("manageProducts");
  const [{ t }, families, suppliers, priceTypes] = await Promise.all([getDict(), listFamilies(), partyOptions("supplier"), listPriceTypes()]);
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={PackagePlus} grad="from-violet-500 to-purple-700" title={t.articles.newProduct} sub={t.articles.newSub}>
        <Link href="/articles" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.articles.back}</Link>
      </PageHead>
      <ProductForm t={t} product={null} families={families} suppliers={suppliers} priceTypes={priceTypes} saved={false} />
    </main>
  );
}
