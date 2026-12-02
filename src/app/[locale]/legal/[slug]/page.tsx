import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SectionHeader } from "@/components/SectionHeader";
import { LEGAL, LEGAL_SLUGS } from "@/content/legal";

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }));
}

export default async function LegalPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const docs = LEGAL[locale === "en" ? "en" : "es"];
  const doc = docs[slug as keyof typeof docs];
  if (!doc) notFound();
  const t = await getTranslations("legal");
  return (
    <>
      <SectionHeader title={doc.title} />
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pt-5">
        <p className="rounded-xl border-[1.5px] border-tierra bg-tierra-suave p-3 text-[15px] font-bold text-tierra">{t("pendingReview")}</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="flex flex-col gap-2">
            <h2 className="font-pixel text-lg">{s.h}</h2>
            {s.p.map((p) => (
              <p key={p} className="text-[16px] leading-relaxed">{p}</p>
            ))}
          </section>
        ))}
      </main>
    </>
  );
}
