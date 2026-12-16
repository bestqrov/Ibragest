import { readFile } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { installScriptPath, tokenValid } from "@/lib/installs";

export const dynamic = "force-dynamic";

/** Script PowerShell d'installation, pour le fichier .cmd téléchargé (jeton valable exigé, non consommé). */
export async function GET(req: NextRequest) {
  if (!(await tokenValid(req.nextUrl.searchParams.get("token")))) return NextResponse.json({ error: "token" }, { status: 403 });
  try {
    const body = await readFile(installScriptPath()); // octets tels quels : le BOM UTF-8 garde les accents lisibles
    return new NextResponse(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "missing" }, { status: 503 });
  }
}
