"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { VIAJE } from "./config";
import { rellenar, type Carta, type Cifra, type ElementoUI, type Manifest, type Rgb } from "./tipos";

/**
 * Interfaz del recorrido: lo que va en HTML encima de los fotogramas (textos, chapas, fichas,
 * iconos, cartas, contadores, logo…), en el lienzo de referencia de 960×540. Cada fotograma trae en
 * su ui.json la lista exacta de elementos con sus parámetros ya resueltos (opacidad, escala…).
 */

export const ORO: Rgb = [232, 182, 74];
const BORDE = "#1c1622";
export const rgb = (c: Rgb | undefined, def = "#ffffff") => (c ? `rgb(${c[0]} ${c[1]} ${c[2]})` : def);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Curva suave para las apariciones y desapariciones (Miguel, 20-12: «algo más sutil»). */
export const suave = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Colores de los retornos (los de las chapas del arte). */
export const COLOR_RETORNO: Record<string, Rgb> = {
  natural: [106, 154, 60],
  economico: [214, 150, 52],
  social: [196, 84, 62],
  inspiracion: [74, 122, 190],
};

export type CtxUI = {
  m: Manifest;
  cifras: Cifra[];
  /** Traduce un texto del arte (castellano) con t(...). */
  tx: (texto: string) => string;
  /** Texto de la interfaz propia del recorrido (claves de messages.viaje). */
  tv: (clave: string, valores?: Record<string, string | number>) => string;
  /** Capas de luz de las zonas (máscara aclarada con borde), ya preparadas. */
  luces: Record<string, string>;
  /** Interacción activa (en una pausa) y lo que hay bajo el ratón. */
  interaccion?: string;
  hover: string | null;
  setHover: (h: string | null) => void;
  /** Reloj para lo que se anima con el tiempo en las pausas (cartas). */
  ahora: number;
  reducido: boolean;
};

/** Texto flotante en VT323 con contorno oscuro grueso y sombra, sin cuadro detrás. */
export function PText({ texto, x, y, kw, mult = 1 }: { texto: ReactNode; x: number; y: number; kw: Record<string, unknown>; mult?: number }) {
  const size = (kw.size as number) ?? 24;
  const maxw = kw.maxw as number | undefined;
  const borde = kw.outline ? rgb(kw.outline as Rgb) : BORDE;
  const sombra = kw.shadow !== false;
  const align = (kw.align as CSSProperties["textAlign"]) ?? "center";
  const scale = (kw.scale as number) ?? 1;
  const alpha = suave(((kw.alpha as number) ?? 1) * mult);
  if (alpha <= 0.002) return null;
  const tx = maxw ? (align === "left" ? "0" : align === "right" ? "-100%" : "-50%") : "-50%";
  return (
    <div
      className="viaje-texto"
      style={{
        left: x,
        top: y,
        width: maxw,
        fontSize: size,
        color: rgb(kw.color as Rgb | undefined),
        opacity: alpha,
        textAlign: maxw ? align : "center",
        whiteSpace: maxw ? "normal" : "nowrap",
        transform: `translate(${tx}, ${kw.anchor_mid ? "-50%" : "0"}) scale(${scale})`,
        ["--borde" as string]: borde,
        ["--sombra" as string]: sombra ? "0 4px 0 rgb(0 0 0 / 0.38)" : "0 0 0 transparent",
      }}
    >
      {texto}
    </div>
  );
}

/** Chapa de color: pastilla pixelada con borde oscuro, filo claro y sombra. */
export function Chapa({ texto, x, y, color, size = 22, alpha = 1, scale = 1, onEnter, onLeave, activa, latido }: {
  texto: string; x: number; y: number; color: Rgb; size?: number; alpha?: number; scale?: number;
  onEnter?: () => void; onLeave?: () => void; activa?: boolean;
  /** Turno en el «latido» que llama la atención (crece y encoge por turnos); sin él, quieta. */
  latido?: number;
}) {
  if (alpha <= 0.002 || scale <= 0.001) return null;
  return (
    <div
      className={latido !== undefined ? "viaje-chapa viaje-latido" : "viaje-chapa"}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      style={{
        left: x,
        top: y,
        fontSize: size,
        opacity: suave(alpha),
        background: rgb(color),
        transform: `translate(-50%, -50%) scale(${scale * (activa ? 1.12 : 1)})`,
        pointerEvents: onEnter ? "auto" : "none",
        cursor: onEnter ? "pointer" : undefined,
        animationDelay: latido !== undefined ? `${latido * 0.9}s` : undefined,
      }}
    >
      {texto}
    </div>
  );
}

