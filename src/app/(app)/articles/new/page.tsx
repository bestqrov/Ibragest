import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { listFamilies } from "@/lib/products";
import { ProductForm } from "../ProductForm";

export default async function NewProductPage() {
  await requirePermission("manageProducts");
  const { lang, t } = await getDict();
  const families = await listFamilies();
  return (
    <>
      <Topbar title={t.articles.newProduct} lang={lang} t={t}>
        <Link href="/articles" className="text-sm text-brand-700 hover:underline">{t.articles.back}</Link>
      </Topbar>
      <main className="p-5 lg:p-7"><ProductForm t={t} product={null} families={families} saved={false} /></main>
    </>
  );
}
