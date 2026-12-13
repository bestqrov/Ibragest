import { can, getCurrentUser } from "@/lib/auth";
import { scanImage } from "@/lib/scans";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const u = await getCurrentUser();
  if (!u || !can(u, "managePurchases")) return new Response(null, { status: 403 });
  const { id, n } = await params;
  const b = await scanImage(id, Number(n));
  return b ? new Response(new Uint8Array(b), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } }) : new Response(null, { status: 404 });
}
