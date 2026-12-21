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
    <label className="relative flex flex-col gap-1.5 text-sm font-medium text-slate-700">
      {/* Téléphone : étiquette posée sur le cadre du champ */}
      <span className="max-lg:absolute max-lg:-top-2 max-lg:start-3 max-lg:z-10 max-lg:bg-white max-lg:px-1.5 max-lg:text-[0.65rem] max-lg:font-semibold max-lg:uppercase max-lg:tracking-wide max-lg:text-slate-500">{label}</span>
      <input className="input h-12 rounded-xl text-base max-lg:border-slate-300 max-lg:focus:border-[#4f5bff] max-lg:focus:ring-[#4f5bff]/15" {...p} />
    </label>
  );
}

export function LoginForm({ t }: { t: Dict }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-5 max-lg:gap-6">
      {/* Titre : blanc dans la forme bleue sur téléphone */}
      <div className="max-lg:mb-24 max-lg:text-white">
        <p className="hidden text-lg font-medium text-white/90 max-lg:block">Bienvenue,</p>
        <h1 className="text-2xl font-bold max-lg:text-[2.6rem] max-lg:leading-tight max-lg:font-extrabold">{t.login.title}</h1>
        <p className="mt-1 text-slate-500 max-lg:hidden">{t.login.subtitle}</p>
      </div>
      <ErrorBox state={state} t={t} />
      <Field label={t.login.username} name="username" autoComplete="username" required autoFocus />
      <Field label={t.login.password} name="password" type="password" autoComplete="current-password" required />
      <button disabled={pending}
        className="btn btn-primary mt-2 h-12 rounded-full text-base shadow-md max-lg:mx-auto max-lg:w-48 max-lg:border-0 max-lg:bg-gradient-to-r max-lg:from-[#4f7bff] max-lg:to-[#3a2ee8] max-lg:shadow-[0_8px_20px_rgba(58,46,232,0.35)]">
        {pending ? t.login.pending : t.login.submit}
      </button>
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
