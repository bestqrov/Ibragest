import "server-only";
import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { PERMISSIONS, User, type Permission } from "@/models/User";
import { resolvePermissions } from "./permissions";

export type UserRow = { id: string; username: string; fullName: string; role: "admin" | "user"; active: boolean; permissions: Record<Permission, boolean> };
export type UserErrors = Partial<Record<"username" | "password" | "role", "required" | "duplicate" | "short" | "usernameRule" | "lastAdmin">>;

export async function listUsers(): Promise<UserRow[]> {
  await connectDB();
  return (await User.find().sort({ username: 1 }).lean()).map((u) => ({
    id: String(u._id), username: u.username, fullName: u.fullName ?? "", role: u.role === "admin" ? "admin" : "user", active: u.active,
    permissions: resolvePermissions(u.permissions as Partial<Record<Permission, boolean>>),
  }));
}

export async function saveUser(selfId: string, id: string | null, input: {
  username: string; fullName: string; password: string; role: string; active: boolean; permissions: Permission[];
}): Promise<{ id: string } | { errors: UserErrors }> {
  await connectDB();
  const errors: UserErrors = {};
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) errors.username = "usernameRule";
  const uid = id && Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null;
  if (!errors.username && (await User.exists({ username, _id: { $ne: uid } }))) errors.username = "duplicate";
  if (!uid && !input.password) errors.password = "required";
  if (input.password && input.password.length < 8) errors.password = "short";
  const role = input.role === "admin" ? "admin" : "user";
  // On ne peut pas retirer le dernier administrateur actif (ni se désactiver soi-même).
  if (uid && (role !== "admin" || !input.active)) {
    const prev = await User.findById(uid).lean();
    if (prev?.role === "admin" && prev.active) {
      const admins = await User.countDocuments({ role: "admin", active: true });
      if (admins <= 1 || String(uid) === selfId) errors.role = "lastAdmin";
    }
  }
  if (Object.keys(errors).length) return { errors };
  const data: Record<string, unknown> = {
    username, fullName: input.fullName.trim(), role, active: input.active,
    permissions: Object.fromEntries(PERMISSIONS.map((p) => [p, input.permissions.includes(p)])),
  };
  if (input.password) data.passwordHash = await bcrypt.hash(input.password, 12);
  if (uid) {
    await User.updateOne({ _id: uid }, { $set: data });
    return { id: String(uid) };
  }
  const u = await User.create(data);
  return { id: String(u._id) };
}
