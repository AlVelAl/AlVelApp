import QRCode from "qrcode";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { siteUrl } from "@/lib/email";
import type { Profile } from "@/lib/types";

const COLOR = { colaborador: "#3D6E93", particular: "#3E5C2F", empresa: "#B8681E" } as const;

/**
 * Carné de socio digital: nombre, tipo, número, válido hasta y un código QR. Se enseña
 * en los negocios del Club para usar un descuento; el QR abre una página que confirma
 * que el carné es de un socio verificado.
 */
export async function Carne({ profile }: { profile: Profile }) {
  const [t, locale] = await Promise.all([getTranslations("carne"), getLocale()]);
  const url = `${siteUrl()}/socio/${profile.id}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#26261F", light: "#FBF5E8" } });
  const color = COLOR[profile.socio_tipo];
  const hasta = profile.socio_hasta
    ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(profile.socio_hasta))
    : null;
  return (
    <div className="pixel-box mx-auto w-full max-w-sm overflow-hidden bg-papel" role="group" aria-label={t("title")}>
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-crema" style={{ background: color }}>
        <Image src="/brand/alvelal-blanco.webp" alt="AlVelAl" width={900} height={349} className="h-auto w-24" />
        <span className="font-pixel text-[15px] uppercase tracking-wide">{t("title")}</span>
      </div>
      <div className="flex items-center gap-4 p-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[13px] text-gris">{t("name")}</span>
          <span className="break-words font-pixel text-[20px] leading-tight">{profile.public_name}</span>
          <span className="pt-1 text-[13px] text-gris">{t("type")}</span>
          <span className="font-bold" style={{ color }}>{t(`tipos.${profile.socio_tipo}`)}</span>
          {profile.socio_numero ? (
            <>
              <span className="pt-1 text-[13px] text-gris">{t("number")}</span>
              <span className="font-pixel text-[18px]">Nº {profile.socio_numero}</span>
            </>
          ) : null}
          {hasta ? <span className="pt-1 text-[13px] text-gris">{t("validUntil", { date: hasta })}</span> : null}
        </div>
        <div
          className="w-28 shrink-0 rounded-md border-2 border-linea bg-[#FBF5E8] p-1 [&_svg]:h-auto [&_svg]:w-full"
          role="img"
          aria-label={t("qr")}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
      <p className="border-t-2 border-dashed border-linea px-4 py-2 text-[13px] text-gris">{t("help")}</p>
    </div>
  );
}