/** Ficha clara de papel/pergamino con franja de color. */
export function Ficha({ titulo, cuerpo, caja, color, size = 19, alpha = 1, extra }: {
  titulo: ReactNode; cuerpo: ReactNode; caja: [number, number, number, number]; color: Rgb; size?: number; alpha?: number; extra?: ReactNode;
}) {
  const [x0, y0, x1, y1] = caja;
  return (
    <div className="viaje-ficha" style={{ left: x0, top: y0, width: x1 - x0, minHeight: y1 - y0, opacity: suave(alpha), ["--franja" as string]: rgb(color) }}>
      <div className="viaje-ficha-titulo" style={{ fontSize: size + 7 }}>{titulo}</div>
      <div style={{ fontSize: size }} className="leading-[1.05]">{cuerpo}</div>
      {extra}
    </div>
  );
}

// ---------- Cartas de los retos ----------
const vinetas = new Map<string, HTMLImageElement[]>();
function imgsVineta(c: Carta) {
  let l = vinetas.get(c.id);
  if (!l) {
    l = Array.from({ length: c.vineta_fotogramas }, (_, i) => {
      const im = new Image();
      im.src = VIAJE.BASE + rellenar(c.vineta, i);
      return im;
    });
    vinetas.set(c.id, l);
  }
  return l;
}

/** Descarga de antemano las viñetas de las cartas (se llama al acercarse a esa escena). */
export function precargarVinetas(cartas: Carta[]) {
  cartas.forEach((c) => imgsVineta(c));
}

function Vineta({ carta, f }: { carta: Carta; f: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, setListo] = useState(0);
  useEffect(() => {
    const l = imgsVineta(carta);
    let vivo = true;
    l.forEach((im) => !im.complete && im.addEventListener("load", () => vivo && setListo((n) => n + 1), { once: true }));
    return () => {
      vivo = false;
    };
  }, [carta]);
  useEffect(() => {
    const cv = ref.current;
    // El fotograma pedido o, si aún no ha llegado, el más cercano que ya esté cargado
    const l = imgsVineta(carta);
    const k = Math.max(0, Math.min(carta.vineta_fotogramas - 1, f));
    let im: HTMLImageElement | undefined;
    for (let d = 0; d < l.length && !im; d++) {
      for (const j of [k - d, k + d]) {
        const c = l[j];
        if (c?.complete && c.naturalWidth) {
          im = c;
          break;
        }
      }
    }
    if (!cv || !im) return;
    const g = cv.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(im, 0, 0);
  });
  return <canvas ref={ref} width={64} height={44} className="viaje-vineta" style={{ width: 64 * carta.vineta_escala, height: 44 * carta.vineta_escala }} />;
}

export function CartaReto({ ctx, args, mult }: { ctx: CtxUI; args: number[]; mult: number }) {
  const [idx, , reparto, vineta, giro, opacidad] = args;
  const it = ctx.m.interacciones.cartas;
  const carta = it.cartas[idx];
  const hueco = it.huecos_960[idx];
  if (!carta || !hueco) return null;
  const [w, h] = it.tam_960;
  const op = suave(opacidad * mult);
  if (op <= 0.002 || reparto <= 0) return null;
  const interactiva = ctx.interaccion === "cartas";
  const n = carta.vineta_fotogramas;
  let f = Math.round(clamp01(vineta) * (n - 1));
  let flota = 0;
  let vuelta = giro;
  if (interactiva) {
    // Ya repartida: la viñeta acaba y hace un bucle suave por sus últimos fotogramas; la carta flota
    // un poco y, al pasar el ratón, gira y enseña el reverso.
    const t = ctx.ahora / 1000;
    if (!ctx.reducido) {
      const cola = 12;
      const k = Math.floor(t * 8 + idx * 5) % (cola * 2);
      f = n - 1 - (k < cola ? k : cola * 2 - 1 - k);
      flota = Math.sin(t * 1.6 + idx * 1.3) * 3;
    } else f = n - 1;
    vuelta = ctx.hover === carta.id ? 1 : 0;
  }
  // Reparto: desde el mazo (abajo, en el centro) hasta su hueco, girando un poco
  const x = lerp(480, hueco[0], reparto);
  const y = lerp(640, hueco[1], reparto) + flota;
  const rot = (1 - reparto) * (idx % 2 ? 14 : -14);
  return (
    <div
      className="viaje-carta"
      onPointerEnter={interactiva ? () => ctx.setHover(carta.id) : undefined}
      onPointerLeave={interactiva ? () => ctx.setHover(null) : undefined}
      style={{
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        opacity: op,
        transform: `rotate(${rot}deg) scale(${lerp(0.7, 1, reparto)})`,
        pointerEvents: interactiva ? "auto" : "none",
      }}
    >
      <div className="viaje-carta-giro" style={{ transform: `rotateY(${vuelta * 180}deg)`, transition: interactiva && !ctx.reducido ? "transform 450ms cubic-bezier(.3,.7,.3,1)" : "none" }}>
        <div className="viaje-carta-cara">
          <div className="viaje-carta-cabecera" style={{ background: rgb(carta.color) }}>{ctx.tx(carta.titulo)}</div>
          <Vineta carta={carta} f={f} />
        </div>
        <div className="viaje-carta-cara viaje-carta-reverso">
          <div className="viaje-carta-cabecera" style={{ background: rgb(carta.color) }}>{ctx.tx(carta.titulo)}</div>
          <p>{ctx.tx(carta.reverso)}</p>
        </div>
      </div>
    </div>
  );
}

