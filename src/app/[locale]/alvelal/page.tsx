import { redirect } from "@/i18n/navigation";

/** La asociación ya no tiene página propia ni apartado en el inicio: se va al inicio con la bola «AlVelAl» abierta. */
export default async function AsociacionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/?menu=alvelal", locale });
}
