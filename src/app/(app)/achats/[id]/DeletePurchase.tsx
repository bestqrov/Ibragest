"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deletePurchaseAction } from "../actions";

export function DeletePurchase({ id, label, confirm }: { id: string; label: string; confirm: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn h-12 text-red-700"
      onClick={() => window.confirm(confirm) && start(async () => { if ((await deletePurchaseAction(id)) === "ok") router.push("/achats"); })}>
      <Trash2 className="size-4" aria-hidden />{label}
    </button>
  );
}
