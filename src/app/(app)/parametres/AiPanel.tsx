"use client";

import { CheckCircle2, AlertTriangle, ExternalLink, Eye, EyeOff, KeyRound, PlugZap, Trash2 } from "lucide-react";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { Field } from "@/components/ui";
import { fmt, type Dict } from "@/i18n/dictionaries";
import type { AiKeyInfo } from "@/lib/aiKey";
import { deleteAiKeyAction, testAiKeyAction, type AiKeyResult } from "./aiActions";

/** Clé API de l'IA : essayée pour de vrai avant d'être enregistrée. La clé n'est jamais réaffichée. */
export function AiPanel({ t, initial }: { t: Dict; initial: AiKeyInfo }) {
  const a = t.settings.aiKey;
  const [info, setInfo] = useState(initial);
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AiKeyResult | null>(null);
  const [del, setDel] = useState(false);

  const test = async (k: string | null) => {
    if (busy || k === "") return;
    setBusy(true); setRes(null);
    const r = await testAiKeyAction(k).catch((): AiKeyResult => ({ info: null, error: "server", saved: false, detail: "" }));
    if (r.info) setInfo(r.info);
    if (r.saved) { setKey(""); setShow(false); }
    setRes(r); setBusy(false);
  };
  const active = info.source !== "none", good = active && info.status === "ok";
  const problem = res?.error ? a.errors[res.error] : null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="flex flex-col gap-4 rounded-xl border border-violet-200 bg-violet-50/60 p-5">
        <p className={`flex items-center gap-2 rounded-lg px-3 py-2.5 font-semibold ${good ? "bg-green-100 text-green-800" : active ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>
          {good ? <CheckCircle2 className="size-5 shrink-0" aria-hidden /> : active ? <AlertTriangle className="size-5 shrink-0" aria-hidden /> : <KeyRound className="size-5 shrink-0" aria-hidden />}
          {!active ? a.none : info.source === "server" ? a.server : fmt(good ? a.on : a.problem, { k: info.last4 })}
        </p>
        <Field label={active ? a.replace : a.label} hint={a.hint}>
          <div className="relative">
            <input value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void test(key.trim()); } }}
              type={show ? "text" : "password"} autoComplete="new-password" spellCheck={false} maxLength={320} dir="ltr" placeholder="sk-ant-…" disabled={busy} className="input pe-11 font-mono" />
            <button type="button" onClick={() => setShow(!show)} aria-label={a.show} title={a.show} className="absolute end-1 top-1 grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">{show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}</button>
          </div>
        </Field>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => test(key.trim())} disabled={busy || !key.trim()} className="btn btn-primary h-12 px-5"><KeyRound className="size-5" aria-hidden />{busy ? a.testing : a.save}</button>
          {active && <button type="button" onClick={() => test(null)} disabled={busy} className="btn h-12"><PlugZap className="size-4" aria-hidden />{a.test}</button>}
          {info.source === "app" && <button type="button" onClick={() => setDel(true)} disabled={busy} className="btn h-12 text-red-700"><Trash2 className="size-4" aria-hidden />{a.del}</button>}
        </div>
        {res && !res.error && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">✓ {res.saved ? a.savedOk : a.testOk}</p>}
        <p className="text-xs text-slate-600">{a.secure}</p>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 p-5 text-sm">
        <h3 className="text-base font-bold">{a.howTitle}</h3>
        <ol className="flex list-decimal flex-col gap-2 ps-5">{a.how.map((x) => <li key={x}>{x}</li>)}</ol>
        <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer" className="btn h-10 self-start"><ExternalLink className="size-4" aria-hidden />{a.open}</a>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600">{a.cost}</p>
      </section>

      {res && problem && <AppDialog title={problem.title} onClose={() => setRes(null)} message={
        <div className="flex flex-col gap-2.5 text-sm">
          <p>{problem.why}</p>
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-blue-900"><b>{a.todo}</b> {problem.fix}</p>
          <p className="font-semibold">{res.saved ? a.keptNew : res.error === "server" ? "" : a.notSaved}</p>
          {res.detail && <p className="text-xs text-slate-500">{a.detail} <span dir="ltr">{res.detail}</span></p>}
        </div>} />}
      {del && <AppDialog title={a.del} message={a.confirmDel} confirmLabel={a.del} cancelLabel={t.common.cancel} busy={busy} onClose={() => setDel(false)}
        onConfirm={async () => { setBusy(true); const i = await deleteAiKeyAction().catch(() => null); setBusy(false); setDel(false); if (i) { setInfo(i); setRes(null); } else setRes({ info: null, error: "server", saved: false, detail: "" }); }} />}
    </div>
  );
}
