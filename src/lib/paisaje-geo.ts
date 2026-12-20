/**
 * Cómo se coloca el paisaje del inicio en la pantalla. Lo comparten el fondo del menú (Paisaje),
 * lo que se mueve encima (VidaPaisaje) y el recorrido al hacer scroll, para que el primer y el
 * último fotograma del recorrido coincidan píxel a píxel con el fondo del menú.
 *
 * - Pantallas anchas (desde 4:5): el paisaje ancho (480×270) ocupa todo el ancho, pegado abajo;
 *   si sobra alto, arriba se ve el color del cielo. Si la pantalla es más ancha que 16:9, se centra
 *   en vertical (se recorta un poco arriba y abajo).
 * - Pantallas verticales: el paisaje alto (240×440), como object-cover pegado abajo.
 */
export const CIELO = "#2F63B0"; // la fila de arriba del cielo de los dos paisajes
export const ANCHO = { w: 480, h: 270 };
export const ALTO = { w: 240, h: 440 };
export const VERTICAL_HASTA = 4 / 5; // por debajo de esta proporción (ancho/alto), paisaje alto

export function encajeAncho(W: number, H: number, w = ANCHO.w, h = ANCHO.h) {
  const scale = W / w;
  const offY = W / H > w / h ? (H - h * scale) / 2 : H - h * scale;
  return { scale, offX: 0, offY };
}

export function encajeAlto(W: number, H: number, w = ALTO.w, h = ALTO.h) {
  const scale = Math.max(W / w, H / h);
  return { scale, offX: (W - w * scale) / 2, offY: H - h * scale };
}
