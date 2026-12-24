import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Versión de las esferas y los iconos (src/lib/arte.ts): cambia en cada publicación
  env: { NEXT_PUBLIC_VERSION_ARTE: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 8) },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
  // El mapa pesa: que el navegador guarde sus imágenes. Las del dibujo del mapa llevan ?v=<versión> en la dirección
  // (cambia al redibujarlo), así que se pueden guardar un año; los dibujos sueltos, un día (y se renuevan por detrás).
  // Si dos reglas coinciden, manda la de más abajo: la general va primero.
  async headers() {
    return [
      { source: "/art/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/art/mapa/:dir(t|z)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/art/mapa/:file(mapa\\.webp|suelo\\.png|zona-.*)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default withNextIntl(nextConfig);
