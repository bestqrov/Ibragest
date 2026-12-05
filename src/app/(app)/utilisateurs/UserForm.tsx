"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import type { UserRow } from "@/lib/users";
import { PERMISSION_GROUPS } from "@/lib/permissions";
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
      <fieldset className="flex flex-col gap-3 rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold">{u.permissions}</legend>
        {role === "admin" ? <p className="text-sm text-slate-500">{u.adminAll}</p> : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">{u.menuHint}</p>
              <div className="flex gap-1.5">
                <button type="button" className="btn h-8 px-3 text-xs" onClick={(ev) => ev.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="perm"]').forEach((x) => { x.checked = true; })}>{u.checkAll}</button>
                <button type="button" className="btn h-8 px-3 text-xs" onClick={(ev) => ev.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="perm"]').forEach((x) => { x.checked = false; })}>{u.uncheckAll}</button>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {PERMISSION_GROUPS.map((g) => (
                <div key={g.key} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{u.permGroups[g.key]}</div>
                  <div className="flex flex-col gap-1.5">
                    {g.perms.map((p) => (
                      <label key={p} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="perm" value={p} defaultChecked={user ? user.permissions[p] : false} className="size-4 accent-blue-600" /> {u.perm[p]}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </fieldset>
      <div className="flex justify-end gap-2">
        {user && <Link href="/utilisateurs" className="btn">{t.common.cancel}</Link>}
        <button className="btn btn-primary" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </div>
    </form>
  );
}
