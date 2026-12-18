import { redirect } from "@/i18n/navigation";

/** Dirección antigua de Empresas 4R: ahora es el Club AlVelAl. */
export default async function ProductosAntiguo({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/club", locale });
}
