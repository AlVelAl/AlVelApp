import DATA from "@data/mapa/retornos.json";
import CATS from "@data/mapa/categorias.json";

/** Los cuatro retornos y las noticias, con sus colores del mapa. */
export type RetornoId = "natural" | "economico" | "social" | "inspiracion";
export type Grupo = RetornoId | "noticias";

export const RETORNOS: RetornoId[] = ["natural", "economico", "social", "inspiracion"];
export const GRUPO_COLOR: Record<Grupo, string> = {
  natural: "#6c9c44",
  economico: "#d49a3c",
  social: "#c45c44",
  inspiracion: "#4c74b0",
  noticias: "#8c6cb0",
};

export type Indicador = {
  id: string;
  nombre: string;
  unidad: string;
  valor: number | null;
  hitos: number[];
  icono: string;
  principal?: boolean;
  corto?: string | null;
  /** Valor de ejemplo, pendiente del dato real. */
  ejemplo?: boolean;
};
export type RetornoData = { id: RetornoId; nombre: string; color: string; resumen: string[]; indicadores: Indicador[] };

export const RETORNOS_DATA = DATA.retornos as RetornoData[];

export type Categoria = { id: string; retorno: Grupo; nombre: string; cartel: string; agrupa: boolean; sprite: string | null };
export const CATEGORIAS = CATS.categorias as Categoria[];
export const CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c])) as Record<string, Categoria>;

/** Miles con punto siempre (también 6.000, que toLocaleString deja sin punto). */
function miles(v: number): string {
  const [e, d] = String(Math.round(v * 10) / 10).split(".");
  return e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? `,${d}` : "");
}

/** El objetivo destacado de un retorno (el que lleva "principal"; si no, el primero). */
export function destacado(inds: Indicador[]): Indicador {
  return inds.find((i) => i.principal) ?? inds[0];
}

/** Cada hito es un objetivo en sí mismo: el que toca ahora es el primero que aún no se ha alcanzado.
 *  Cuando se cumple, pasa al siguiente. `hecho` cuando ya se han cumplido todos. */
export function hitoActual(ind: Indicador): { meta: number; valor: number; p: number; hecho: boolean; n: number; total: number } {
  const v = ind.valor ?? 0;
  const k = ind.hitos.findIndex((h) => v < h);
  const hecho = k < 0;
  const meta = hecho ? ind.hitos[ind.hitos.length - 1] : ind.hitos[k];
  return { meta, valor: v, p: Math.min(1, v / meta), hecho, n: hecho ? ind.hitos.length : k + 1, total: ind.hitos.length };
}

/** 294000 → «294.000»; 7500000 € → «7,5 M€». */
export function cifra(v: number, unidad?: string): string {
  if (unidad === "€") {
    if (v >= 1e6) return `${(v / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1 })} M€`;
    return `${miles(v)} €`;
  }
  return miles(v);
}

/** Hito en corto, para el camino: 100000 → «100K», 1000000 → «1M». */
export function hitoCorto(v: number, unidad?: string): string {
  const e = unidad === "€" ? "€" : "";
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1 })}M${e}`;
  if (v >= 1e4) return `${Math.round(v / 1e3)}K${e}`;
  return `${miles(v)}${e}`;
}

const SP = "/art/mapa/sprites";
/** Cartel con poste de una categoría (las que no están en la lista, como «noticia», usan el de evento). */
export const cartel = (kind: string) => `${SP}/interfaz/carteles/${CATEGORIA[kind]?.cartel ?? "evento"}.png`;
export const cartelSinPoste = (kind: string) => `${SP}/interfaz/carteles_sin_poste/${CATEGORIA[kind]?.cartel ?? "evento"}.png`;
export const medallon = (r: RetornoId) => `${SP}/interfaz/retornos/${r}.png`;
export const burbuja = (g: Grupo) => `${SP}/interfaz/burbujas/${g === "noticias" ? "noticia" : g}.png`;
