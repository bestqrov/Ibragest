"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { saveUser, type UserErrors } from "@/lib/users";
import { PERMISSIONS, type Permission } from "@/models/User";

export type UserState = { errors?: UserErrors; server?: boolean } | undefined;

export async function saveUserAction(_: UserState, fd: FormData): Promise<UserState> {
  const me = await requirePermission("admin");
  const s = (k: string) => String(fd.get(k) ?? "");
  let r;
  try {
    r = await saveUser(me.id, s("id") || null, {
      username: s("username"), fullName: s("fullName"), password: s("password"), role: s("role"), active: fd.get("active") === "on",
      permissions: fd.getAll("perm").map(String).filter((p): p is Permission => PERMISSIONS.includes(p as Permission)),
    });
  } catch (e) {
    console.error("saveUser", e instanceof Error ? e.message : e);
    return { server: true };
  }
  if ("errors" in r) return { errors: r.errors };
  revalidatePath("/utilisateurs");
  redirect("/utilisateurs?saved=1");
}
