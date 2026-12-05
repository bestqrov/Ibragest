"use server";

import bcrypt from "bcryptjs";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export type PwdState = { error?: "required" | "wrong" | "short" | "mismatch" | "server"; ok?: boolean } | undefined;

/** Chaque utilisateur change son propre mot de passe (l'actuel est exigé). */
export async function changePasswordAction(_: PwdState, fd: FormData): Promise<PwdState> {
  const u = await requireSession();
  const current = String(fd.get("current") ?? ""), next = String(fd.get("next") ?? ""), confirm = String(fd.get("confirm") ?? "");
  if (!current || !next) return { error: "required" };
  if (next.length < 8) return { error: "short" };
  if (next !== confirm) return { error: "mismatch" };
  try {
    await connectDB();
    const doc = await User.findById(u.id).select("+passwordHash");
    if (!doc || !(await bcrypt.compare(current, doc.passwordHash))) return { error: "wrong" };
    doc.passwordHash = await bcrypt.hash(next, 12);
    await doc.save();
    return { ok: true };
  } catch (e) {
    console.error("changePassword", e instanceof Error ? e.message : e);
    return { error: "server" };
  }
}
