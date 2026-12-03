import Link from "next/link";
import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getSettings, printerFor } from "@/lib/settings";
import { Labels } from "./Labels";

export default async function LabelsPage() {
  await requirePermission("manageProducts");
  const [{ lang, t }, s] = await Promise.all([getDict(), getSettings()]);
  return (
    <>
      <div className="print:hidden">
        <Topbar title={t.labels.title}><Link href="/articles" className="text-sm text-brand-700 hover:underline">{t.modules.articles}</Link></Topbar>
      </div>
      <main className="p-5 lg:p-7 print:p-0"><Labels t={t} lang={lang} roll={printerFor(s, "etiquette").paper === "rouleau"} /></main>
    </>
  );
}
