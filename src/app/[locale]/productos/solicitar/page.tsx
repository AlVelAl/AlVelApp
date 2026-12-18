import { redirect } from "@/i18n/navigation";

/** Dirección antigua: pedir entrar ahora es «Solicitar formar parte del Club AlVelAl». */
export default async function SolicitarAntiguo({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/club/solicitar", locale });
}
