import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function LegalFooter() {
  const t = await getTranslations("legal.links");
  return (
    <footer className="mx-auto mt-6 flex w-fit max-w-[calc(100%-2rem)] flex-wrap justify-center gap-x-4 gap-y-1 rounded-2xl bg-papel/85 px-4 py-1.5 text-[13px] text-gris backdrop-blur-sm">
      {(["aviso-legal", "privacidad", "cookies", "condiciones"] as const).map((s) => (
        <Link key={s} href={`/legal/${s}`} className="underline underline-offset-2">{t(s)}</Link>
      ))}
    </footer>
  );
}
