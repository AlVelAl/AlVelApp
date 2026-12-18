import { redirect } from "@/i18n/navigation";

/** Dirección antigua del panel de Empresas 4R: ahora es el panel del Club AlVelAl. */
export default async function EmpresasAntiguo({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/admin/club", locale });
}
