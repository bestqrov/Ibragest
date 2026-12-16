import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Test de connexion de la caisse hors ligne (la session est déjà vérifiée par le middleware). */
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
