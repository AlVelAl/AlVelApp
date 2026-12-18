import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { paraClave, type Motivo } from "@/lib/permisos";
import type { SocioTipo } from "@/lib/types";

const DESTINO: Record<Motivo, string | null> = {
  hazteSocio: "/hazte-socio",
  pendiente: "/mi-espacio",
  tipo: "/hazte-socio#cambiar",
  eco: "/servicios/certificacion",
  club: "/club/solicitar",
  bloqueado: null,
};

/**
 * Lo que no puedes usar todavía: un candado y un texto corto («Para socios particulares
 * y empresa») que lleva a Hazte socio (o a lo que falte: verificar la cuenta, la
 * certificación ecorregenerativa, entrar en el Club).
 */
export function Candado({
  motivo,
  para,
  accion,
  className = "",
  grande = false,
}: {
  motivo: Motivo;
  para: SocioTipo[];
  /** Qué está cerrado («Publicar anuncio»). Sale en grande encima del texto. */
  accion?: string;
  className?: string;
  /** Recuadro grande (en lugar de una línea). */
  grande?: boolean;
}) {
  const t = useTranslations("socios.candado");
  const texto = motivo === "hazteSocio" || motivo === "tipo" ? t(`para.${paraClave(para)}`) : t(`motivo.${motivo}`);
  const href = DESTINO[motivo];
  const cta = motivo === "bloqueado" ? null : t(`cta.${motivo}`);
  const contenido = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-tinta/10">
        <PixelIcon name="lock" px={2.5} color="#5B4A3A" />
      </span>
      <span className="flex min-w-0 flex-col">
        {accion ? <span className="font-pixel text-[16px] leading-tight text-tinta">{accion}</span> : null}
        <span className="text-[14px] font-bold text-gris">{texto}</span>
        {cta ? <span className="text-[14px] font-bold text-oliva underline underline-offset-4">{cta}</span> : null}
      </span>
    </>
  );
  const cls = `${grande ? "pixel-box p-4" : "pixel-box-sm px-3 py-2"} flex items-center gap-3 bg-papel text-left ${className}`;
  return href ? (
    <Link href={href} className={`${cls} transition hover:brightness-105`}>
      {contenido}
    </Link>
  ) : (
    <div className={cls}>{contenido}</div>
  );
}
