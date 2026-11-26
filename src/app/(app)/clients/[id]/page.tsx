import { PartyDetailView } from "../../_parties/views";


export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  return <PartyDetailView kind="client" id={id} saved={saved === "1"} />;
}
