"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { deleteExpense, saveExpense, type ExpenseErrors } from "@/lib/expenses";

export type ExpenseState = { errors?: ExpenseErrors; ok?: boolean; server?: boolean } | undefined;

export async function saveExpenseAction(_: ExpenseState, fd: FormData): Promise<ExpenseState> {
  const u = await requirePermission("manageExpenses");
  const s = (k: string) => String(fd.get(k) ?? "");
  try {
    const r = await saveExpense(u, s("id") || null, { date: s("date"), category: s("category"), label: s("label"), amount: s("amount"), method: s("method"),
      payRef: s("payRef"), payBank: s("payBank"), payDue: s("payDue"), payLast4: s("payLast4") });
    if ("errors" in r) return { errors: r.errors };
  } catch (e) {
    console.error("expense", e instanceof Error ? e.message : e);
    return { server: true };
  }
  revalidatePath("/depenses", "layout");
  return { ok: true };
}

export async function deleteExpenseAction(id: string) {
  await requirePermission("manageExpenses");
  await deleteExpense(id);
  revalidatePath("/depenses", "layout");
}
