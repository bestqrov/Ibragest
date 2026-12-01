import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

const PUBLIC = ["/login", "/setup"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isPublic = PUBLIC.some((p) => pathname.startsWith(p));
  if (!session && !isPublic) return NextResponse.redirect(new URL("/login", req.url));
  if (session && pathname.startsWith("/login")) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = { runtime: "nodejs", matcher: ["/((?!_next/|favicon.ico|.*\\.(?:png|svg|ico|jpg|webp)$).*)"] };
