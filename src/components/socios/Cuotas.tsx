import { useTranslations } from "next-intl";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { tiposPermitidos, type Accion } from "@/lib/permisos";
import { SOCIO_CUOTA, SOCIO_TIPOS, type SocioTipo } from "@/lib/types";

/** Filas de la comparación: qué hace cada tipo de socio (sale de la tabla de permisos). */
const FILAS: { key: string; accion?: Accion; tipos?: SocioTipo[] }[] = [
  { key: "verTodo", tipos: ["colaborador", "particular", "empresa"] },
  { key: "publicar", accion: "publicar_anuncio" },
  { key: "asesoramiento", accion: "asesoramiento" },
  { key: "descuentos", accion: "usar_descuento" },
  { key: "maquinaria", accion: "maquinaria" },
  { key: "convocatorias", tipos: ["particular", "empresa"] },
  { key: "club", accion: "publicar_descuentos" },
];

const COLOR: Record<SocioTipo, string> = { colaborador: "#3D6E93", particular: "#3E5C2F", empresa: "#B8681E" };

/** Las tres cuotas, una al lado de otra, con lo que incluye cada una. */
export function Cuotas({ elegido, enlace = true }: { elegido?: SocioTipo; enlace?: boolean }) {
  const t = useTranslations("socios");
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {SOCIO_TIPOS.map((tipo) => {
        const on = elegido === tipo;
        return (
          <li key={tipo} className={`pixel-box flex flex-col gap-3 bg-papel p-4 ${on ? "outline outline-[3px] outline-ocre" : ""}`}>
            <div className="flex flex-col gap-0.5">
              <span className="font-pixel text-[20px] leading-tight" style={{ color: COLOR[tipo] }}>{t(`tipos.${tipo}`)}</span>
              <span className="font-pixel text-[28px] leading-none">
                {SOCIO_CUOTA[tipo]} €<span className="text-[15px] text-gris"> / {t("year")}</span>
              </span>
              <span className="text-[14px] text-gris">{t(`tiposHint.${tipo}`)}</span>
            </div>
            <ul className="flex flex-col gap-1.5 text-[15px]">
              {FILAS.map((f) => {
                const tipos = f.tipos ?? tiposPermitidos(f.accion!) ?? SOCIO_TIPOS;
                const si = tipos.includes(tipo);
                return (
                  <li key={f.key} className={`flex items-start gap-2 ${si ? "" : "text-gris line-through decoration-1 opacity-70"}`}>
                    <span className="mt-0.5 shrink-0">
                      <PixelIcon name={si ? "check" : "lock"} px={2} color={si ? "#3E5C2F" : "#8A7F72"} />
                    </span>
                    {t(`filas.${f.key}`)}
                  </li>
                );
              })}
              <li className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0">
                  <PixelIcon name="check" px={2} color="#3E5C2F" />
                </span>
                {t(`mapa.${tipo}`)}
              </li>
            </ul>
            {enlace ? (
              <a href={`?tipo=${tipo}#alta`} className="mt-auto pixel-box-sm bg-oliva px-3 py-2 text-center font-pixel text-[15px] text-crema transition hover:brightness-110">
                {t("pick", { tipo: t(`tipos.${tipo}`) })}
              </a>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
