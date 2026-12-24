import localFont from "next/font/local";

/** Fuentes del mapa: pixel solo para títulos y cifras; Nunito para leer. */
export const mapaPixel = localFont({
  src: [
    { path: "../../fonts/pixelify-sans.woff2", weight: "400" },
    { path: "../../fonts/pixelify-sans.woff2", weight: "600" },
  ],
  variable: "--font-mapa-pixel",
  display: "swap",
});
export const mapaTexto = localFont({
  src: [
    { path: "../../fonts/nunito.woff2", weight: "400" },
    { path: "../../fonts/nunito.woff2", weight: "700" },
  ],
  variable: "--font-mapa-texto",
  display: "swap",
});
