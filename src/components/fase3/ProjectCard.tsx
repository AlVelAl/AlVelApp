import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { RETORNO_COLOR, type Municipality, type Project } from "@/lib/types";
import { municipalityName } from "@/lib/format";
import { PixelIcon } from "../pixel/PixelIcon";

export async function RetornoChips({ retornos }: { retornos: Project["retornos"] }) {
  const t = await getTranslations("asociacion.returns");
  return (
    <span className="flex flex-wrap gap-1">
      {retornos.map((r) => (
        <span key={r} className="rounded-md px-1.5 text-[12px] font-bold leading-5 text-crema" style={{ background: RETORNO_COLOR[r] }}>
          {t(`${r}.title`)}
        </span>
      ))}
    </span>
  );
}

function stripe(colors: string[]) {
  const c = colors.length ? colors : ["#3E5C2F"];
  return `linear-gradient(90deg, ${c.map((x, i) => `${x} ${(i * 100) / c.length}% ${((i + 1) * 100) / c.length}%`).join(", ")})`;
}

/** Tarjeta de un proyecto de AlVelAl en la lista. */
export async function ProjectCard({ p, municipalities }: { p: Project; municipalities: Municipality[] }) {
  const where = p.place || municipalityName(municipalities, p.municipality_id);
  return (
    <Link href={`/alvelal/proyectos/${p.id}`} className="pixel-box flex h-full flex-col overflow-hidden bg-papel">
      {p.photos[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.photos[0]} alt="" className="h-36 w-full object-cover" />
      ) : (
        <span
          aria-hidden
          className="block h-3 w-full"
          style={{ background: stripe(p.retornos.map((r) => RETORNO_COLOR[r])) }}
        />
      )}
      <span className="flex flex-1 flex-col gap-1.5 p-3">
        <RetornoChips retornos={p.retornos} />
        <span className="font-pixel text-[19px] leading-tight">{p.title}</span>
        <span className="line-clamp-3 text-[15px] text-gris">{p.summary}</span>
        {where ? (
          <span className="mt-auto flex items-center gap-1 pt-1 text-[14px]">
            <PixelIcon name="pin" px={1.5} color="#3E5C2F" />
            {where}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
