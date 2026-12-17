import DATA from "@data/mapa/retornos.json";
import CATS from "@data/mapa/categorias.json";
import EN from "@data/mapa/en.json";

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

export type Lang = "es" | "en";
type RetornoEn = { nombre: string; resumen: string[]; indicadores: Record<string, { nombre: string; unidad: string }> };
const RET_EN = EN.retornos as Record<string, RetornoEn>;
/** Los retornos con sus textos en el idioma de la página (en inglés, de data/mapa/en.json; lo que falte, en español). */
export function retornosData(lang: Lang): RetornoData[] {
  if (lang === "es") return RETORNOS_DATA;
  return RETORNOS_DATA.map((r) => {
    const e = RET_EN[r.id];
    if (!e) return r;
    return {
      ...r, nombre: e.nombre ?? r.nombre, resumen: e.resumen ?? r.resumen,
      indicadores: r.indicadores.map((i) => ({ ...i, nombre: e.indicadores[i.id]?.nombre ?? i.nombre, unidad: e.indicadores[i.id]?.unidad ?? i.unidad })),
    };
  });
}
/** Nombre y descripción de un hito del territorio en inglés (si los hay). */
export const HITO_EN = EN.hitos as Record<string, { nombre: string; descripcion: string }>;
export const COMARCA_EN = EN.comarcas as Record<string, string>;

/** tambien: otros retornos en cuya leyenda sale también (p. ej. el técnico agrícola, también en el natural). */
export type Categoria = { id: string; retorno: Grupo; nombre: string; cartel: string; agrupa: boolean; sprite: string | null; tambien?: Grupo[] };
export const CATEGORIAS = CATS.categorias as Categoria[];
export const CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c])) as Record<string, Categoria>;
/** Si una categoría sale en la leyenda de un retorno (el suyo o uno de «tambien»). */
export const enRetorno = (c: Categoria | undefined, g: Grupo) => !!c && (c.retorno === g || !!c.tambien?.includes(g));

/** Miles con punto siempre (también 6.000, que toLocaleString deja sin punto); en inglés, con coma (6,000). */
function miles(v: number, lang: Lang = "es"): string {
  const [e, d] = String(Math.round(v * 10) / 10).split(".");
  const [m, c] = lang === "en" ? [",", "."] : [".", ","];
  return e.replace(/\B(?=(\d{3})+(?!\d))/g, m) + (d ? `${c}${d}` : "");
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
export function cifra(v: number, unidad?: string, lang: Lang = "es"): string {
  if (unidad === "€") {
    if (v >= 1e6) return `${(v / 1e6).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { maximumFractionDigits: 1 })} M€`;
    return `${miles(v, lang)} €`;
  }
  return miles(v, lang);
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
/** Carteles que no son de una categoría propia (la vía verde comparte categoría con el tren, pero lleva su bici). */
const CARTELES_SUELTOS = new Set(["via_verde"]);
const nombreCartel = (kind: string) => CATEGORIA[kind]?.cartel ?? (CARTELES_SUELTOS.has(kind) ? kind : "evento");
export const cartel = (kind: string) => `${SP}/interfaz/carteles/${nombreCartel(kind)}.png`;
export const cartelSinPoste = (kind: string) => `${SP}/interfaz/carteles_sin_poste/${nombreCartel(kind)}.png`;
export const medallon = (r: RetornoId) => `${SP}/interfaz/retornos/${r}.png`;
export const burbuja = (g: Grupo) => `${SP}/interfaz/burbujas/${g === "noticias" ? "noticia" : g}.png`;
