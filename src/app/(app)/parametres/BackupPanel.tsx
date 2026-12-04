"use client";

import { Archive, DatabaseBackup, Download, Eye, RotateCcw, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Notice } from "@/components/ui";
import type { Dict } from "@/i18n/dictionaries";
import type { BackupRow } from "@/lib/backup";
import { createBackupAction, deleteBackupAction, restoreBackupAction } from "./backupActions";

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

export function BackupPanel({ t, initial, autoBackup }: { t: Dict; initial: BackupRow[]; autoBackup: boolean }) {
  const b = t.settings.backup;
  const [rows, setRows] = useState(initial);
  const [sel, setSel] = useState<string | null>(initial[0]?.id ?? null);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const cur = rows.find((r) => r.id === sel) ?? null;
  const run = (fn: () => Promise<void>) => { setMsg(null); start(fn); };

  return (
    <div className="flex flex-col gap-4">
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
          {rows.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">{b.empty}</p> : (
            <ul role="listbox" aria-label={b.title}>
              {rows.map((r) => (
                <li key={r.id} role="option" aria-selected={sel === r.id} onClick={() => { setSel(r.id); setPreview(false); }}
                  className={`flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-sm last:border-0 ${sel === r.id ? "bg-brand-50 font-semibold text-brand-800" : "hover:bg-slate-50"}`}>
                  <Archive className="size-4 shrink-0 text-slate-400" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  {r.auto && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{b.auto}</span>}
                  <span className="text-xs text-slate-500 tabular-nums">{kb(r.size)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" disabled={pending} className="btn btn-primary h-11"
            onClick={() => run(async () => { const r = await createBackupAction(); if ("rows" in r && r.rows) { setRows(r.rows); setSel(r.rows[0]?.id ?? null); setMsg({ kind: "ok", text: b.created }); } else setMsg({ kind: "err", text: t.common.serverError }); })}>
            <DatabaseBackup className="size-4" aria-hidden />{pending ? t.common.saving : b.create}
          </button>
          <button type="button" disabled={!cur} className="btn h-11" onClick={() => setPreview((v) => !v)}><Eye className="size-4" aria-hidden />{b.preview}</button>
          <a href={cur ? `/api/backup/${cur.id}` : undefined} aria-disabled={!cur} className={`btn h-11 ${cur ? "" : "pointer-events-none opacity-50"}`}><Download className="size-4" aria-hidden />{b.download}</a>
          <button type="button" disabled={!cur || pending} className="btn h-11 text-amber-800"
            onClick={() => cur && window.confirm(b.confirmRestore.replace("{n}", cur.name)) && run(async () => {
              const r = await restoreBackupAction(cur.id);
              setRows(r.rows);
              setMsg("ok" in r ? { kind: "ok", text: b.restored.replace("{n}", r.safety) } : { kind: "err", text: t.common.serverError });
            })}>
            <RotateCcw className="size-4" aria-hidden />{b.restore}
          </button>
          <button type="button" disabled={!cur || pending} className="btn h-11 text-red-700"
            onClick={() => cur && window.confirm(b.confirmDelete) && run(async () => { const r = await deleteBackupAction(cur.id); setRows(r.rows); setSel(r.rows[0]?.id ?? null); })}>
            <Trash2 className="size-4" aria-hidden />{b.delete}
          </button>
        </div>
      </div>
      {preview && cur && (
        <div className="rounded-xl border border-slate-200 p-4 text-sm">
          <p className="mb-2 font-semibold">{cur.name} · {new Date(cur.date).toLocaleString()} · {cur.by}</p>
          <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(cur.counts).map(([k, v]) => <li key={k} className="flex justify-between gap-2 rounded bg-slate-50 px-2 py-1"><span className="text-slate-600">{k}</span><span className="tabular-nums">{v}</span></li>)}
          </ul>
        </div>
      )}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="autoBackup" defaultChecked={autoBackup} className="mt-0.5 size-4" />
        <span><span className="font-medium">{b.autoLabel}</span><span className="block text-xs text-slate-500">{b.autoHint}</span></span>
      </label>
      <p className="text-xs text-slate-500">{b.note}</p>
    </div>
  );
}
