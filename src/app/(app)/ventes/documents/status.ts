import type { QuoteStatus } from "@/lib/quotes";

export const STATUS_COLORS: Record<QuoteStatus, string> = {
  open: "bg-sky-100 text-sky-800", ordered: "bg-indigo-100 text-indigo-800", delivered: "bg-emerald-100 text-emerald-800", cancelled: "bg-slate-200 text-slate-600",
};
