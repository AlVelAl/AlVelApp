/**
 * Direcciones de las esferas y los iconos (/public/art). Llevan la versión publicada (?v=…, ver next.config.ts):
 * el navegador guarda estos dibujos, y así al retocar uno se ve el nuevo en cuanto se publica.
 */
const V = process.env.NEXT_PUBLIC_VERSION_ARTE;

export const burbuja = (nombre: string) => `/art/burbuja-${nombre}.png?v=${V}`;
export const icono = (nombre: string) => `/art/icono-${nombre}.png?v=${V}`;
