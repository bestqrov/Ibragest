import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { bundleEntries, tokenValid } from "@/lib/installs";
import { tarGz } from "@/lib/tarStream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Application complète (serveur Next.js autonome + agent de synchro) en .tar.gz, pour l'installation sur le PC. */
export async function GET(req: NextRequest) {
  if (!(await tokenValid(req.nextUrl.searchParams.get("token")))) return NextResponse.json({ error: "token" }, { status: 403 });
  const entries = await bundleEntries();
  if (!entries) return NextResponse.json({ error: "nobuild" }, { status: 503 });
  return new NextResponse(Readable.toWeb(tarGz(entries)) as ReadableStream, {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": 'attachment; filename="ibragest-app.tar.gz"',
      "Cache-Control": "no-store",
    },
  });
}
