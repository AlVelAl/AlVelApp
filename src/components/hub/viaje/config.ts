/**
 * Ajustes del recorrido al hacer scroll del inicio. Se pueden cambiar sin tocar el resto del código.
 */
export const VIAJE = {
  /** Dónde está el arte (fotogramas, bucles, cartas, capas y manifest.json). */
  BASE: "/art/inicio/viaje/",
  /** Píxeles de scroll por cada unidad de peso_scroll de un fotograma (Miguel, 20-12: más despacio; 7 → 10). */
  PX_POR_PESO: 10,
  /**
   * Tramos que van más despacio que lo que dice manifest.json: [escena, desde, hasta, multiplicador].
   * Miguel, 20-12: «Así nació AlVelAl» tiene que durar unas 4 veces más.
   */
  LENTOS: [["e3_tractor_y_mesa", 181, 231, 4]] as [string, number, number, number][],
  /** Píxeles de scroll que el recorrido se queda quieto en cada pausa interactiva. */
  PAUSA_PX: 1800,
  /**
   * Cuánto se aleja la escena: en el recorrido el dibujo se ve entero dentro de la pantalla, a este
   * tamaño (1 = lo más grande que cabe), con el resto relleno de una versión borrosa de la escena.
   * Al salir del menú y al volver a él pasa poco a poco del tamaño del fondo del menú a este.
   */
  ZOOM: 0.88,
  /** Fotogramas que se funden por opacidad entre una escena y la siguiente (con una curva suave). */
  FUNDIDO: 16,
  /** Con el scroll parado este tiempo, empiezan los bucles en reposo (ms). */
  REPOSO_MS: 250,
  /** Velocidad de los bucles (fotogramas por segundo). */
  BUCLE_FPS: 12,
  /** Fundido al volver del bucle a la secuencia al retomar el scroll (ms). */
  FUNDIDO_BUCLE_MS: 150,
  /** Aviso «Sigue deslizando» si el scroll se para este tiempo fuera de una pausa (ms). */
  AVISO_MS: 3000,
  /** Distancia a una pausa desde la que, al pararse, el scroll se acerca solo a ella (px). */
  SNAP_PX: 650,
  /** Fotogramas decodificados que se guardan en memoria a la vez (cada uno ≈ 0,5 MB). */
  CACHE_FOTOGRAMAS: 160,
  /** Descargas de fotogramas a la vez. */
  DESCARGAS: 6,
} as const;
