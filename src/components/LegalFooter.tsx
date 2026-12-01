import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function LegalFooter() {
  const t = await getTranslations("legal.links");
  return (
    <footer className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-4 gap-y-1 px-4 text-[13px] text-gris">
      {(["aviso-legal", "privacidad", "cookies", "condiciones"] as const).map((s) => (
        <Link key={s} href={`/legal/${s}`} className="underline underline-offset-2">{t(s)}</Link>
      ))}
    </footer>
  );
}
