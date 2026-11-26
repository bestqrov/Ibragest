import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

export default async function SettingsPage() {
  await requirePermission("admin");
  const [{ lang, t }, s] = await Promise.all([getDict(), getSettings()]);
  return (
    <>
      <Topbar title={t.settings.title} lang={lang} t={t} />
      <main className="p-5 lg:p-7"><SettingsForm t={t} s={s} /></main>
    </>
  );
}
