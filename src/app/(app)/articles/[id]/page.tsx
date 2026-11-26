import Link from "next/link";
import { notFound } from "next/navigation";
import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getProduct, listFamilies } from "@/lib/products";
import { ProductForm } from "../ProductForm";

export default async function EditProductPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }>;
}) {
  await requirePermission("manageProducts");
  const { id } = await params;
  const { saved } = await searchParams;
  const [{ lang, t }, product, families] = await Promise.all([getDict(), getProduct(id), listFamilies()]);
  if (!product) notFound();
  return (
    <>
      <Topbar title={`${t.articles.editProduct} — ${product.name}`} lang={lang} t={t}>
        <Link href="/articles" className="text-sm text-brand-700 hover:underline">{t.articles.back}</Link>
      </Topbar>
      <main className="p-5 lg:p-7"><ProductForm key={id + (saved ?? "")} t={t} product={product} families={families} saved={saved === "1"} /></main>
    </>
  );
}
