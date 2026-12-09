import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ListHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { getSettings } from "@/lib/settings";
import { requireSession } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { getQuote } from "@/lib/quotes";
import { QuoteForm } from "../../../QuoteForm";

export default async function EditQuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  const [{ lang, t }, clients, q] = await Promise.all([getDict(), partyOptions("client"), getQuote(id)]);
  if (!q) notFound();
  if (q.status !== "open") redirect(`/ventes/documents/${id}`);
  return (
    <main className="flex min-h-[calc(100dvh-4rem)] flex-col gap-3 bg-slate-100 p-3 lg:p-5">
      <ListHead icon={FileText} grad="from-emerald-500 to-green-700" title={`${t.quotes.edit} ${q.number}`} sub={t.quotes.sub}>
        <Link href={`/ventes/documents/${id}`} className="btn h-10 text-sm"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.common.back}</Link>
      </ListHead>
      <QuoteForm vatRate={(await getSettings()).vatRate} t={t} lang={lang} kind={q.kind} clients={clients} today={todayStr()} quote={q} />
    </main>
  );
}
