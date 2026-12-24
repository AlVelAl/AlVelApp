import { getTranslations } from "next-intl/server";
import { SECTIONS, type SectionId } from "@/lib/sections";
import { PixelIcon } from "./pixel/PixelIcon";
import { SectionHeader } from "./SectionHeader";
import { CallsToAction } from "./CallsToAction";
import { burbuja } from "@/lib/arte";

/** Pantalla provisional para las secciones que llegan en fases posteriores. */
export async function ComingSoon({ section, withCta = false }: { section: SectionId; withCta?: boolean }) {
  const t = await getTranslations("sections");
  const tc = await getTranslations("comingSoon");
  const sec = SECTIONS.find((s) => s.id === section)!;
  const items = tc.raw(`${section}.items`) as string[];
  return (
    <>
      <SectionHeader bubble={section} title={t(`${section}.long`)} subtitle={tc(`${section}.subtitle`)} />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-6">
        <section className="pixel-box flex flex-col items-center gap-4 bg-papel px-5 py-8 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={burbuja(sec.id)} alt="" width={114} height={114} className="pixelated" />
          <h2 className="font-pixel text-xl">{tc("title")}</h2>
          <p className="max-w-md text-[16px] text-gris">{tc(`${section}.phase`)}</p>
          <ul className="flex w-full max-w-md flex-col gap-2 text-left text-[16px]">
            {items.map((it) => (
              <li key={it} className="flex gap-2">
                <span className="mt-1.5 shrink-0">
                  <PixelIcon name="check" px={2} color="#3E5C2F" />
                </span>
                {it}
              </li>
            ))}
          </ul>
        </section>
        {withCta ? <CallsToAction /> : null}
      </main>
    </>
  );
}
