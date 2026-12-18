import { redirect } from "@/i18n/navigation";

/** Crear una cuenta es hacerse socio: el registro está en Hazte socio. */
export default async function SignUpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/hazte-socio#alta", locale });
}