// ---------- Contadores de rodillo ----------
const ETIQUETA_ANCHO = 140; // como .viaje-rodillo-etiqueta
/** Posición (0–10) de cada tambor para un valor, con el arrastre de un cuentakilómetros. */
function tambores(unidades: number, n: number) {
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const p = Math.pow(10, k);
    const d = Math.floor(unidades / p) % 10;
    let frac: number;
    if (k === 0) frac = unidades - Math.floor(unidades);
    else {
      const resto = unidades % p;
      frac = resto > p - 1 ? resto - (p - 1) : 0;
    }
    out.unshift(d + frac);
  }
  return out;
}

function Tambores({ valor, digitos, decimales = 0, miles = false, alto }: { valor: number; digitos: number; decimales?: number; miles?: boolean; alto: number }) {
  const pos = tambores(Math.max(0, valor) * Math.pow(10, decimales), digitos);
  const celdas: ReactNode[] = [];
  pos.forEach((p, i) => {
    const desdeDerecha = digitos - i; // 1 = unidades (o el decimal)
    celdas.push(
      <span key={i} className="viaje-tambor" style={{ height: alto, width: alto * 0.62 }}>
        <span className="viaje-tambor-tira" style={{ transform: `translateY(${-p * alto}px)` }}>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, j) => (
            <span key={j} style={{ height: alto, lineHeight: `${alto}px` }}>{d}</span>
          ))}
        </span>
      </span>,
    );
    const quedan = desdeDerecha - 1 - decimales;
    if (decimales && desdeDerecha - 1 === decimales) celdas.push(<span key={`c${i}`} className="viaje-sep">,</span>);
    else if (miles && quedan > 0 && quedan % 3 === 0) celdas.push(<span key={`m${i}`} className="viaje-sep">.</span>);
  });
  return <>{celdas}</>;
}

export function Rodillo({ ctx, args, kw, i, mult }: { ctx: CtxUI; args: unknown[]; kw: Record<string, number>; i: number; mult: number }) {
  const [x, y, val, fmt0, label, a, , final] = args as [number, number, number, string, string, number, number, number];
  const cifra = ctx.cifras[i];
  const fmt = (cifra?.formato ?? fmt0) as Cifra["formato"];
  const objetivo = cifra?.valor ?? final;
  const valor = final ? (val / final) * objetivo : 0;
  const alpha = suave(a * mult);
  if (alpha <= 0.002) return null;
  const decimales = fmt === "M" ? 1 : 0;
  const digitos = String(Math.round(objetivo * Math.pow(10, decimales))).length;
  const sc = (kw.sc ?? 1) * (1 + (kw.pop ?? 0) * 0.14);
  const medio = (ETIQUETA_ANCHO / 2) * sc;
  const desplaza = Math.max(0, 6 - (x - medio)) + Math.min(0, 954 - (x + medio));
  const sufijo = fmt === "M" ? ctx.tv("sufijoM") : fmt === "K" ? ctx.tv("sufijoK") : "";
  return (
    <div
      className={kw.flota ? "viaje-rodillo viaje-flota" : "viaje-rodillo"}
      style={{ left: x, top: y, opacity: alpha, transform: `translateX(-50%) scale(${sc})`, animationDelay: kw.flota ? `${-((i * 0.61) % 3.2)}s` : undefined }}
    >
      <div className="viaje-marco">
        <Tambores valor={valor} digitos={digitos} decimales={decimales} miles={fmt !== "M"} alto={26} />
        {sufijo ? <span className="viaje-sufijo">{sufijo}</span> : null}
      </div>
      {/* La etiqueta no se sale del lienzo por los lados */}
      <div className="viaje-rodillo-etiqueta" style={{ transform: `translateX(${desplaza / sc}px)` }}>{ctx.tx(cifra?.etiqueta ?? label)}</div>
    </div>
  );
}

