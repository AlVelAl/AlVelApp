/**
 * Ajustes del recorrido al hacer scroll del inicio. Se pueden cambiar sin tocar el resto del código.
 */
export const VIAJE = {
  /** Dónde está el arte (fotogramas, bucles, cartas, capas y manifest.json). */
  BASE: "/art/inicio/viaje/",
  /** Píxeles de scroll por cada unidad de peso_scroll de un fotograma (suma de pesos ≈ 3.400 → unos 24.000 px). */
  PX_POR_PESO: 7,
  /** Píxeles de scroll que el recorrido se queda quieto en cada pausa interactiva. */
  PAUSA_PX: 1400,
  /** Fotogramas que se funden por opacidad entre una escena y la siguiente. */
  FUNDIDO: 8,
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
