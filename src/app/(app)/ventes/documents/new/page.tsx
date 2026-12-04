import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { todayStr } from "@/components/ui";
import { getDict } from "@/i18n/server";
import { requireSession } from "@/lib/auth";
import { partyOptions } from "@/lib/parties";
import { asQuoteKind } from "@/lib/quotes";
import { QuoteForm } from "../../QuoteForm";

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireSession();
  const kind = asQuoteKind((await searchParams).kind);
  const [{ lang, t }, clients] = await Promise.all([getDict(), partyOptions("client")]);
  return (
    <main className="flex flex-col gap-5 p-5 lg:p-8">
      <PageHead icon={FileText} grad="from-emerald-500 to-green-700" title={kind === "devis" ? t.quotes.newDevis : t.quotes.newCommande} sub={t.quotes.sub}>
        <Link href={`/ventes/documents?kind=${kind}`} className="btn h-12"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.quotes.back}</Link>
      </PageHead>
      <QuoteForm t={t} lang={lang} kind={kind} clients={clients} today={todayStr()} quote={null} />
    </main>
  );
}
