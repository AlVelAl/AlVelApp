import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSessionUser, getSettings } from "@/lib/data";
import { PixelIcon } from "./pixel/PixelIcon";

/** Las tres llamadas a la acción del hub y del mapa: Crear cuenta, Hazte socio, Apoya / Dona. */
export async function CallsToAction() {
  const [t, settings, user] = await Promise.all([getTranslations("cta"), getSettings(), getSessionUser()]);
  const base = "pixel-box flex min-h-12 items-center justify-center gap-2 px-3 py-2 text-center font-pixel text-[15px] leading-tight";
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {user ? (
        <Link href="/mi-espacio" className={`${base} bg-papel text-tinta`}>
          <PixelIcon name="miespacio" px={2} color="#26261F" />
          {t("mySpace")}
        </Link>
      ) : (
        <Link href="/registro" className={`${base} bg-papel text-tinta`}>
          <PixelIcon name="miespacio" px={2} color="#26261F" />
          {t("createAccount")}
        </Link>
      )}
      <a href={settings.join_url} target="_blank" rel="noopener noreferrer" className={`${base} bg-oliva text-crema`}>
        <PixelIcon name="star" px={2} color="#F7F2E8" />
        {t("join")}
      </a>
      <a href={settings.donate_url} target="_blank" rel="noopener noreferrer" className={`${base} bg-ocre text-tinta`}>
        <PixelIcon name="heart" px={2} color="#9A4124" />
        {t("donate")}
      </a>
    </div>
  );
}
