"use client";

import { Pencil, Printer, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { deleteProductAction } from "../actions";

export function RowActions({ id, labels }: { id: string; labels: { edit: string; del: string; confirm: string; used: string } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <span className="flex justify-end gap-1 print:hidden">
      <Link href={`/articles/${id}`} className="btn h-9 px-2.5" aria-label={labels.edit} title={labels.edit}><Pencil className="size-4" aria-hidden /></Link>
      <button type="button" disabled={pending} className="btn h-9 px-2.5 text-red-700" aria-label={labels.del} title={labels.del}
        onClick={() => window.confirm(labels.confirm) && start(async () => {
          const r = await deleteProductAction(id);
          if (r === "usedAsComponent") window.alert(labels.used);
          router.refresh();
        })}>
        <Trash2 className="size-4" aria-hidden />
      </button>
    </span>
  );
}

/** Ouvre l'impression du navigateur ; avec auto, dès l'affichage (page ?print=1). */
export function PrintButton({ label, href, auto }: { label: string; href?: string; auto?: boolean }) {
  useEffect(() => { if (auto) window.print(); }, [auto]);
  if (href) return <Link href={href} className="btn h-12 print:hidden"><Printer className="size-4" aria-hidden />{label}</Link>;
  return <button type="button" onClick={() => window.print()} className="btn h-12 print:hidden"><Printer className="size-4" aria-hidden />{label}</button>;
}
