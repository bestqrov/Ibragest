import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readBackupFile } from "@/lib/backup";

/** Télécharger une sauvegarde (administrateur), pour la garder hors du serveur. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await getCurrentUser();
  if (!u || u.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const f = await readBackupFile((await params).id);
  if (!f) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(f.data), {
    headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="${encodeURIComponent(f.name)}"` },
  });
}
