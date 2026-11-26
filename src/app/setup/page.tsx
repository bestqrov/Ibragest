import { redirect } from "next/navigation";
import { hasUsers } from "@/app/actions";
import { AuthShell } from "@/components/AuthShell";
import { SetupForm } from "@/components/AuthForms";
import { getDict } from "@/i18n/server";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (await hasUsers()) redirect("/login");
  const { lang, t } = await getDict();
  return <AuthShell lang={lang} t={t}><SetupForm t={t} /></AuthShell>;
}
