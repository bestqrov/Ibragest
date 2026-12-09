"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { asMethod } from "@/lib/payMethods";
import { cancelQuote, deliverQuote, quoteToOrder, saveQuote, type FreeClient, type QuoteKind, type QuoteLineInput } from "@/lib/quotes";

export async function saveQuoteAction(kind: QuoteKind, id: string | null, input: { clientId: string | null; free?: FreeClient; date: string; validUntil: string; note: string; lines: QuoteLineInput[] }) {
  const u = await requireSession();
  try {
    const r = await saveQuote(u, kind, id, input);
    if ("id" in r) revalidatePath("/ventes/documents");
    return r;
  } catch (e) {
    console.error("saveQuote", e instanceof Error ? e.message : e);
    return { error: "server" as const };
  }
}

export async function toOrderAction(id: string) {
  const u = await requireSession();
  const r = await quoteToOrder(u, id);
  if ("error" in r) redirect(`/ventes/documents/${id}?err=${r.error}`);
  redirect(`/ventes/documents/${r.id}`);
}

export async function deliverAction(id: string, fd: FormData) {
  const u = await requireSession();
  const raw = String(fd.get("paid") ?? "").trim().replace(",", ".");
  const paid = raw ? Math.round(Number(raw) * 100) : 0;
  if (!Number.isFinite(paid) || paid < 0) redirect(`/ventes/documents/${id}?err=invalidLine`);
  const r = await deliverQuote(u, id, paid, asMethod(String(fd.get("method") ?? "cash")));
  if ("error" in r) redirect(`/ventes/documents/${id}?err=${r.error}${r.products ? `&p=${encodeURIComponent(r.products.join(", "))}` : ""}`);
  revalidatePath("/ventes", "layout");
  redirect(`/ventes/documents/${id}?delivered=1`);
}

export async function cancelQuoteAction(id: string) {
  await requireSession();
  await cancelQuote(id);
  revalidatePath("/ventes/documents");
  redirect(`/ventes/documents/${id}`);
}
