import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";

export default async function Forbidden() {
  const { lang, t } = await getDict();
  return (
    <>
      <Topbar title={t.common.forbidden.title} lang={lang} t={t} />
      <main className="p-5 lg:p-7">
        <section className="card px-6 py-14 text-center"><p className="text-slate-600">{t.common.forbidden.body}</p></section>
      </main>
    </>
  );
}
