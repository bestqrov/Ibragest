"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { manualMovement } from "@/lib/stockOps";

export async function moveAction(dir: "entry" | "exit", input: { reason: string; note: string; date: string; lines: { productId: string; quantity: number }[] }) {
  const u = await requirePermission("manageStock");
  try {
    const r = await manualMovement(u, dir, input);
    revalidatePath(dir === "entry" ? "/entree-stock" : "/sortie-stock");
    return r;
  } catch (e) {
    console.error("move", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}
