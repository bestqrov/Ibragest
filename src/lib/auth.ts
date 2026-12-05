import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { connectDB } from "./db";
import { SESSION_COOKIE, verifySession } from "./session";
import { PERMISSIONS, User, type Permission } from "@/models/User";
import { resolvePermissions } from "./permissions";

export type CurrentUser = {
  id: string; username: string; fullName: string; role: "admin" | "user";
  permissions: Record<Permission, boolean>;
};

export async function getSession() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Utilisateur courant relu en base (désactivation et droits pris en compte immédiatement). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const s = await getSession();
  if (!s) return null;
  await connectDB();
  const u = await User.findById(s.uid).lean();
  if (!u || !u.active) return null;
  const isAdmin = u.role === "admin";
  const own = resolvePermissions(u.permissions as Partial<Record<Permission, boolean>>);
  const permissions = Object.fromEntries(PERMISSIONS.map((p) => [p, isAdmin || own[p]])) as Record<Permission, boolean>;
  return { id: String(u._id), username: u.username, fullName: u.fullName ?? "", role: isAdmin ? "admin" : "user", permissions };
});

export async function requireSession() {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return { ...u, uid: u.id };
}

export async function requirePermission(p: Permission | "admin") {
  const u = await requireSession();
  const ok = p === "admin" ? u.role === "admin" : u.permissions[p];
  if (!ok) redirect("/interdit");
  return u;
}

export function can(u: CurrentUser, p: Permission | "admin") {
  return p === "admin" ? u.role === "admin" : u.permissions[p];
}
