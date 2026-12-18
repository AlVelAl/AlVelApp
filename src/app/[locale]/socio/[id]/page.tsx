import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { SectionHeader } from "@/components/SectionHeader";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEMO_ACCOUNTS } from "@/lib/data";
import type { SocioTipo } from "@/lib/types";

export const dynamic = "force-dynamic";

type Datos = { public_name: string; socio_tipo: SocioTipo; member_status: string; socio_numero: number | null; socio_hasta: string | null; blocked_at: string | null };

async function datos(id: string): Promise<Datos | null> {
  if (id.startsWith("demo-")) {
    const k = id.slice(5);
    if (!(DEMO_ACCOUNTS as readonly string[]).includes(k) || k === "pendiente") return null;
    const tipo = (k === "club" ? "empresa" : k === "admin" ? "colaborador" : k) as SocioTipo;
    return { public_name: `Cuenta de prueba (${k})`, socio_tipo: tipo, member_status: "verificado", socio_numero: 1000 + DEMO_ACCOUNTS.indexOf(k as (typeof DEMO_ACCOUNTS)[number]), socio_hasta: "2027-12-31", blocked_at: null };
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("profiles")
    .select("public_name, socio_tipo, member_status, socio_numero, socio_hasta, blocked_at")
    .eq("id", id)
    .maybeSingle();
  return (data as Datos) ?? null;
}

/**
 * Lo que abre el QR del carné: dice si es un socio verificado de AlVelAl (nombre, tipo y número).
 * Lo mira el negocio del Club antes de aplicar el descuento. No enseña nada más del socio.
 */
export default async function SocioPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const [t, ts, lang, d] = await Promise.all([getTranslations("carne"), getTranslations("socios"), getLocale(), datos(id)]);
  const hoy = new Date().toISOString().slice(0, 10);
  const valido = Boolean(d && d.member_status === "verificado" && !d.blocked_at && (!d.socio_hasta || d.socio_hasta >= hoy));
  return (
    <>
      <SectionHeader bubble="miespacio" title={t("checkTitle")} subtitle={t("checkSubtitle")} />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-6">
        <section className={`pixel-box flex flex-col items-center gap-3 p-6 text-center ${valido ? "bg-oliva text-crema" : "bg-tierra-suave"}`}>
          <PixelIcon name={valido ? "check" : "lock"} px={5} color={valido ? "#FBF5E8" : "#9A4124"} />
          <p className="font-pixel text-[24px] leading-tight">{t(valido ? "valid" : "invalid")}</p>
          {d && valido ? (
            <>
              <p className="text-[20px] font-bold">{d.public_name}</p>
              <p className="text-[17px]">{ts(`tipos.${d.socio_tipo}`)}{d.socio_numero ? ` · Nº ${d.socio_numero}` : ""}</p>
              {d.socio_hasta ? (
                <p className="text-[15px] opacity-90">
                  {t("validUntil", { date: new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(d.socio_hasta)) })}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-[16px]">{t("invalidText")}</p>
          )}
        </section>
        <p className="text-center text-[14px] text-gris">{t("checkHelp")}</p>
      </main>
    </>
  );
}
