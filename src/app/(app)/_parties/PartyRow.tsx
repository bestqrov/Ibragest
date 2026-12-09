"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { PartyKind } from "@/lib/parties";
import { deletePartyAction } from "./actions";

/** Ligne de la liste : clic droit = menu Modifier / Supprimer (avec confirmation). */
export function PartyRow({ kind, id, name, className, children }: { kind: PartyKind; id: string; name: string; className: string; children: React.ReactNode }) {
  const router = useRouter();
  const base = kind === "client" ? "/clients" : "/fournisseurs";
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!menu) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [menu]);

  const remove = () => {
    setMenu(null);
    if (!confirm(`Supprimer « ${name} » ?`)) return;
    start(async () => {
      const r = await deletePartyAction(kind, id);
      if (r === "ok") router.refresh();
      else setErr(r === "used" ? "Impossible : il a des opérations, des versements ou un solde." : "Introuvable.");
    });
  };

  return (
    <tr className={`${className} ${menu ? "bg-blue-100" : ""} ${pending ? "opacity-50" : ""}`}
      onContextMenu={(e) => { e.preventDefault(); setErr(""); setMenu({ x: e.clientX, y: e.clientY }); }}>
      {children}
      {(menu || err) && (
        <td className="p-0">
          {menu && <>
            <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} />
            <div role="menu" style={{ top: menu.y, left: menu.x }} className="fixed z-50 flex min-w-44 flex-col rounded-lg border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-2xl">
              <div className="truncate border-b border-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">{name}</div>
              <button type="button" role="menuitem" autoFocus onClick={() => { setMenu(null); router.push(`${base}/${id}/edit`); }}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-start hover:bg-blue-600 hover:text-white"><Pencil className="size-4" aria-hidden />Modifier</button>
              <button type="button" role="menuitem" onClick={remove}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-start text-red-700 hover:bg-red-600 hover:text-white"><Trash2 className="size-4" aria-hidden />Supprimer</button>
            </div>
          </>}
          {err && <span role="alert" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-lg" onClick={() => setErr("")}>{err}</span>}
        </td>
      )}
    </tr>
  );
}
