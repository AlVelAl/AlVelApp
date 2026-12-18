import { redirect } from "@/i18n/navigation";

/** La asociación ya no tiene página propia: está en el inicio, al bajar. */
export default async function AsociacionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/#asociacion", locale });
}
