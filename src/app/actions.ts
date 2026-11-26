"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { SESSION_COOKIE, cookieOptions, signSession } from "@/lib/session";
import { LANG_COOKIE, isLang } from "@/i18n/dictionaries";
import { User } from "@/models/User";

export type FormState = { error?: "required" | "invalid" | "server" | "mismatch" | "short" | "usernameRule" } | undefined;

async function startSession(u: { _id: unknown; username: string; role: string }) {
  const token = await signSession({ uid: String(u._id), username: u.username, role: u.role === "admin" ? "admin" : "user" });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions);
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!username || !password) return { error: "required" };
  try {
    await connectDB();
    const u = await User.findOne({ username, active: true }).select("+passwordHash");
    if (!u || !(await bcrypt.compare(password, u.passwordHash))) return { error: "invalid" };
    await startSession(u);
  } catch (e) {
    console.error("login", e instanceof Error ? e.message : e);
    return { error: "server" };
  }
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function setLanguage(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

const setupSchema = z.object({
  fullName: z.string().trim().max(80),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/),
  password: z.string().min(8).max(200),
  confirm: z.string(),
});

export async function hasUsers() {
  await connectDB();
  return (await User.estimatedDocumentCount()) > 0;
}

export async function setupAdmin(_: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(["fullName", "username", "password", "confirm"].map((k) => [k, String(fd.get(k) ?? "")]));
  if (!raw.username || !raw.password) return { error: "required" };
  if (raw.password.length < 8) return { error: "short" };
  if (raw.password !== raw.confirm) return { error: "mismatch" };
  const parsed = setupSchema.safeParse(raw);
  if (!parsed.success) return { error: "usernameRule" };
  try {
    if (await hasUsers()) redirect("/login");
    const u = await User.create({
      username: parsed.data.username,
      fullName: parsed.data.fullName,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      role: "admin",
    });
    await startSession(u);
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect
    console.error("setup", e instanceof Error ? e.message : e);
    return { error: "server" };
  }
  redirect("/");
}
