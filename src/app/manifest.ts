import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Alvelapp",
    short_name: "Alvelapp",
    description: "La app de la comunidad regenerativa de AlVelAl",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F2E8",
    theme_color: "#3E5C2F",
    lang: "es",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
