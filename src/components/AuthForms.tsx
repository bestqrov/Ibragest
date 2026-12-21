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
    <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700 max-lg:gap-0 max-lg:text-xs max-lg:font-normal max-lg:text-blue-200/70">
      {label}
      <input className="input h-12 rounded-xl text-base max-lg:h-10 max-lg:rounded-none max-lg:border-0 max-lg:border-b max-lg:border-white/25 max-lg:bg-transparent max-lg:px-0 max-lg:text-white max-lg:focus:border-amber-400 max-lg:focus:ring-0" {...p} />
    </label>
  );
}

export function LoginForm({ t }: { t: Dict }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold max-lg:text-4xl max-lg:font-extrabold max-lg:tracking-tight">{t.login.title}</h1>
        <p className="mt-1 text-slate-500 max-lg:text-sm max-lg:italic max-lg:text-blue-200/80">{t.login.subtitle}</p>
      </div>
      <ErrorBox state={state} t={t} />
      <Field label={t.login.username} name="username" autoComplete="username" required autoFocus />
      <Field label={t.login.password} name="password" type="password" autoComplete="current-password" required />
      {/* PC : bouton classique. Téléphone : bouton rond jaune posé dans une encoche blanche en bas du panneau */}
      <button className="btn btn-primary mt-2 h-12 rounded-full text-base shadow-md max-lg:hidden" disabled={pending}>{pending ? t.login.pending : t.login.submit}</button>
      <button aria-label={t.login.submit} disabled={pending}
        className="absolute -bottom-9 end-8 grid size-[4.5rem] place-items-center rounded-full bg-amber-400 text-[#0b2257] shadow-lg ring-[10px] ring-white transition active:scale-95 disabled:opacity-60 lg:hidden">
        {pending
          ? <span className="size-6 animate-spin rounded-full border-[3px] border-[#0b2257] border-t-transparent" />
          : <svg viewBox="0 0 24 24" className="size-8 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>}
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
