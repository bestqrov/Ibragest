import { redirect } from "next/navigation";
import { hasUsers } from "@/app/actions";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { getDict } from "@/i18n/server";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const { lang, t } = await getDict();
  let first = false;
  try { first = !(await hasUsers()); } catch { /* DB indisponible : le formulaire affichera l'erreur */ }
  if (first) redirect("/setup");
  return <AuthShell lang={lang} t={t}><LoginForm t={t} /></AuthShell>;
}
