import { MoveView } from "../_stock/views";

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <MoveView dir="entry" page={Number((await searchParams).page) || 1} />;
}
