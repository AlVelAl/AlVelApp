import EMPRESAS from "@data/mapa/empresas.json";
import HITOS from "@data/mapa/hitos_territorio.json";
import DESTACADOS from "@data/mapa/proyectos_destacados.json";
import RUTAS from "@data/mapa/rutas.json";

/** Esquema común de un punto en los JSON de data/mapa. */
export type PuntoMapa = {
  id: string;
  nombre: string;
  retorno: string;
  categoria: string;
  lat: number | null;
  lon: number | null;
  municipio: string | null;
  sprite: string | null;
  descripcion: string;
  enlace: string | null;
  foto: string | null;
  verificar_ubicacion: boolean;
  /** Cartel distinto al de su categoría (p. ej. bodegas con el de bodega). */
  cartel?: string;
};
export type Ruta = {
  id: string; nombre: string; categoria: string; sprite: string; sprite_izquierda: string;
  velocidad_px_s: number; bucle: boolean; puntos: [number, number][];
};

export const EMPRESAS_MAPA = EMPRESAS.empresas as PuntoMapa[];
export const HITOS_TERRITORIO = HITOS.hitos as PuntoMapa[];
export const CARCAVAS_ZONAS = HITOS.carcavas_zonas as string[];
export const DESTACADOS_FIJOS = DESTACADOS.fijos as PuntoMapa[];
export const SPRITES_POR_CATEGORIA = DESTACADOS.sprites_por_categoria as Record<string, { sprite: string; max?: number }>;
export const RUTAS_MAPA = RUTAS.rutas as Ruta[];
