import { TopNav } from "@/components/TopNav";
import { Footer } from "@/components/Footer";
import { pathAllowed, TOP_BAR, visibleModules } from "@/components/nav";
import { requireSession } from "@/lib/auth";
import { getDict } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { autoBackupIfDue } from "@/lib/backup";
import { activeInstall } from "@/lib/installs";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  if (!pathAllowed((await headers()).get("x-pathname") ?? "/", user.role, user.permissions)) redirect("/interdit");
  after(autoBackupIfDue); // sauvegarde automatique quotidienne, sans ralentir la page
  // activeInstall() vaut null sur le PC installé lui-même : l'avertissement n'apparaît que sur le site en ligne
  const [{ lang, t }, settings, installed] = await Promise.all([getDict(), getSettings(), activeInstall().catch(() => null)]);
  const allowed = new Set(visibleModules(user.role, user.permissions).flatMap((g) => g.items));
  const theme = (await cookies()).get("theme")?.value === "dark" ? "dark" : "light";
  const today = new Date().toLocaleDateString(lang === "ar" ? "ar-MA" : "fr-MA", { weekday: "long", day: "numeric", month: "long", year: "numeric", numberingSystem: "latn", timeZone: "Africa/Casablanca" });
  const modules = TOP_BAR.filter((m) => allowed.has(m));
  return (
    <div id="app-root" className={`flex min-h-screen flex-col ${theme === "dark" ? "dark" : ""}`}>
      <TopNav t={t} lang={lang} user={user.fullName || user.username} role={user.role} modules={modules} today={today} logo={settings.logo} city={settings.prayerCity} theme={theme} />
      {installed && (
        <p role="alert" className="theme-fixed bg-red-600 px-4 py-1.5 text-center text-sm font-semibold text-white print:hidden">
          Ce magasin travaille sur le PC « {installed.device} » (version hors ligne). Ne saisissez rien ici : ce serait effacé par sa synchronisation.
        </p>
      )}
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      <Footer t={t} />
    </div>
  );
}
