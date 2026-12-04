"use client";

import { Gift } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { redeemLoyaltyAction } from "./actions";

export function RedeemLoyalty({ partyId, label, confirm }: { partyId: string; label: string; confirm: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn h-10 w-full text-amber-800"
      onClick={() => window.confirm(confirm) && start(async () => { await redeemLoyaltyAction(partyId); router.refresh(); })}>
      <Gift className="size-4" aria-hidden />{label}
    </button>
  );
}
