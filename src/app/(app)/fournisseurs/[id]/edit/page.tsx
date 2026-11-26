import { PartyFormView } from "../../../_parties/views";
import { requirePermission } from "@/lib/auth";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("managePurchases");
  return <PartyFormView kind="supplier" id={(await params).id} />;
}
