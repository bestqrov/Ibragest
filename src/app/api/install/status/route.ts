import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { activeInstall, freeInstall, isLocalServer } from "@/lib/installs";

export const dynamic = "force-dynamic";

/** PC du magasin enregistré (administrateur). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ local: isLocalServer(), active: await activeInstall() }, { headers: { "Cache-Control": "no-store" } });
}

/** Libère la place (PC remplacé ou désinstallé) : un autre PC pourra être installé. */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (isLocalServer()) return NextResponse.json({ error: "local" }, { status: 409 });
  await freeInstall();
  return NextResponse.json({ ok: true });
}