export function RodilloAnio({ args, kw, mult }: { args: number[]; kw: Record<string, number>; mult: number }) {
  const [x, y, anio] = args;
  const alpha = suave((kw.a ?? 1) * mult);
  if (alpha <= 0.002) return null;
  return (
    <div className="viaje-rodillo" style={{ left: x, top: y, opacity: alpha, transform: `translate(-50%, -50%) scale(${kw.scale ?? 1})` }}>
      <div className="viaje-marco viaje-marco-grande">
        <Tambores valor={anio} digitos={4} alto={84} />
      </div>
    </div>
  );
}

// ---------- Destellos alrededor del logo ----------
const azar = (i: number, k: number) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;
function Destellos({ x, y, t, n = 10, rad = 200, mult }: { x: number; y: number; t: number; n?: number; rad?: number; mult: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const ang = (i / n) * Math.PI * 2 + azar(i, 1) * 0.6;
        const r = rad * (0.5 + azar(i, 2) * 0.5);
        const a = Math.max(0, Math.sin(t * 0.18 + azar(i, 3) * 6.28)) * mult;
        if (a < 0.02) return null;
        const s = 3 + Math.round(azar(i, 4) * 3);
        return <span key={i} className="viaje-destello" style={{ left: x + Math.cos(ang) * r, top: y + Math.sin(ang) * r * 0.5, opacity: a, ["--s" as string]: `${s}px` }} />;
      })}
    </>
  );
}

// ---------- El párrafo de Commonland («los 4 retornos») ----------
const FRASE = { y: 250, size: 34, ancho: 780, destino: { x: 480, y: 64, size: 72 } };
function Frase({ ctx, args, mult }: { ctx: CtxUI; args: number[]; mult: number }) {
  const [entrada, apagado, mov] = args;
  const p = useRef<HTMLParagraphElement>(null);
  const k = useRef<HTMLSpanElement>(null);
  const [origen, setOrigen] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const pe = p.current;
    const ke = k.current;
    if (!pe || !ke) return;
    const x = pe.offsetLeft + ke.offsetLeft + ke.offsetWidth / 2;
    const y = pe.offsetTop + ke.offsetTop + ke.offsetHeight / 2;
    if (!origen || Math.abs(origen.x - x) > 0.5 || Math.abs(origen.y - y) > 0.5) setOrigen({ x, y });
  }, [origen, entrada, apagado, mov]);
  const e = suave(entrada * mult);
  if (e <= 0.002) return null;
  const d = FRASE.destino;
  const o = origen ?? { x: d.x, y: FRASE.y };
  return (
    <>
      <p
        ref={p}
        className="viaje-texto"
        style={{ left: 480 - FRASE.ancho / 2, top: FRASE.y, width: FRASE.ancho, fontSize: FRASE.size, opacity: e, color: "#fff", transform: "translateY(-50%)", textAlign: "center", ["--borde" as string]: BORDE, ["--sombra" as string]: "0 4px 0 rgb(0 0 0 / 0.38)" }}
      >
        <span style={{ opacity: 1 - apagado }}>{ctx.tv("frase.antes")} </span>
        <span ref={k} style={{ color: rgb(ORO), visibility: mov > 0 ? "hidden" : "visible" }}>{ctx.tv("frase.clave")}</span>
        <span style={{ opacity: 1 - apagado }}>{ctx.tv("frase.despues")}</span>
      </p>
      {mov > 0 ? (
        <PText texto={ctx.tv("frase.clave")} x={lerp(o.x, d.x, mov)} y={lerp(o.y, d.y, mov)} mult={mult} kw={{ size: lerp(FRASE.size, d.size, mov), color: ORO, anchor_mid: true, alpha: entrada }} />
      ) : null}
    </>
  );
}

