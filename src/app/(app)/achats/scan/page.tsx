import { ArrowLeft, ScanLine } from "lucide-react";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { listPendingScans } from "@/lib/scans";
import { PendingScans } from "./PendingScans";
import { ScanCapture } from "./ScanCapture";

export default async function ScanPage() {
  await requirePermission("managePurchases");
  const [{ lang, t }, pending] = await Promise.all([getDict(), listPendingScans()]);
  const s = t.purchases.scan;
  return (
    <main className="flex flex-col gap-5 p-4 lg:p-8">
      <PageHead icon={ScanLine} grad="from-indigo-500 to-blue-700" title={s.title} sub={s.sub}>
        <Link href="/achats" className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{s.back}</Link>
      </PageHead>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <ScanCapture t={t} />
        <PendingScans t={t} lang={lang} rows={pending} />
      </div>
    </main>
  );
}
