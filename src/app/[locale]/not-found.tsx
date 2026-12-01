import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 pt-16 text-center">
      <h1 className="font-pixel text-2xl">{t("title")}</h1>
      <p className="text-[16px] text-gris">{t("text")}</p>
      <Link href="/" className="pixel-box bg-oliva px-5 py-3 font-pixel text-crema">{t("back")}</Link>
    </main>
  );
}
