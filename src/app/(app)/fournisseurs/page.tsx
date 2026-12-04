import { PartyListView } from "../_parties/views";
import { requirePermission } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; debt?: string; page?: string; activity?: string }> }) {
  await requirePermission("managePurchases");
  return <PartyListView kind="supplier" sp={await searchParams} />;
}
