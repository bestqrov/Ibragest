import { TopNav } from "@/components/TopNav";
import { visibleModules } from "@/components/nav";
import { requireSession } from "@/lib/auth";
import { getDict } from "@/i18n/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  const { lang, t } = await getDict();
  const modules = visibleModules(user.role, user.permissions).flatMap((g) => g.items);
  return (
    <div className="flex min-h-screen flex-col">
      <TopNav t={t} lang={lang} user={user.fullName || user.username} role={user.role} modules={modules} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
