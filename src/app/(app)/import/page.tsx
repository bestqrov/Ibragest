import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Importer } from "./Importer";

type Kind = "products" | "clients" | "suppliers";

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await requireSession();
  const { type } = await searchParams;
  const { t } = await getDict();
  const kinds: Kind[] = [
    ...(user.permissions.manageProducts ? ["products" as const] : []),
    ...(user.role === "admin" ? ["clients" as const] : []),
    ...(user.permissions.managePurchases ? ["suppliers" as const] : []),
  ];
  if (!kinds.length) redirect("/interdit");
  const initial = kinds.includes(type as Kind) ? (type as Kind) : kinds[0];
  return (
    <>
      <Topbar title={t.importer.title} />
      <main className="p-5 lg:p-7"><Importer t={t} kinds={kinds} initial={initial} /></main>
    </>
  );
}
