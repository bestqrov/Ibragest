"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import type { UserRow } from "@/lib/users";
import { PERMISSIONS } from "@/lib/permissions";
import { saveUserAction } from "./actions";

export function UserForm({ t, user }: { t: Dict; user: UserRow | null }) {
  const u = t.users;
  const [state, action, pending] = useActionState(saveUserAction, undefined);
  const [role, setRole] = useState(user?.role ?? "user");
  const e = state?.errors ?? {};
  const err = (k: keyof typeof e) => (e[k] ? t.common.err[e[k]!] : undefined);
  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      <h2 className="font-semibold">{user ? `${t.common.edit} — ${user.username}` : u.new}</h2>
      {user && <input type="hidden" name="id" value={user.id} />}
      {state?.errors && <Notice kind="err">{e.role ? t.common.err.lastAdmin : t.common.formError}</Notice>}
      {state?.server && <Notice kind="err">{t.common.serverError}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={u.username} error={err("username")}><input name="username" defaultValue={user?.username} required className="input" autoComplete="off" /></Field>
        <Field label={u.fullName}><input name="fullName" defaultValue={user?.fullName} className="input" /></Field>
        <Field label={u.password} error={err("password")} hint={user ? u.passwordHint : undefined}>
          <input name="password" type="password" autoComplete="new-password" required={!user} minLength={8} className="input" />
        </Field>
        <Field label={u.role}>
          <select name="role" value={role} onChange={(ev) => setRole(ev.target.value as "admin" | "user")} className="input">
            <option value="user">{u.user}</option><option value="admin">{u.admin}</option>
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={user?.active ?? true} className="size-4" /> {u.active}</label>
      <fieldset className="flex flex-col gap-2 rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold">{u.permissions}</legend>
        {role === "admin" ? <p className="text-sm text-slate-500">{u.adminAll}</p> : PERMISSIONS.map((p) => (
          <label key={p} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="perm" value={p} defaultChecked={user?.permissions[p]} className="size-4" /> {u.perm[p]}
          </label>
        ))}
      </fieldset>
      <div className="flex justify-end gap-2">
        {user && <Link href="/utilisateurs" className="btn">{t.common.cancel}</Link>}
        <button className="btn btn-primary" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </div>
    </form>
  );
}
