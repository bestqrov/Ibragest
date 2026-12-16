import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createToken, isLocalServer, TOKEN_HOURS } from "@/lib/installs";

export const dynamic = "force-dynamic";

/**
 * Fichier « IbraGest-Installation.cmd » pour installer la version hors ligne sur ce PC (administrateur seulement).
 * Il contient l'adresse du site et un jeton valable 2 heures, utilisable une seule fois.
 */
export async function POST(req: NextRequest) {
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return NextResponse.json({ error: "json" }, { status: 415 });
  if (isLocalServer()) return NextResponse.json({ error: "local" }, { status: 409 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // Adresse vue par le navigateur (derrière le proxy, le serveur ne connaît pas toujours la sienne)
  let origin = "";
  try {
    const u = new URL(String((await req.json())?.origin ?? ""));
    if (u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1") origin = u.origin;
  } catch { /* refusé plus bas */ }
  if (!origin) return NextResponse.json({ error: "origin" }, { status: 400 });

  const token = await createToken(user.fullName || user.username);
  const cmd = [
    "@echo off",
    `rem IbraGest - installation de la version hors ligne sur ce PC (fichier valable ${TOKEN_HOURS} heures, une seule fois).`,
    "rem Windows 10 ou 11 en 64 bits. Internet necessaire pendant l'installation.",
    "net session >nul 2>&1",
    "if errorlevel 1 (",
    "  echo Autorisation administrateur demandee...",
    "  powershell -NoProfile -Command \"Start-Process -FilePath '%~f0' -Verb RunAs\"",
    "  exit /b",
    ")",
    `set "IBG_URL=${origin}"`,
    `set "IBG_TOKEN=${token}"`,
    "echo Telechargement du programme d'installation...",
    "powershell -NoProfile -ExecutionPolicy Bypass -Command \"[Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing ($env:IBG_URL + '/api/install/script?token=' + $env:IBG_TOKEN) -OutFile ($env:TEMP + '\\ibragest-install.ps1')\"",
    "if errorlevel 1 goto fail",
    "powershell -NoProfile -ExecutionPolicy Bypass -File \"%TEMP%\\ibragest-install.ps1\" -Url \"%IBG_URL%\" -Token \"%IBG_TOKEN%\"",
    "pause",
    "exit /b",
    ":fail",
    "echo.",
    "echo Echec du telechargement. Verifiez internet, ou telechargez un nouveau fichier depuis IbraGest (il n'est valable que 2 heures).",
    "pause",
  ].join("\r\n") + "\r\n";
  return new NextResponse(cmd, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="IbraGest-Installation.cmd"',
      "Cache-Control": "no-store",
    },
  });
}
