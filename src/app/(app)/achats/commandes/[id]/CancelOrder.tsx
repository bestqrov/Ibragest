"use client";

import { XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cancelSupplierOrderAction } from "../actions";

export function CancelOrder({ id, label, confirm }: { id: string; label: string; confirm: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn h-12 text-red-700"
      onClick={() => window.confirm(confirm) && start(async () => { await cancelSupplierOrderAction(id); router.refresh(); })}>
      <XCircle className="size-4" aria-hidden />{label}
    </button>
  );
}
