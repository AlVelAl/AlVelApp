import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Voucher } from "@/lib/types";
import { icono } from "@/lib/arte";

/**
 * Un vale del talonario del Club AlVelAl: papel con troquel (línea de agujeros), el logo o
 * icono y el nombre del negocio, la ventaja en grande, condiciones, municipio y validez.
 * Los de empresas ecorregenerativas brillan en verde y llevan su distintivo.
 */
export function Vale({ v, muni, link = true }: { v: Voucher; muni?: string | null; link?: boolean }) {
  const t = useTranslations("club");
  const locale = useLocale();
  const eco = v.company.certifications.includes("eco_regenerativa");
  const fecha = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${d}T12:00:00`));
  const big = v.value || t(`kinds.${v.kind}`);
  const cuerpo = (
    <div className={`vale relative flex h-full overflow-hidden ${eco ? "vale-eco" : ""}`}>
      {/* Matriz del vale: logo o icono */}
      <div className="flex w-[84px] shrink-0 flex-col items-center justify-center gap-1 bg-ocre-suave p-2">
        {v.company.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.company.photos[0]} alt="" className="h-14 w-14 rounded-md object-cover" loading="lazy" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={icono("club")} alt="" width={56} height={56} className="pixelated h-14 w-14" />
        )}
        <span className="font-pixel text-[11px] uppercase tracking-wide text-tinta/70">Club AlVelAl</span>
      </div>
      {/* Troquel */}
      <div aria-hidden className="vale-troquel w-[10px] shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-3">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-[14px] font-bold text-gris">{v.company.name}</span>
          {eco ? <span className="rounded bg-[#4F833B] px-1.5 text-[11px] font-bold text-crema">{t("eco")}</span> : null}
          {v.example ? <span className="rounded border border-linea px-1 text-[11px] text-gris">{t("example")}</span> : null}
        </span>
        <span className="font-pixel text-[26px] leading-none text-[#B24E2B]">{big}</span>
        <span className="text-[16px] font-bold leading-snug">{v.title}</span>
        {v.conditions ? <span className="line-clamp-2 text-[13px] text-gris">{v.conditions}</span> : null}
        <span className="mt-auto flex flex-wrap gap-x-3 pt-1 text-[12px] text-gris">
          {muni ? <span>{muni}</span> : null}
          <span>{v.valid_until ? t("until", { date: fecha(v.valid_until) }) : t("noEnd")}</span>
        </span>
      </div>
    </div>
  );
  const ticket = link ? (
    <Link href={`/club/vale/${v.id}`} className="relative z-[1] block h-full transition-transform duration-150 hover:-translate-y-0.5 group-hover:-translate-y-0.5">
      {cuerpo}
    </Link>
  ) : (
    <div className="relative z-[1] h-full">{cuerpo}</div>
  );
  if (!eco) return ticket;
  // Solapa con el sello ecorregenerativo: escondida detrás del vale, asoma por arriba al pasar el ratón.
  return (
    <div className="group relative h-full hover:z-10 focus-within:z-10">
      <div aria-hidden className="vale-solapa pointer-events-none absolute right-4 top-1 z-0 rounded-t-lg px-2.5 pb-3 pt-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/certificacion-ecorregenerativa.png" alt="" width={346} height={113} className="h-11 w-auto" loading="lazy" />
      </div>
      {ticket}
    </div>
  );
}
