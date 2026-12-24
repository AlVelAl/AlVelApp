import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { BottomNav } from "@/components/BottomNav";
import { DemoBanner } from "@/components/DemoBanner";
import { LegalFooter } from "@/components/LegalFooter";
import "../globals.css";

// Fuente de títulos: VT323, de estilo VHS/terminal, muy parecida a VCR OSD Mono
// y con licencia abierta (SIL OFL).
const titulos = localFont({
  src: "../../fonts/vt323-400.woff2",
  weight: "400",
  variable: "--font-titulos",
  display: "swap",
});
const lato = localFont({
  src: [
    { path: "../../fonts/lato-400.woff2", weight: "400" },
    { path: "../../fonts/lato-700.woff2", weight: "700" },
  ],
  variable: "--font-lato",
  display: "swap",
});

// Los datos (anuncios, configuración, sesión) cambian a menudo: siempre frescos.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: { default: "Alvelapp", template: "%s · Alvelapp" },
    description: t("description"),
    appleWebApp: { capable: true, title: "Alvelapp", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#3E5C2F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} className={`${titulos.variable} ${lato.variable}`}>
      <head>
        {/* Si ya se vio la pantalla de carga en esta visita, ocultarla antes de pintar. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem("alvelapp-carga-vista"))document.documentElement.classList.add("sin-carga")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>
          <DemoBanner />
          <div>
            {children}
            <LegalFooter />
          </div>
          <BottomNav />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
