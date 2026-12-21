"use client";

import { useActionState } from "react";
import { login, setupAdmin, type FormState } from "@/app/actions";
import type { Dict } from "@/i18n/dictionaries";

function ErrorBox({ state, t }: { state: FormState; t: Dict }) {
  if (!state?.error) return null;
  const e = state.error;
  const msg = e in t.setup ? t.setup[e as "mismatch"] : t.login[e as "invalid"];
  return <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{msg}</p>;
}

function Field({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
      {label}
      <input className="input h-12 rounded-xl text-base" {...p} />
    </label>
  );
}

export function LoginForm({ t }: { t: Dict }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold">{t.login.title}</h1>
        <p className="mt-1 text-slate-500">{t.login.subtitle}</p>
      </div>
      <ErrorBox state={state} t={t} />
      <Field label={t.login.username} name="username" autoComplete="username" required autoFocus />
      <Field label={t.login.password} name="password" type="password" autoComplete="current-password" required />
      <button className="btn btn-primary mt-2 h-12 rounded-full text-base shadow-md" disabled={pending}>{pending ? t.login.pending : t.login.submit}</button>
    </form>
  );
}

export function SetupForm({ t }: { t: Dict }) {
  const [state, action, pending] = useActionState(setupAdmin, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">{t.setup.title}</h1>
        <p className="mt-1 text-slate-500">{t.setup.subtitle}</p>
      </div>
      <ErrorBox state={state} t={t} />
      <Field label={t.setup.fullName} name="fullName" autoComplete="name" />
      <Field label={t.login.username} name="username" autoComplete="username" required />
      <Field label={t.login.password} name="password" type="password" autoComplete="new-password" required minLength={8} />
      <Field label={t.setup.confirm} name="confirm" type="password" autoComplete="new-password" required />
      <button className="btn btn-primary h-12" disabled={pending}>{pending ? t.login.pending : t.setup.submit}</button>
    </form>
  );
}
