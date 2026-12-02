import { redirect } from "@/i18n/navigation";

/** Dirección antigua de las noticias de AlVelAl (antes estaban en el tablón). */
export default async function AvisoAntiguo({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  redirect({ href: `/noticias/${id}`, locale });
}
