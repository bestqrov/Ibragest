"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createBackup, deleteBackup, listBackups, restoreBackup } from "@/lib/backup";

const who = (u: { fullName: string; username: string }) => u.fullName || u.username;

export async function createBackupAction() {
  const u = await requirePermission("admin");
  try { await createBackup(who(u)); } catch (e) { console.error("backup", e instanceof Error ? e.message : e); return { error: true }; }
  revalidatePath("/parametres");
  return { rows: await listBackups() };
}

export async function deleteBackupAction(id: string) {
  await requirePermission("admin");
  await deleteBackup(id);
  return { rows: await listBackups() };
}

export async function restoreBackupAction(id: string) {
  const u = await requirePermission("admin");
  try {
    const r = await restoreBackup(id, who(u));
    revalidatePath("/", "layout");
    return { ...r, rows: await listBackups() };
  } catch (e) {
    console.error("restore", e instanceof Error ? e.message : e);
    return { error: "server" as const, rows: await listBackups() };
  }
}
