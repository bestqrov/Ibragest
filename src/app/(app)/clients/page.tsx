import { PartyListView } from "../_parties/views";


export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; debt?: string; page?: string; activity?: string }> }) {
  
  return <PartyListView kind="client" sp={await searchParams} />;
}
