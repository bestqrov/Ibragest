import { ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { InventoryForm } from "../InventoryForm";

export default async function NewInventoryPage() {
  await requirePermission("manageStock");
  const { lang, t } = await getDict();
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={ClipboardCheck} grad="from-amber-400 to-amber-700" title={t.inventory.new} sub={t.inventory.sub}>
        <Link href="/inventaire" className="btn h-12">{t.inventory.back}</Link>
      </PageHead>
      <InventoryForm t={t} lang={lang} inv={null} />
    </main>
  );
}
