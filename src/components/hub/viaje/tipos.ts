/** Formato de manifest.json y de los ui.json del recorrido (lo genera el arte; ver LEEME del zip). */
export type Rgb = [number, number, number];

export type Pausa = {
  fotograma: number;
  /** Tramo de demostración del vídeo que en la web no se recorre (ambos incluidos). */
  saltar: number[];
  interaccion: "comarcas" | "cartas" | "iconos_retornos" | "zonas" | "menu";
  /** Bucle que se ve en la pausa con el scroll parado (carpeta, sin {000}). */
  bucle?: string;
};

export type Escena = {
  id: string;
  fotogramas: number;
  ruta: string;
  ui: string;
  peso_scroll: number[];
  pausa?: Pausa;
  bucles_en_reposo?: { desde: number; hasta: number; bucle: string }[];
};

export type Carta = { id: string; titulo: string; color: Rgb; reverso: string; vineta: string; vineta_fotogramas: number; vineta_escala: number };

export type Manifest = {
  escenas: Escena[];
  interacciones: {
    comarcas: { capas: Record<string, string> };
    cartas: { huecos_960: [number, number][]; tam_960: [number, number]; cartas: Carta[] };
    iconos_retornos: { textos: Record<string, string>; nombres: Record<string, string> };
    zonas: {
      chapas_960: Record<string, { nombre: string; texto: string; x: number; y: number }>;
      texto_hover_960: { x: number; y: number; ancho: number };
    };
  };
};

/** Un elemento de interfaz de un fotograma: [tipo, args, kwargs]. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ElementoUI = [string, any[], Record<string, any>];
export type FotogramaUI = ElementoUI[];

export type Cifra = { valor: number; etiqueta: string; formato: "int" | "M" | "K"; pos_960: [number, number] };

/** Ruta con plantilla: "frames/e1/{0000}.webp" → "frames/e1/0007.webp". */
export function rellenar(plantilla: string, n: number) {
  return plantilla.replace(/\{(0+)\}/, (_, ceros: string) => String(n).padStart(ceros.length, "0"));
}
