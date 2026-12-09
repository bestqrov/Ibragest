"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission, requireSession } from "@/lib/auth";
import { deleteParty, recordPayment, redeemLoyalty, saveParty, type PartyErrors, type PartyKind, type PaymentErrors } from "@/lib/parties";

const base = (k: PartyKind) => (k === "client" ? "/clients" : "/fournisseurs");
const guard = (k: PartyKind) => requirePermission(k === "client" ? "manageClients" : "managePurchases");

export type PartyFormState = { errors?: PartyErrors; server?: boolean } | undefined;
export type PaymentFormState = { errors?: PaymentErrors; server?: boolean; ok?: string } | undefined;

export async function savePartyAction(kind: PartyKind, _: PartyFormState, fd: FormData): Promise<PartyFormState> {
  const u = await guard(kind);
  const s = (k: string) => String(fd.get(k) ?? "");
  let r;
  try {
    r = await saveParty(kind, s("id") || null, {
      code: s("code"), name: s("name"), activity: s("activity"), phone: s("phone"), email: s("email"), address: s("address"),
      taxIds: s("taxIds"), notes: s("notes"), openingBalance: s("openingBalance"), active: fd.get("active") === "on",
      rc: s("rc"), ice: s("ice"), fiscalId: s("fiscalId"), nis: s("nis"), rib: s("rib"), creditLimit: s("creditLimit"), termDays: s("termDays"),
      priceTypeId: s("priceTypeId"), loyalty: fd.get("loyalty") === "on",
    }, u.fullName || u.username);
  } catch (e) {
    console.error("saveParty", e instanceof Error ? e.message : e);
    return { server: true };
  }
  if ("errors" in r) return { errors: r.errors };
  revalidatePath(base(kind));
  redirect(`${base(kind)}/${r.id}?saved=1`);
}

export async function paymentAction(kind: PartyKind, _: PaymentFormState, fd: FormData): Promise<PaymentFormState> {
  const u = await guard(kind);
  const s = (k: string) => String(fd.get(k) ?? "");
  try {
    const r = await recordPayment(u, kind, { partyId: s("partyId"), amount: s("amount"), method: s("method"), reference: s("reference"), note: s("note"), date: s("date") });
    if ("errors" in r) return { errors: r.errors };
    revalidatePath(`${base(kind)}/${s("partyId")}`);
    return { ok: r.number };
  } catch (e) {
    console.error("payment", e instanceof Error ? e.message : e);
    return { server: true };
  }
}

export async function redeemLoyaltyAction(partyId: string) {
  const u = await requireSession();
  const r = await redeemLoyalty(u, partyId);
  revalidatePath(`/clients/${partyId}`);
  return r;
}

/** Suppression depuis la caisse (menu « … » du client). */
export async function deleteClientAction(id: string) {
  await requirePermission("manageClients");
  const r = await deleteParty("client", String(id));
  if (r === "ok") revalidatePath("/clients");
  return r;
}

/** Suppression depuis la liste (clic droit) : client ou fournisseur. */
export async function deletePartyAction(kind: PartyKind, id: string) {
  await guard(kind);
  const r = await deleteParty(kind, String(id));
  if (r === "ok") revalidatePath(base(kind));
  return r;
}
