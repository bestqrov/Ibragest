import { NextResponse, type NextRequest } from "next/server";
import { consumeToken, pcEnv } from "@/lib/installs";

export const dynamic = "force-dynamic";

/**
 * Configuration du PC (.env avec les identifiants Atlas) : jeton consommé, le PC devient le PC du magasin.
 * Appelé par install.ps1 une fois l'application copiée.
 */
export async function POST(req: NextRequest) {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return NextResponse.json({ error: "json" }, { status: 415 });
  let token = "", device = "";
  try {
    const b = await req.json();
    token = String(b?.token ?? "");
    device = String(b?.device ?? "").trim().slice(0, 60);
  } catch { /* refusé plus bas */ }
  if (!device) return NextResponse.json({ error: "device" }, { status: 400 });
  const r = await consumeToken(token, device);
  if (r === "other") return NextResponse.json({ error: "other" }, { status: 409 });
  if (r !== "ok") return NextResponse.json({ error: "token" }, { status: 403 });
  return NextResponse.json({ env: pcEnv() }, { headers: { "Cache-Control": "no-store" } });
}
