"use client";

import { AlertTriangle, Check, CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, PauseCircle, PlugZap, Trash2 } from "lucide-react";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { Field } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import type { AiCard, AiKeyInfo } from "@/lib/aiKey";
import { AI, aiPerPage, hostOf, OPENROUTER_FREE, type AiId } from "@/lib/aiProviders";
import { applyAiAction, deleteAiAction, testAiAction, type AiForm, type AiKeyResult } from "./aiActions";

const FAIL: AiKeyResult = { info: null, error: "server", detail: "", saved: false, activated: false };

/** Clés API de l'IA : une carte par service, une seule active. Les clés ne sont jamais réaffichées. */
export function AiPanel({ t, lang, initial }: { t: Dict; lang: "fr" | "ar"; initial: AiKeyInfo }) {
  const a = t.settings.aiKey;
  const [info, setInfo] = useState(initial);
  const [busy, setBusy] = useState<AiId | null>(null);
  const [res, setRes] = useState<{ id: AiId; name: string; model: string; r: AiKeyResult; test: boolean } | null>(null);
  const [del, setDel] = useState<AiCard | null>(null);
  const nameOf = (id: AiId, url = "") => AI[id].name || hostOf(url) || a.custom;
  const on = info.cards.find((c) => c.active);

  const run = async (id: AiId, form: AiForm | null) => {
    if (busy) return false;
    setBusy(id); setRes(null);
    const r = await (form ? applyAiAction(id, form) : testAiAction(id)).catch(() => FAIL);
    if (r.info) setInfo(r.info);
    const card = (r.info ?? info).cards.find((c) => c.id === id);
    setRes({ id, name: nameOf(id, form?.baseUrl || card?.baseUrl), model: form?.model.trim() || card?.model || "", r, test: !form });
    setBusy(null);
    return r.saved;
  };
  const problem = res?.r.error ? a.errors[res.r.error] : null;
  const v = { s: res?.name ?? "", m: res?.model ?? "" };

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className={`flex items-center gap-2 rounded-lg px-4 py-3 font-semibold ${!on ? "bg-slate-100 text-slate-700" : on.status === "ok" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>
        {!on ? <KeyRound className="size-5 shrink-0" aria-hidden /> : on.status === "ok" ? <CheckCircle2 className="size-5 shrink-0" aria-hidden /> : <AlertTriangle className="size-5 shrink-0" aria-hidden />}
        {!on ? a.none : fmt(on.status === "ok" ? a.on : a.problem, { s: nameOf(on.id, on.baseUrl) })}
      </p>
      <p className="text-sm text-slate-600">{a.rule}</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {info.cards.map((c) => (
          <Card key={`${c.id}-${c.model}-${c.baseUrl}`} t={t} lang={lang} c={c} name={c.id === "custom" ? a.custom : AI[c.id].name} busy={busy} onRun={run} onDelete={() => setDel(c)}
            ok={res?.id === c.id && !res.r.error ? (res.test ? a.testOk : a.savedOk) : null} />))}
      </div>
      <p className="text-xs text-slate-600">{a.secure}</p>

      {res && problem && <AppDialog title={problem.title} onClose={() => setRes(null)} message={
        <div className="flex flex-col gap-2.5 text-sm">
          <p>{fmt(problem.why, v)}</p>
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-blue-900"><b>{a.todo}</b> {fmt(problem.fix, v)}</p>
          {!res.test && res.r.error !== "server" && <p className="font-semibold">{!res.r.saved ? a.notSaved : res.r.activated ? a.keptNew : a.keptStopped}{on && !res.r.activated && ` ${fmt(a.still, { s: nameOf(on.id, on.baseUrl) })}`}</p>}
          {res.r.detail && <p className="text-xs text-slate-500">{a.detail} <span dir="ltr">{res.r.detail}</span></p>}
        </div>} />}
      {del && <AppDialog title={a.del} message={fmt(del.active ? a.confirmDelActive : a.confirmDel, { s: nameOf(del.id, del.baseUrl) })} confirmLabel={a.del} cancelLabel={t.common.cancel} busy={busy !== null} onClose={() => setDel(null)}
        onConfirm={async () => {
          const c = del;
          setBusy(c.id);
          const i = await deleteAiAction(c.id).catch(() => null);
          setBusy(null); setDel(null);
          if (i) { setInfo(i); setRes(null); } else setRes({ id: c.id, name: nameOf(c.id, c.baseUrl), model: c.model, r: FAIL, test: false });
        }} />}
    </div>
  );
}

function Card({ t, lang, c, name, busy, ok, onRun, onDelete }: {
  t: Dict; lang: "fr" | "ar"; c: AiCard; name: string; busy: AiId | null; ok: string | null;
  onRun: (id: AiId, form: AiForm | null) => Promise<boolean>; onDelete: () => void;
}) {
  const a = t.settings.aiKey, p = AI[c.id], custom = c.id === "custom", has = c.saved || c.server;
  const [f, setF] = useState<AiForm>({ key: "", model: c.model, baseUrl: c.baseUrl });
  const [show, setShow] = useState(false);
  const mine = busy === c.id, cents = aiPerPage(c.id, f.model.trim() || p.model);
  const ready = Boolean(f.key.trim() || has) && (!custom || Boolean(f.baseUrl.trim() && f.model.trim()));
  const apply = async () => { if (ready && !busy && await onRun(c.id, f)) { setF((x) => ({ ...x, key: "" })); setShow(false); } };
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void apply(); } };
  const state = c.active ? (c.status === "ok" ? a.stateOn : a.stateProblem) : has ? a.stateOff : a.stateNone;
  return (
    <section aria-label={name} className={`flex flex-col gap-3 rounded-xl border-2 p-4 ${c.active ? "border-green-500 bg-green-50/50" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-bold">{name}</h3>
        <span className={`ms-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${c.active ? (c.status === "ok" ? "bg-green-600 text-white" : "bg-amber-500 text-slate-900") : "bg-slate-100 text-slate-700"}`}>
          {c.active ? <Check className="size-3.5" aria-hidden /> : has ? <PauseCircle className="size-3.5" aria-hidden /> : null}{state}
        </span>
      </div>
      <p className="text-sm text-slate-600">{a.about[c.id]}</p>
      {custom && <Field label={a.baseUrl} hint={a.baseUrlHint}><input value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} onKeyDown={enter} disabled={mine} type="url" dir="ltr" maxLength={200} placeholder="https://api.exemple.com/v1" className="input" /></Field>}
      <Field label={c.saved ? fmt(a.replace, { k: c.last4 }) : c.server ? a.server : a.label}>
        <div className="relative">
          <input value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} onKeyDown={enter} type={show ? "text" : "password"} autoComplete="new-password" spellCheck={false} maxLength={320} dir="ltr" placeholder={p.keyPh} disabled={mine} className="input pe-11 font-mono" />
          <button type="button" onClick={() => setShow(!show)} aria-label={a.show} title={a.show} className="absolute end-1 top-1 grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">{show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}</button>
        </div>
      </Field>
      <Field label={a.model} hint={custom ? a.modelHintCustom : fmt(a.modelHint, { m: p.model })}><input value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} onKeyDown={enter} disabled={mine} dir="ltr" spellCheck={false} maxLength={100} placeholder={p.model} className="input" /></Field>
      {c.id === "openrouter" && <div role="group" aria-label={a.freeModels} className="flex flex-wrap items-center gap-1.5 text-sm">
        <span className="w-full text-slate-600">{a.freeModels}</span>
        {OPENROUTER_FREE.map(([id, label]) => (
          <button key={id} type="button" dir="ltr" title={id} aria-pressed={f.model.trim() === id} disabled={mine} onClick={() => setF({ ...f, model: id })}
            className={`h-9 rounded-full border px-3 font-semibold ${f.model.trim() === id ? "border-green-700 bg-green-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>{label}</button>))}
      </div>}
      <p className="text-sm text-slate-600">{cents === 0 ? a.priceFree : cents === null ? a.priceUnknown : fmt(a.price, { p: (cents / 100).toLocaleString(lang === "ar" ? "ar-MA" : "fr-FR", { minimumFractionDigits: 2 }) })}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={apply} disabled={busy !== null || !ready} className="btn btn-primary h-11 px-5"><Check className="size-5" aria-hidden />{mine ? a.testing : a.apply}</button>
        {has && <button type="button" onClick={() => onRun(c.id, null)} disabled={busy !== null} className="btn h-11"><PlugZap className="size-4" aria-hidden />{a.test}</button>}
        {c.saved && <button type="button" onClick={onDelete} disabled={busy !== null} className="btn h-11 text-red-700"><Trash2 className="size-4" aria-hidden />{a.del}</button>}
        {p.keyUrl && <a href={p.keyUrl} target="_blank" rel="noreferrer" className="btn h-11 ms-auto"><ExternalLink className="size-4" aria-hidden />{a.open}</a>}
      </div>
      {ok && <p role="status" className="rounded-lg bg-green-100 px-3 py-2 text-sm font-semibold text-green-800">✓ {ok}</p>}
    </section>
  );
}
