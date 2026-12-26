import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

// Les routes d'installation sont appelées par le script sur le PC, sans session : elles exigent un jeton à usage unique.
const PUBLIC = ["/login", "/setup", "/manifest.webmanifest", "/sw.js", "/offline.html", "/api/install/script", "/api/install/bundle", "/api/install/env"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isPublic = PUBLIC.some((p) => pathname.startsWith(p));
  // API sans session : 401 en JSON (la caisse hors ligne sait alors qu'il faut se reconnecter), pas une page de connexion.
  if (!session && !isPublic && pathname.startsWith("/api/")) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (!session && !isPublic) return NextResponse.redirect(new URL("/login", req.url));
  if (session && pathname.startsWith("/login")) return NextResponse.redirect(new URL("/", req.url));
  // Chemin transmis au layout, qui vérifie les droits de la page demandée.
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

// Ne pas remettre runtime: "nodejs" : Next 15.5 n'y attend pas la fin de la copie du corps de la requête, et le début des envois
// arrivés en plusieurs paquets est perdu (photo ou nom d'article vide, scan refusé). SESSION_SECRET est bien lu au démarrage ici aussi.
export const config = { matcher: ["/((?!_next/|favicon.ico|.*\\.(?:png|svg|ico|jpg|webp)$).*)"] };
