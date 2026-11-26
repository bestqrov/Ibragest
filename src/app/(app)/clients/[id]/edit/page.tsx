import { PartyFormView } from "../../../_parties/views";


export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  
  return <PartyFormView kind="client" id={(await params).id} />;
}