/** Pinta los elementos de un fotograma. `mult` multiplica la opacidad (fundido entre escenas). */
export function Elementos({ els, ctx, mult = 1, quitar }: { els: ElementoUI[]; ctx: CtxUI; mult?: number; quitar?: Set<string> }) {
  let nRodillo = 0;
  return (
    <>
      {els.map((el, j) => {
        const [tipo, args, kw = {}] = el;
        if (quitar?.has(tipo)) return null;
        switch (tipo) {
          case "ptext":
            return <PText key={j} texto={ctx.tx(args[0])} x={args[1][0]} y={args[1][1]} kw={kw} mult={mult} />;
          case "tag": {
            const lista = ctx.interaccion === "zonas" ? Object.entries(ctx.m.interacciones.zonas.chapas_960) : [];
            const turno = lista.findIndex(([, z]) => z.nombre === args[0]);
            const zonas = turno >= 0 ? lista[turno][0] : undefined;
            return (
              <Chapa key={j} texto={ctx.tx(args[0])} x={args[1]} y={args[2]} color={args[3]} size={kw.size} alpha={(kw.alpha ?? 1) * mult} scale={kw.scale ?? 1}
                onEnter={zonas ? () => ctx.setHover(zonas) : undefined} onLeave={zonas ? () => ctx.setHover(null) : undefined} activa={!!zonas && ctx.hover === zonas}
                latido={zonas && !ctx.hover ? turno : undefined} />
            );
          }
          case "info":
            return <Ficha key={j} titulo={ctx.tx(args[0])} cuerpo={ctx.tx(args[1])} caja={args[2]} color={args[3]} size={kw.size} alpha={(kw.alpha ?? 1) * mult} />;
          case "icono": {
            const [nombre, x, y, tam, a] = args as [string, number, number, number, number];
            const op = (a ?? 1) * mult;
            if (op <= 0.002 || tam <= 0.5) return null;
            const activo = ctx.interaccion === "iconos_retornos";
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={j} src={`/art/mapa/sprites/interfaz/retornos/${nombre}.png`} alt="" draggable={false}
                className="viaje-icono pixelated"
                onPointerEnter={activo ? () => ctx.setHover(nombre) : undefined}
                onPointerLeave={activo ? () => ctx.setHover(null) : undefined}
                style={{ left: x - tam / 2, top: y - tam / 2, width: tam, height: tam, opacity: suave(op), pointerEvents: activo ? "auto" : "none",
                  transform: activo && ctx.hover === nombre ? "translateY(-4px) scale(1.06)" : undefined }} />
            );
          }
          case "card":
            return <CartaReto key={j} ctx={ctx} args={args} mult={mult} />;
          case "rodillo":
            return <Rodillo key={j} ctx={ctx} args={args} kw={kw} i={nRodillo++} mult={mult} />;
          case "odo":
            return <RodilloAnio key={j} args={args} kw={kw} mult={mult} />;
          case "logo": {
            const [x, y, s, a] = args;
            const op = (a ?? 1) * mult;
            if (op <= 0.002) return null;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={j} src={`${VIAJE.BASE}ui/logo-alvelal-blanco.png`} alt="AlVelAl" draggable={false} className="viaje-logo pixelated"
                style={{ left: x - (186 * s) / 2, top: y - (72 * s) / 2, width: 186 * s, height: 72 * s, opacity: suave(op) }} />
            );
          }
          case "sparkle":
            return <Destellos key={j} x={args[0]} y={args[1]} t={args[2]} n={kw.n} rad={kw.rad} mult={mult} />;
          case "frase":
            return <Frase key={j} ctx={ctx} args={args} mult={mult} />;
          case "overlay": {
            const op = (args[1] ?? 1) * mult;
            if (op <= 0.002) return null;
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={j} src={`${VIAJE.BASE}overlays/${args[0]}.png`} alt="" className="viaje-capa pixelated" style={{ opacity: op }} />;
          }
          case "zona_luz": {
            const op = (args[1] ?? 1) * mult;
            const src = ctx.luces[args[0]];
            if (op <= 0.002 || !src) return null;
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={j} src={src} alt="" className="viaje-capa pixelated" style={{ opacity: op }} />;
          }
          default:
            // esferas / noticias / nubes: los gestiona el recorrido (vuelve el menú real);
            // hint: el aviso sale por tiempo; cursor: solo es la demostración del vídeo.
            return null;
        }
      })}
    </>
  );
}
