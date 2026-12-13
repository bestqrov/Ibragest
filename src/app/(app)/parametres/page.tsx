import { Settings } from "lucide-react";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { aiKeyInfo } from "@/lib/aiKey";
import { listBackups } from "@/lib/backup";
import { listPriceTypes } from "@/lib/priceTypes";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePermission("admin");
  const [{ lang, t }, s, backups, priceTypes, aiKey, { tab }] = await Promise.all([getDict(), getSettings(), listBackups(), listPriceTypes(), aiKeyInfo(), searchParams]);
  return (
    <main className="flex flex-col gap-6 p-5 lg:p-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t.settings.title}</h1>
          <p className="mt-1 text-lg text-slate-500">{t.settings.subtitle}</p>
        </div>
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-600"><Settings className="size-8" aria-hidden /></span>
      </header>
      <SettingsForm t={t} s={s} lang={lang} backups={backups} priceTypes={priceTypes} aiKey={aiKey} startTab={tab === "ai" ? "ai" : "company"} />
    </main>
  );
}
