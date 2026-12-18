import { redirect } from "@/i18n/navigation";

/** Dirección antigua de la ficha de una empresa: ahora está en el Club AlVelAl. */
export default async function FichaAntigua({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  redirect({ href: `/club/${encodeURIComponent(id)}`, locale });
}
