import { ArrowLeft, Package } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/PageHead";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { listPriceTypes } from "@/lib/priceTypes";
import { getProduct, listFamilies } from "@/lib/products";
import { ProductForm } from "../ProductForm";

export default async function EditProductPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }>;
}) {
  await requirePermission("manageProducts");
  const { id } = await params;
  const { saved } = await searchParams;
  const [{ t }, product, families, suppliers, priceTypes] = await Promise.all([getDict(), getProduct(id), listFamilies(), partyOptions("supplier"), listPriceTypes()]);
  if (!product) notFound();
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={Package} grad="from-violet-500 to-purple-700" title={product.name} sub={`${t.articles.editProduct} · ${product.reference}`}>
        <Link href="/articles" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.articles.back}</Link>
      </PageHead>
      <ProductForm key={id + (saved ?? "")} t={t} product={product} families={families} suppliers={suppliers} priceTypes={priceTypes} saved={saved === "1"} />
    </main>
  );
}
