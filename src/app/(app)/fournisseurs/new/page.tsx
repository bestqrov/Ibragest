import { PartyFormView } from "../../_parties/views";
import { requirePermission } from "@/lib/auth";

export default async function Page() {
  await requirePermission("managePurchases");
  return <PartyFormView kind="supplier" id={null} />;
}
