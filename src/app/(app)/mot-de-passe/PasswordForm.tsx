"use client";

import { KeyRound } from "lucide-react";
import { useActionState } from "react";
import { Field, Notice } from "@/components/ui";
import { changePasswordAction } from "./actions";

const ERR = {
  required: "Remplissez tous les champs.", wrong: "Mot de passe actuel incorrect.", short: "Le nouveau mot de passe doit contenir au moins 8 caractères.",
  mismatch: "La confirmation ne correspond pas.", server: "Erreur du serveur.",
};

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="card mx-auto flex w-full max-w-md flex-col gap-4 p-6">
      <h1 className="flex items-center gap-2 text-xl font-bold"><KeyRound className="size-6 text-blue-600" aria-hidden />Changer mon mot de passe</h1>
      {state?.error && <Notice kind="err">{ERR[state.error]}</Notice>}
      {state?.ok && <Notice kind="ok">Mot de passe modifié.</Notice>}
      <Field label="Mot de passe actuel"><input name="current" type="password" autoComplete="current-password" required className="input" /></Field>
      <Field label="Nouveau mot de passe" hint="8 caractères minimum"><input name="next" type="password" autoComplete="new-password" minLength={8} required className="input" /></Field>
      <Field label="Confirmer le nouveau mot de passe"><input name="confirm" type="password" autoComplete="new-password" minLength={8} required className="input" /></Field>
      <button className="btn btn-primary h-11" disabled={pending}>{pending ? "…" : "Enregistrer"}</button>
    </form>
  );
}
