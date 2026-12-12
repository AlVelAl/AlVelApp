import { Nunito, Pixelify_Sans } from "next/font/google";

/** Fuentes del mapa: pixel solo para títulos y cifras; Nunito para leer. */
export const mapaPixel = Pixelify_Sans({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-mapa-pixel", display: "swap" });
export const mapaTexto = Nunito({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mapa-texto", display: "swap" });
