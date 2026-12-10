import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { deleteProject } from "@/lib/actions/fase3";
import { RetornoChips } from "@/components/fase3/ProjectCard";
import type { Project } from "@/lib/types";

/** Proyectos de AlVelAl: crear, editar y borrar. */
export default async function AdminProjects({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, sb] = await Promise.all([getTranslations("panel3.projects"), createClient()]);
  if (!sb) return null;
  const { data, error } = await sb.from("projects").select("*").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as Project[];
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("intro")}</p>
      {error ? <p className="rounded-lg bg-tierra-suave p-3 text-[15px]">{t("notMigrated")}</p> : null}
      <Link href="/admin/proyectos/nuevo" className="pixel-box flex h-12 items-center justify-center bg-oliva font-pixel text-[16px] text-crema">
        {t("new")}
      </Link>
      <ul className="flex flex-col gap-2">
        {rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-linea bg-papel p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-bold">{p.title}</span>
              <RetornoChips retornos={p.retornos} />
              {!p.published ? <span className="text-[13px] font-bold text-tierra">{t("hidden")}</span> : null}
            </div>
            <Link href={`/admin/proyectos/${p.id}`} className="flex h-10 items-center rounded-lg border-[1.5px] border-linea bg-crema px-3 text-[14px] font-bold">{t("edit")}</Link>
            <Link href={`/alvelal/proyectos/${p.id}`} className="text-[14px] font-bold text-oliva underline underline-offset-4">{t("view")}</Link>
            <form action={deleteProject}>
              <input type="hidden" name="id" value={p.id} />
              <button className="h-10 rounded-lg border-[1.5px] border-tierra px-3 text-[14px] font-bold text-tierra">{t("delete")}</button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
