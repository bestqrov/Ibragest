import { PartyDetailView } from "../../_parties/views";
import { requirePermission } from "@/lib/auth";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("managePurchases");
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  return <PartyDetailView kind="supplier" id={id} saved={saved === "1"} />;
}
