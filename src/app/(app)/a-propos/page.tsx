import { Topbar } from "@/components/Topbar";
import { getDict } from "@/i18n/server";

export default async function AboutPage() {
  const { lang, t } = await getDict();
  return (
    <>
      <Topbar title={t.modules["a-propos"]} lang={lang} t={t} />
      <main className="p-5 lg:p-7">
        <section className="card max-w-xl p-6">
          <h2 className="text-lg font-bold">{t.app.name}</h2>
          <p className="mt-2 text-slate-600">{t.about.body}</p>
          <p className="mt-4 text-sm text-slate-500">{t.about.version} 1.0.0</p>
        </section>
      </main>
    </>
  );
}
