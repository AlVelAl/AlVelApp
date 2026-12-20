"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CIELO, VERTICAL_HASTA } from "@/lib/paisaje-geo";
import CIFRAS from "@data/viaje/cifras.json";
import TEXTOS from "@data/viaje/textos.json";
import { VIAJE } from "./config";
import { Cargador } from "./cargador";
import { construirLinea, tramoEn, type Linea, type Tramo } from "./linea";
import { capaDeLuz, cargarMascara, dentro, type Mascara } from "./mascaras";
import { rellenar, type Cifra, type ElementoUI, type Escena, type FotogramaUI, type Manifest } from "./tipos";
import { COLOR_RETORNO, Elementos, Ficha, PText, precargarVinetas, type CtxUI } from "./UI";
import COMARCAS from "@data/mapa/comarcas.json";
import RESUMEN from "@data/mapa/comarcas-resumen.json";
import { Link } from "@/i18n/navigation";

/**
 * Recorrido al hacer scroll en el inicio: bajo el menú hay una sección fija a pantalla completa
 * que, al bajar, va pasando los fotogramas de las 7 escenas de la historia de AlVelAl (con sus
 * textos en HTML encima) y termina en el mismo fondo del menú, con el menú real otra vez activo.
 *
 * - El menú (children) va dentro de la misma pantalla fija: al empezar a bajar se va hacia arriba
 *   como si fuera parte de la página y, al final del recorrido, vuelve (esferas, tablón y nubes).
 * - Con «reducir movimiento» no hay recorrido: debajo del menú sale un pase de diapositivas quietas.
 */

const CIFRAS_DATOS = CIFRAS.cifras as Cifra[];
const DICC = TEXTOS as Record<string, string>;
// Lo que solo es demostración del vídeo o se gestiona aparte (el aviso, las fichas al pasar el ratón…)
const QUITAR = new Set(["cursor", "hint", "info", "zona_luz", "overlay"]);
const fotogramasBucle = (b: string) => (b.endsWith("zonas_reposo") ? 24 : 48);
const urlFotograma = (e: Escena, f: number) => VIAJE.BASE + rellenar(e.ruta, f);
const urlBucle = (b: string, f: number) => `${VIAJE.BASE}${b}/${String(f).padStart(3, "0")}.webp`;
/** Fotogramas de la primera escena que tienen que estar descargados antes de abrir las nubes. */
const PRIMEROS_LISTOS = 40;
/** Avisa a la entrada (HubScene) de que lo primero del recorrido ya está cargado. */
function avisarListo() {
  (window as unknown as { __viajeListo?: boolean }).__viajeListo = true;
  window.dispatchEvent(new Event("viaje-listo"));
}

const CAPA_COMARCA: Record<string, string> = {
  "Guadix": "guadix",
  "Altiplano de Granada": "altiplanodegranada",
  "Los Vélez": "losvelez",
  "Alto Almanzora": "altoalmanzora",
  "Noroeste de Murcia": "noroestedemurcia",
};

type Encaje = { s: number; x: number; y: number };
/** Donde está el dibujo en el fondo del menú (el primer y el último fotograma coinciden con él). */
function encajeMenu(W: number, H: number): Encaje {
  // Igual que el fondo del menú (src/lib/paisaje-geo.ts): a lo ancho, pegado abajo; en vertical,
  // a lo ancho y centrado, con franjas del color del cielo arriba y abajo.
  const s = W / 960;
  const h = 540 * s;
  if (W / H < VERTICAL_HASTA) return { s, x: 0, y: (H - h) / 2 };
  return { s, x: 0, y: W / H > 16 / 9 ? (H - h) / 2 : H - h };
}
/** Durante el recorrido: el dibujo entero, algo alejado y centrado (VIAJE.ZOOM). */
function encajeMarco(W: number, H: number): Encaje {
  const s = Math.min(W / 960, H / 540) * VIAJE.ZOOM;
  return { s, x: (W - 960 * s) / 2, y: (H - 540 * s) / 2 };
}
/** k = 0: como el fondo del menú; k = 1: alejado, en el recorrido. */
function encaje(W: number, H: number, k: number): Encaje {
  const a = encajeMenu(W, H);
  const b = encajeMarco(W, H);
  const e = k * k * (3 - 2 * k);
  return { s: a.s + (b.s - a.s) * e, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
}

function useReducido() {
  const [r, setR] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(mq.matches);
    const on = () => setR(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return r;
}

/** Datos compartidos: manifest, interfaz de cada escena (se carga por escenas) y máscaras. */
function useDatosViaje() {
  const [m, setM] = useState<Manifest | null>(null);
  const [uis, setUis] = useState<(FotogramaUI[] | undefined)[]>([]);
  const pedidas = useRef(new Set<number>());
  const [mascaras, setMascaras] = useState<Record<string, Mascara>>({});
  const [luces, setLuces] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    fetch(VIAJE.BASE + "manifest.json")
      .then((r) => r.json())
      .then((j: Manifest) => vivo && setM(j))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  const pedirUI = useCallback(
    (s: number) => {
      if (!m || s < 0 || s >= m.escenas.length || pedidas.current.has(s)) return;
      pedidas.current.add(s);
      fetch(VIAJE.BASE + m.escenas[s].ui)
        .then((r) => r.json())
        .then((j: FotogramaUI[]) =>
          setUis((prev) => {
            const n = prev.slice();
            n[s] = j;
            return n;
          }),
        )
        .catch(() => pedidas.current.delete(s));
    },
    [m],
  );
  const pedirMascaras = useCallback(() => {
    if (!m || Object.keys(mascaras).length) return;
    const capas: [string, string][] = [
      ...Object.entries(m.interacciones.comarcas.capas).map(([nombre, ruta]) => [`c:${nombre}`, ruta] as [string, string]),
      ...["natural", "economica", "agricola"].map((z) => [`z:${z}`, `overlays/zona_${z}.png`] as [string, string]),
    ];
    setMascaras({ _: { alfa: new Uint8Array(0), w: 0, h: 0, cx: 0, cy: 0, caja: [0, 0, 0, 0] } });
    Promise.all(capas.map(([k, ruta]) => cargarMascara(ruta).then((r) => [k, r.mascara] as const)))
      .then((lista) => {
        const ms = Object.fromEntries(lista);
        setMascaras(ms);
        const l: Record<string, string> = {};
        for (const [k, mk] of lista) if (k.startsWith("z:")) l[k.slice(2)] = capaDeLuz(mk);
        setLuces(l);
      })
      .catch(() => {});
  }, [m, mascaras]);
  return { m, uis, pedirUI, mascaras, luces, pedirMascaras };
}

export function Viaje({ children }: { children: ReactNode }) {
  const reducido = useReducido();
  if (reducido) return <Diapositivas>{children}</Diapositivas>;
  return <Recorrido listo={reducido === false}>{children}</Recorrido>;
}

// =====================================================================================
function Recorrido({ children, listo }: { children: ReactNode; listo: boolean }) {
  const t = useTranslations("viaje");
  const { m, uis, pedirUI, mascaras, luces, pedirMascaras } = useDatosViaje();
  const linea = useMemo<Linea | null>(() => (m ? construirLinea(m) : null), [m]);

  const seccion = useRef<HTMLDivElement>(null);
  const escenario = useRef<HTMLDivElement>(null);
  const capaMenu = useRef<HTMLDivElement>(null);
  const lienzoBox = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const fondo = useRef<HTMLCanvasElement>(null);
  const invita = useRef<HTMLButtonElement>(null);
  const [menuListo, setMenuListo] = useState(false);
  useEffect(() => {
    if ((window as unknown as { __menuListo?: boolean }).__menuListo) {
      const t = window.setTimeout(() => setMenuListo(true), 0);
      return () => window.clearTimeout(t);
    }
    const on = () => setMenuListo(true);
    window.addEventListener("menu-listo", on);
    return () => window.removeEventListener("menu-listo", on);
  }, []);
  const marco = useRef<HTMLDivElement>(null);
  const raizUI = useRef<HTMLDivElement | null>(null);
  const encRef = useRef<Encaje>({ s: 1, x: 0, y: 0 });
  const kRef = useRef(1);
  const cargador = useRef<Cargador | null>(null);

  const [menuH, setMenuH] = useState(0);
  const [vista, setVista] = useState({ W: 0, H: 0 });
  const [idx, setIdx] = useState(-1); // tramo que se ve (-1: aún en el menú)
  const [hover, setHover] = useState<string | null>(null);
  const [aviso, setAviso] = useState(false);
  const [ahora, setAhora] = useState(0);
  const [enRecorrido, setEnRecorrido] = useState(false);
  const [alFinal, setAlFinal] = useState(false);

  // Lo que el bucle de pintado necesita sin volver a montar efectos
  const vivo = useRef({
    ultimoScroll: 0,
    ultimoY: 0,
    dir: 1,
    snapHecho: true,
    bucle: null as string | null,
    bucleDesde: 0,
    bucleUltimo: null as string | null, // url del último fotograma de bucle pintado
    fundidoDesde: 0,
    hoverZona: null as string | null,
    hoverDesde: 0,
    firma: "",
    escenaCargada: -2,
    idx: -1,
    aviso: false,
    enRecorrido: false,
    alFinal: false,
    ahoraT: 0,
  });

  // Coloca el dibujo y la interfaz (lo llama el reloj en cada fotograma, y la interfaz al aparecer)
  const colocar = useCallback(() => {
    const es = escenario.current;
    if (!es) return;
    const e = encaje(es.clientWidth, es.clientHeight, kRef.current);
    encRef.current = e;
    const mc = marco.current;
    if (mc) {
      mc.style.transform = `translate(${e.x}px, ${e.y}px)`;
      mc.style.width = `${960 * e.s}px`;
      mc.style.height = `${540 * e.s}px`;
      mc.style.setProperty("--k", String(kRef.current));
    }
    if (raizUI.current) raizUI.current.style.transform = `translate(${e.x}px, ${e.y}px) scale(${e.s})`;
    if (fondo.current) fondo.current.style.opacity = String(kRef.current);
  }, []);
  // El bucle de pintado lee la interfaz sin volver a montarse
  const uisRef = useRef(uis);
  uisRef.current = uis;

  // Tamaños: la pantalla fija y el menú
  useEffect(() => {
    const es = escenario.current!;
    const me = capaMenu.current!;
    const ro = new ResizeObserver(() => {
      setVista({ W: es.clientWidth, H: es.clientHeight });
      setMenuH(me.offsetHeight);
    });
    ro.observe(es);
    ro.observe(me);
    return () => ro.disconnect();
  }, []);

  // Cargador de fotogramas
  useEffect(() => {
    const c = new Cargador();
    cargador.current = c;
    return () => c.cerrar();
  }, []);

  const T: Tramo | undefined = linea && idx >= 0 ? linea.tramos[idx] : undefined;
  const escA = T && m ? m.escenas[T.a.s] : undefined;
  const interaccion = T?.pausa ? escA?.pausa?.interaccion : undefined;

  // Interfaz de la escena actual y de sus vecinas; máscaras cuando nos acercamos a la primera pausa
  useEffect(() => {
    if (!m) return;
    const s = T ? T.a.s : 0;
    pedirUI(s);
    pedirUI(s + 1);
    pedirUI(s - 1);
    if (T) pedirMascaras();
  }, [m, T, pedirUI, pedirMascaras]);

  // Al salir de una pausa se olvida lo que había bajo el ratón
  useEffect(() => {
    if (!interaccion) setHover(null);
  }, [interaccion]);
  useEffect(() => {
    const v = vivo.current;
    if (interaccion === "zonas" && hover && hover !== v.hoverZona) v.hoverDesde = performance.now();
    v.hoverZona = interaccion === "zonas" ? hover : null;
  }, [hover, interaccion]);

  // ---------- El reloj: un solo requestAnimationFrame ----------
  useEffect(() => {
    if (!listo || !m || !linea) return;
    const v = vivo.current;
    const c = cargador.current!;
    const cv = lienzo.current!;
    const g = cv.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    // El lienzo se pinta a un múltiplo entero de 480 (cada píxel del dibujo, un cuadrado igual) y el
    // navegador lo encaja con suavizado: así, al alejarse, los personajes no salen con píxeles desiguales
    function ajustarResolucion() {
      const px = cv.clientWidth * (window.devicePixelRatio || 1);
      const k = Math.max(2, Math.min(8, Math.ceil(px / 480)));
      if (cv.width === 480 * k) return false;
      cv.width = 480 * k;
      cv.height = 270 * k;
      g.setTransform(k / 2, 0, 0, k / 2, 0, 0);
      g.imageSmoothingEnabled = false;
      return true;
    }
    ajustarResolucion();
    let raf = 0;
    let parado = false;
    let pedirPintar = true;
    c.onListo = () => (pedirPintar = true);

    const onScroll = () => {
      const now = performance.now();
      v.dir = window.scrollY >= v.ultimoY ? 1 : -1;
      v.ultimoY = window.scrollY;
      v.ultimoScroll = now;
      v.snapHecho = false;
      pedirPintar = true;
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    // Empieza a descargar la primera escena enseguida: mientras, las nubes de la entrada hacen de
    // pantalla de carga (HubScene espera al aviso «viaje-listo»)
    const arranque = window.setTimeout(() => {
      if (v.escenaCargada === -2) mantenerEscenas(0, null);
    }, 0);
    const primeros = Array.from({ length: PRIMEROS_LISTOS }, (_, f) => urlFotograma(m!.escenas[0], f));
    let avisado = false;

    function mantenerEscenas(s: number, bucles: string[] | null) {
      const grupos: Record<string, string[]> = {};
      for (const k of [s - 1, s, s + 1]) {
        const e = m!.escenas[k];
        if (e) grupos[e.id] = Array.from({ length: e.fotogramas }, (_, f) => urlFotograma(e, f));
      }
      for (const b of bucles ?? []) grupos[b] = Array.from({ length: fotogramasBucle(b) }, (_, f) => urlBucle(b, f));
      c.mantener(grupos);
      v.escenaCargada = s;
      if (s <= 2) precargarVinetas(m!.interacciones.cartas.cartas);
    }

    // Alrededor del dibujo, la misma escena muy borrosa (se pinta en pequeño y el navegador la amplía)
    const gf = fondo.current?.getContext("2d") ?? null;
    function pintarFondo() {
      if (!gf) return;
      gf.imageSmoothingEnabled = true;
      gf.imageSmoothingQuality = "high";
      gf.drawImage(cv, 0, 0, 48, 27);
    }

    const secTop = () => (seccion.current ? seccion.current.getBoundingClientRect().top + window.scrollY : 0);

    /** El fotograma más cercano que ya esté decodificado. */
    function bitmapCerca(s: number, f: number) {
      const e = m!.escenas[s];
      let bm = c.get(urlFotograma(e, f));
      if (bm) return bm;
      for (let k = 1; k < 90; k++) {
        bm = c.get(urlFotograma(e, f - k * v.dir)) ?? c.get(urlFotograma(e, f + k * v.dir));
        if (bm) return bm;
      }
      return null;
    }

    function querer(T: Tramo) {
      const e = m!.escenas[T.a.s];
      const urls: string[] = [];
      for (let k = 0; k <= 36; k++) {
        for (const d of k === 0 ? [0] : [k * v.dir, -k * v.dir * (k <= 12 ? 1 : 0)]) {
          const f = T.a.f + d;
          if (d !== 0 && f === T.a.f) continue;
          if (f >= 0 && f < e.fotogramas) urls.push(urlFotograma(e, f));
        }
      }
      if (T.b) {
        const eb = m!.escenas[T.b.s];
        for (let f = 0; f < 24; f++) urls.push(urlFotograma(eb, f));
      } else if (T.a.f > e.fotogramas - 30 && m!.escenas[T.a.s + 1]) {
        const eb = m!.escenas[T.a.s + 1];
        for (let f = 0; f < 16; f++) urls.push(urlFotograma(eb, f));
      } else if (T.a.f < 20 && T.a.s > 0) {
        const ea = m!.escenas[T.a.s - 1];
        for (let f = ea.fotogramas - 1; f > ea.fotogramas - 16; f--) urls.push(urlFotograma(ea, f));
      }
      c.querer(urls);
    }

    function buclesDe(s: number) {
      const e = m!.escenas[s];
      const l = (e.bucles_en_reposo ?? []).map((b) => b.bucle);
      if (e.pausa?.bucle) l.push(e.pausa.bucle);
      if (e.pausa?.interaccion === "zonas") l.push("bucles/zonas_natural", "bucles/zonas_economica", "bucles/zonas_agricola");
      return l;
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (parado) return;
      const top = secTop();
      const scrolled = window.scrollY - top;
      const mh = capaMenu.current?.offsetHeight ?? 0;
      const pos = scrolled - mh;
      const idle = now - v.ultimoScroll;
      if (!avisado && uisRef.current[0] && primeros.every((u) => c.tiene(u))) {
        avisado = true;
        avisarListo();
      }

      // --- el menú: se va con el scroll y vuelve al final ---
      const enMenu = pos < 0;
      let i = enMenu ? -1 : tramoEn(linea!, pos);
      if (pos > linea!.total) i = linea!.tramos.length - 1;
      const T = i >= 0 ? linea!.tramos[i] : undefined;
      const e = T ? m!.escenas[T.a.s] : undefined;
      const elsA: ElementoUI[] | undefined = T ? uisRef.current[T.a.s]?.[T.a.f] : undefined;
      const val = (tipo: string) => {
        const el = elsA?.find((x) => x[0] === tipo);
        return el ? (el[1][0] as number) : 0;
      };
      const sv = (x: number) => x * x * (3 - 2 * x);
      const esferas = T ? sv(val("esferas")) : 1;
      const noticias = T ? sv(val("noticias")) : 1;
      const nubes = T ? sv(val("nubes")) : 0;
      const final = !!T && i === linea!.tramos.length - 1;
      const cm = capaMenu.current;
      if (cm) {
        if (enMenu) {
          cm.style.transform = scrolled > 0 ? `translate3d(0, ${-Math.round(scrolled)}px, 0)` : "";
          cm.style.visibility = "visible";
          cm.style.opacity = "";
          cm.style.setProperty("--viaje-esferas", "1");
          cm.style.setProperty("--viaje-noticias", "1");
          cm.style.pointerEvents = "";
        } else {
          cm.style.transform = "";
          const ve = Math.max(esferas, final ? 1 : 0);
          const verMenu = ve > 0 || noticias > 0;
          cm.style.visibility = verMenu ? "visible" : "hidden";
          // Algunas piezas del menú (la bola del centro) se ponen visibles por su cuenta: la opacidad las oculta igual
          cm.style.opacity = verMenu ? "" : "0";
          cm.style.setProperty("--viaje-esferas", String(ve));
          cm.style.setProperty("--viaje-noticias", String(final ? 1 : noticias));
          cm.style.pointerEvents = ve >= 0.99 ? "" : "none";
        }
        // Las bolas vuelven una a una (primero la del centro, luego Apóyanos y el resto de izquierda a derecha)
        const dentro = enMenu || Math.max(esferas, final ? 1 : 0) > 0.35;
        if (dentro !== cm.classList.contains("viaje-bolas-in")) {
          if (dentro && !enMenu) ordenarBolas(cm);
          cm.classList.toggle("viaje-bolas-in", dentro);
        }
      }
      // El lienzo aparece mientras el menú se va y desaparece cuando vuelven las nubes del menú
      const lb = lienzoBox.current;
      if (lb) lb.style.opacity = String(enMenu ? Math.max(0, Math.min(1, scrolled / Math.max(1, mh * 0.8))) : final ? 0 : 1 - nubes);
      // …y a la vez se aleja hasta verse entero (y al final vuelve al tamaño del fondo del menú)
      if (invita.current) {
        const o = enMenu ? Math.min(1, Math.max(0, 1 - scrolled / 160)) : 0;
        invita.current.style.opacity = String(o);
        invita.current.style.visibility = o > 0 ? "visible" : "hidden";
      }
      kRef.current = enMenu ? Math.max(0, Math.min(1, scrolled / Math.max(1, mh))) : final ? 0 : 1 - nubes;
      colocar();

      // --- carga por escenas ---
      const s = T ? T.a.s : 0;
      if ((scrolled > 0 || T) && v.escenaCargada !== s) mantenerEscenas(s, T ? buclesDe(s) : null);

      if (i !== v.idx) {
        v.idx = i;
        setIdx(i);
        if (T) querer(T);
        pedirPintar = true;
      }
      const enR = !enMenu && !final;
      if (enR !== v.enRecorrido) setEnRecorrido((v.enRecorrido = enR));
      if (final !== v.alFinal) setAlFinal((v.alFinal = final));

      // --- aviso «Sigue deslizando» (parado más de 3 s fuera de una pausa) ---
      const av = !!T && !T.pausa && !final && idle > VIAJE.AVISO_MS;
      if (av !== v.aviso) setAviso((v.aviso = av));

      // --- snap suave a las pausas al pararse cerca ---
      if (!v.snapHecho && idle > 180) {
        v.snapHecho = true;
        for (const p of linea!.pausas) {
          if (p.s === m!.escenas.length - 1) continue; // la última es el menú
          let destino: number | null = null;
          const dentroPx = Math.min(320, VIAJE.PAUSA_PX * 0.25);
          if (v.dir > 0 && pos >= p.start - VIAJE.SNAP_PX && pos < p.start + 40) destino = p.start + dentroPx;
          if (v.dir < 0 && pos <= p.end + VIAJE.SNAP_PX && pos > p.end - 40) destino = p.end - dentroPx;
          if (destino !== null) {
            window.scrollTo({ top: top + mh + destino, behavior: "smooth" });
            break;
          }
        }
      }

      // --- bucles en reposo ---
      let bucle: string | null = null;
      let bucleF = 0;
      if (T && e && !T.b) {
        const hz = v.hoverZona;
        if (T.pausa && e.pausa?.interaccion === "zonas" && hz) {
          const f = Math.floor(((now - v.hoverDesde) / 1000) * VIAJE.BUCLE_FPS);
          if (f < 48) {
            bucle = `bucles/zonas_${hz}`;
            bucleF = f;
          }
        }
        if (!bucle && idle > VIAJE.REPOSO_MS) {
          const b = T.pausa ? e.pausa?.bucle : e.bucles_en_reposo?.find((r) => T.a.f >= r.desde && T.a.f <= r.hasta)?.bucle;
          if (b) {
            if (v.bucle !== b) v.bucleDesde = now;
            bucle = b;
            bucleF = Math.floor(((now - v.bucleDesde) / 1000) * VIAJE.BUCLE_FPS) % fotogramasBucle(b);
          }
        }
      }
      let bucleBm: ImageBitmap | null = null;
      let bucleA = 0;
      if (bucle) {
        const n = fotogramasBucle(bucle);
        const urls = Array.from({ length: Math.min(n, 12) }, (_, k) => urlBucle(bucle!, (bucleF + k) % n));
        c.querer(urls);
        const u = urlBucle(bucle, bucleF);
        bucleBm = c.get(u) ?? (v.bucleUltimo ? c.get(v.bucleUltimo) ?? null : null);
        bucleA = 1;
        if (c.get(u)) v.bucleUltimo = u;
        v.fundidoDesde = 0;
      } else if (v.bucle && v.bucleUltimo) {
        // al retomar el scroll, vuelve a la secuencia con un fundido corto
        if (!v.fundidoDesde) v.fundidoDesde = now;
        bucleA = 1 - (now - v.fundidoDesde) / VIAJE.FUNDIDO_BUCLE_MS;
        bucleBm = bucleA > 0 ? c.get(v.bucleUltimo) ?? null : null;
        if (bucleA <= 0) v.bucleUltimo = null;
      }
      v.bucle = bucle ?? (bucleA > 0 ? v.bucle : null);

      // --- reloj para las cartas en su pausa ---
      if (T?.pausa && e?.pausa?.interaccion === "cartas" && now - v.ahoraT > 70) {
        v.ahoraT = now;
        setAhora(now);
      }

      // --- pintar (solo si cambia algo) ---
      if (ajustarResolucion()) {
        v.firma = "";
        pedirPintar = true;
      }
      if (!T) {
        // aún en el menú: el primer fotograma (igual que el fondo)
        const bm = c.get(urlFotograma(m!.escenas[0], 0));
        if (!bm) c.querer([urlFotograma(m!.escenas[0], 0)]);
        const firma = `m${bm ? 1 : 0}`;
        if (bm && (firma !== v.firma || pedirPintar)) {
          g.drawImage(bm, 0, 0, 960, 540);
          pintarFondo();
          v.firma = firma;
        }
        pedirPintar = false;
        return;
      }
      // Si el fotograma exacto aún no está decodificado y acaba de llegar algo, se vuelve a pedir
      if (pedirPintar && (!c.get(urlFotograma(m!.escenas[T.a.s], T.a.f)) || (T.b && !c.get(urlFotograma(m!.escenas[T.b.s], T.b.f))))) querer(T);
      const bmA = bitmapCerca(T.a.s, T.a.f);
      const bmB = T.b ? bitmapCerca(T.b.s, T.b.f) : null;
      const firma = `${i}|${bucle}|${bucleF}|${bucleA.toFixed(2)}|${bmA ? 1 : 0}${bmB ? 1 : 0}`;
      if (firma === v.firma && !pedirPintar) return;
      v.firma = firma;
      pedirPintar = false;
      try {
        if (bmA) {
          g.globalAlpha = 1;
          g.drawImage(bmA, 0, 0, 960, 540);
        }
        if (bmB) {
          g.globalAlpha = T.mix;
          g.drawImage(bmB, 0, 0, 960, 540);
        }
        if (bucleBm && bucleA > 0) {
          g.globalAlpha = Math.min(1, bucleA);
          g.drawImage(bucleBm, 0, 0, 960, 540);
        }
      } catch {
        v.firma = ""; // un fotograma recién liberado: se vuelve a intentar en el siguiente
      }
      g.globalAlpha = 1;
      pintarFondo();
    };
    raf = requestAnimationFrame(tick);

    // Pestaña oculta: se para
    const onVis = () => {
      parado = document.hidden;
      pedirPintar = true;
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(arranque);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVis);
      c.onListo = () => {};
    };
  }, [listo, m, linea, colocar]);

  // ---------- pasar el ratón por las comarcas y las zonas (máscaras) ----------
  const onMover = (ev: React.PointerEvent) => {
    if (interaccion !== "comarcas" && interaccion !== "zonas") return;
    if ((ev.target as HTMLElement).closest(".viaje-chapa")) return;
    const r = escenario.current!.getBoundingClientRect();
    const enc = encRef.current;
    const x = (ev.clientX - r.left - enc.x) / enc.s;
    const y = (ev.clientY - r.top - enc.y) / enc.s;
    const pref = interaccion === "comarcas" ? "c:" : "z:";
    let h: string | null = null;
    for (const [k, mk] of Object.entries(mascaras)) {
      if (k.startsWith(pref) && dentro(mk, x, y)) {
        h = k.slice(2);
        break;
      }
    }
    if (h !== hover) setHover(h);
  };

  const ctx: CtxUI | null = m
    ? {
        m,
        cifras: CIFRAS_DATOS,
        tx: (texto) => (DICC[texto] && t.has(`textos.${DICC[texto]}`) ? t(`textos.${DICC[texto]}`) : texto),
        tv: (k, v) => t(k, v),
        luces,
        interaccion,
        hover,
        setHover,
        ahora,
        reducido: false,
      }
    : null;

  const elsA = T ? cifrasConRitmo(uis[T.a.s], T.a.f) : undefined;
  const elsB = T?.b ? cifrasConRitmo(uis[T.b.s], T.b.f) : undefined;
  const alto = linea ? menuH + linea.total + vista.H : undefined;

  const saltarAlMenu = () => {
    const top = seccion.current ? seccion.current.getBoundingClientRect().top + window.scrollY : 0;
    window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
  };

  return (
    <div ref={seccion} className="relative" style={{ height: alto ?? "auto", minHeight: "100dvh" }}>
      <section ref={escenario} aria-label={t("titulo")} className="sticky top-0 h-[100dvh] w-full overflow-hidden" onPointerMove={onMover} onPointerLeave={() => interaccion && setHover(null)}>
        {/* Fotogramas */}
        <div ref={lienzoBox} aria-hidden className="absolute inset-0" style={{ background: CIELO, opacity: 0 }}>
          <canvas ref={fondo} width={48} height={27} className="viaje-fondo" />
          <div ref={marco} className="viaje-marco-escena">
            <canvas ref={lienzo} width={960} height={540} className="block h-full w-full" />
          </div>
        </div>

        {/* Textos e interfaz, en el mismo lienzo de 960×540 */}
        {ctx && T ? (
          <div
            className="viaje-ui"
            ref={(el) => {
              raizUI.current = el;
              if (el) colocar();
            }}
          >
            {elsA ? <Elementos els={elsA} ctx={ctx} mult={T.b ? 1 - T.mix : 1} quitar={QUITAR} /> : null}
            {elsB ? <Elementos els={elsB} ctx={{ ...ctx, interaccion: undefined }} mult={T.mix} quitar={QUITAR} /> : null}
            {interaccion && elsA ? <Interaccion ctx={ctx} tipo={interaccion} els={elsA} mascaras={mascaras} /> : null}
          </div>
        ) : null}

        {/* Aviso y botón para saltar al menú */}
        {enRecorrido ? (
          <>
            <p
              aria-hidden={!aviso}
              className="viaje-aviso pointer-events-none absolute bottom-6 left-1/2 font-pixel text-[26px] text-white transition-opacity duration-500 [text-shadow:0_2px_0_#1c1622,2px_0_0_#1c1622,-2px_0_0_#1c1622,0_-2px_0_#1c1622]"
              style={{ opacity: aviso ? 1 : 0 }}
            >
              {t("sigue")}
            </p>
            <button
              type="button"
              onClick={saltarAlMenu}
              className="absolute left-3 top-3 z-[60] rounded-full bg-papel/95 px-4 py-1.5 font-pixel text-[20px] text-tinta shadow-[0_3px_0_rgb(0_0_0/0.35)] hover:brightness-105"
            >
              {t("saltar")} ↑
            </button>
          </>
        ) : null}

        {/* En el menú, abajo: invitación a bajar */}
        <button
          ref={invita}
          type="button"
          onClick={() => window.scrollBy({ top: Math.round(window.innerHeight * 0.9), behavior: "smooth" })}
          className="viaje-aviso fixed bottom-3 left-1/2 z-[55] whitespace-nowrap font-pixel text-[18px] text-white [text-shadow:0_2px_0_#1c1622,2px_0_0_#1c1622,-2px_0_0_#1c1622,0_-2px_0_#1c1622]"
        >
          {/* Sale lo último, cuando ya se han colocado el logo, las bolas, las noticias y el lema */}
          <span className="block" style={{ opacity: menuListo ? 1 : 0, transition: menuListo ? "opacity 900ms ease-out 1700ms" : "none" }}>
            {t("bajaHistoria")} ↓
          </span>
        </button>

        {/* El menú real: se va con el scroll y vuelve al final del recorrido */}
        <div ref={capaMenu} className="viaje-menu viaje-bolas-in absolute inset-x-0 top-0 z-50" data-final={alFinal || undefined}>
          {children}
        </div>
      </section>
    </div>
  );
}

// =====================================================================================
/** Lo que pasa al pasar el ratón en cada pausa interactiva. */
function Interaccion({ ctx, tipo, els, mascaras }: { ctx: CtxUI; tipo: string; els: ElementoUI[]; mascaras: Record<string, Mascara> }) {
  const tv = ctx.tv;
  const h = ctx.hover;
  if (!h) return null;
  if (tipo === "comarcas") {
    const capa = ctx.m.interacciones.comarcas.capas[h];
    const mk = mascaras[`c:${h}`];
    const id = CAPA_COMARCA[h];
    const c = COMARCAS.comarcas.find((x) => x.id === id);
    const resumen = (RESUMEN.resumen as Record<string, string>)[id] ?? "";
    if (!capa || !mk) return null;
    // Ficha junto a la comarca, hacia el lado donde hay sitio
    const W = 320;
    const cx = mk.cx * 2;
    const left = cx < 480 ? Math.min(960 - W - 16, mk.caja[2] * 2 + 16) : Math.max(16, mk.caja[0] * 2 - W - 16);
    const top = Math.max(70, Math.min(540 - 200, mk.cy * 2 - 90));
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={VIAJE.BASE + capa} alt="" className="viaje-capa pixelated" />
        <Ficha
          titulo={ctx.tx(h)}
          cuerpo={
            <>
              {c ? <span className="block text-[0.85em] opacity-70">{tv("municipios", { n: c.municipios })}</span> : null}
              <span className="mt-1 block">{resumen}</span>
            </>
          }
          caja={[left, top, left + W, top + 150]}
          color={[214, 150, 52]}
          size={19}
        />
      </>
    );
  }
  if (tipo === "iconos_retornos") {
    const ic = els.find((e) => e[0] === "icono" && e[1][0] === h);
    const x = ic ? (ic[1][1] as number) : 480;
    const it = ctx.m.interacciones.iconos_retornos;
    const x0 = Math.max(16, Math.min(960 - 16 - 380, x - 190));
    return <Ficha titulo={ctx.tx(it.nombres[h] ?? h)} cuerpo={ctx.tx(it.textos[h] ?? "")} caja={[x0, 266, x0 + 380, 396]} color={COLOR_RETORNO[h] ?? [214, 150, 52]} size={19} />;
  }
  if (tipo === "zonas") {
    const z = ctx.m.interacciones.zonas;
    const chapa = z.chapas_960[h];
    if (!chapa) return null;
    const pos = z.texto_hover_960;
    return (
      <>
        {ctx.luces[h] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ctx.luces[h]} alt="" className="viaje-capa pixelated" />
        ) : null}
        <PText texto={ctx.tx(chapa.texto)} x={pos.x} y={pos.y} kw={{ size: 28, maxw: pos.ancho, color: [255, 250, 236] }} />
      </>
    );
  }
  return null;
}

// =====================================================================================
/** Con «reducir movimiento»: sin recorrido, un pase de diapositivas quietas bajo el menú. */
const DIAPOSITIVAS: { s: number; f: number; pausa?: boolean }[] = [
  { s: 0, f: 69, pausa: true },
  { s: 1, f: 170, pausa: true },
  { s: 2, f: 171 },
  { s: 2, f: 215 },
  { s: 3, f: 469, pausa: true },
  { s: 4, f: 180 },
  { s: 4, f: 202, pausa: true },
  { s: 5, f: 307 },
  { s: 6, f: 160 },
];

function Diapositivas({ children }: { children: ReactNode }) {
  const t = useTranslations("viaje");
  useEffect(() => avisarListo(), []);
  const { m, uis, pedirUI, mascaras, luces, pedirMascaras } = useDatosViaje();
  useEffect(() => {
    if (!m) return;
    DIAPOSITIVAS.forEach((d) => pedirUI(d.s));
    pedirMascaras();
  }, [m, pedirUI, pedirMascaras]);
  return (
    <>
      {children}
      {m ? (
        <section aria-label={t("titulo")} className="mx-auto mt-10 flex max-w-5xl flex-col gap-6 px-4 pb-10">
          {DIAPOSITIVAS.map((d) => (
            <Diapositiva key={`${d.s}-${d.f}`} m={m} d={d} els={uis[d.s]?.[d.f]} mascaras={mascaras} luces={luces} />
          ))}
          <Link href="/" onClick={() => window.scrollTo({ top: 0 })} className="mx-auto rounded-full bg-papel/95 px-5 py-2 font-pixel text-[22px] text-tinta shadow-[0_3px_0_rgb(0_0_0/0.35)]">
            {t("volver")} ↑
          </Link>
        </section>
      ) : null}
    </>
  );
}

function Diapositiva({ m, d, els, mascaras, luces }: { m: Manifest; d: { s: number; f: number; pausa?: boolean }; els?: FotogramaUI; mascaras: Record<string, Mascara>; luces: Record<string, string> }) {
  const t = useTranslations("viaje");
  const caja = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => {
    const el = caja.current!;
    const ro = new ResizeObserver(() => setS(el.clientWidth / 960));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const e = m.escenas[d.s];
  const interaccion = d.pausa ? e.pausa?.interaccion : undefined;
  const ctx: CtxUI = {
    m,
    cifras: CIFRAS_DATOS,
    tx: (texto) => (DICC[texto] && t.has(`textos.${DICC[texto]}`) ? t(`textos.${DICC[texto]}`) : texto),
    tv: (k, v) => t(k, v),
    luces,
    interaccion,
    hover,
    setHover,
    ahora: 0,
    reducido: true,
  };
  const onMover = (ev: React.PointerEvent) => {
    if (interaccion !== "comarcas" && interaccion !== "zonas") return;
    if ((ev.target as HTMLElement).closest(".viaje-chapa")) return;
    const r = caja.current!.getBoundingClientRect();
    const x = (ev.clientX - r.left) / s;
    const y = (ev.clientY - r.top) / s;
    const pref = interaccion === "comarcas" ? "c:" : "z:";
    let h: string | null = null;
    for (const [k, mk] of Object.entries(mascaras)) if (k.startsWith(pref) && dentro(mk, x, y)) h = k.slice(2);
    if (h !== hover) setHover(h);
  };
  return (
    <div ref={caja} className="relative aspect-video w-full overflow-hidden rounded-md shadow-[0_4px_0_rgb(0_0_0/0.3)]" onPointerMove={onMover} onPointerLeave={() => setHover(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={urlFotograma(e, d.f)} alt="" className="absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} loading="lazy" />
      {els && s ? (
        <div className="viaje-ui" style={{ transform: `scale(${s})` }}>
          <Elementos els={els} ctx={ctx} quitar={QUITAR} />
          {interaccion ? <Interaccion ctx={ctx} tipo={interaccion} els={els} mascaras={mascaras} /> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Fija el orden de aparición de las bolas del menú: centro, «Apóyanos» y luego las demás en el sentido de las agujas del reloj. */
function ordenarBolas(capa: HTMLElement) {
  const bolas = Array.from(capa.querySelectorAll<HTMLElement>("[data-viaje-bola]"));
  const centro = bolas.find((b) => b.dataset.viajeBola === "centro");
  const medio = (b: HTMLElement) => {
    const r = b.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [cx, cy] = centro ? medio(centro) : [0, 0];
  // Con la y hacia abajo, el ángulo crece en el sentido de las agujas del reloj
  const angulo = (b: HTMLElement) => {
    const [x, y] = medio(b);
    return Math.atan2(y - cy, x - cx);
  };
  const orbita = bolas.filter((b) => b !== centro);
  const inicio = orbita.find((b) => b.dataset.viajeBola === "colabora");
  const a0 = inicio ? angulo(inicio) : -Math.PI;
  const vuelta = (b: HTMLElement) => (((angulo(b) - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const orden = [...(centro ? [centro] : []), ...orbita.sort((p, q) => vuelta(p) - vuelta(q))];
  orden.forEach((b, i) => b.style.setProperty("--orden", String(i)));
}

// ---------- Cifras: el tiempo pasa despacio al principio y luego acelera hasta el presente ----------
const RITMO_CIFRAS = 2.2;
const ritmos = new WeakMap<FotogramaUI[], { f: number[]; anio: number[] }>();
function cifrasConRitmo(frames: FotogramaUI[] | undefined, f: number): FotogramaUI | undefined {
  const els = frames?.[f];
  if (!frames || !els || !els.some((e) => e[0] === "odo")) return els;
  let r = ritmos.get(frames);
  if (!r) {
    r = { f: [], anio: [] };
    frames.forEach((fr, k) => {
      const o = fr?.find((e) => e[0] === "odo");
      if (o) {
        r!.f.push(k);
        r!.anio.push(Math.max(o[1][2] as number, r!.anio.at(-1) ?? -Infinity));
      }
    });
    ritmos.set(frames, r);
  }
  const odo = els.find((e) => e[0] === "odo")!;
  const y0 = r.anio[0], y1 = r.anio[r.anio.length - 1];
  if (!(y1 > y0)) return els;
  const u = Math.min(1, Math.max(0, ((odo[1][2] as number) - y0) / (y1 - y0)));
  const anio = y0 + Math.pow(u, RITMO_CIFRAS) * (y1 - y0);
  // El fotograma original en el que el año valía eso da el valor de cada cifra
  let k = r.anio.findIndex((a) => a >= anio);
  if (k < 0) k = r.anio.length - 1;
  const fuente = frames[r.f[k]].filter((e) => e[0] === "rodillo");
  const fin = u >= 0.999;
  let n = 0;
  return els.map((e) => {
    if (e[0] === "odo") return [e[0], [e[1][0], e[1][1], anio, ...e[1].slice(3)], e[2]] as ElementoUI;
    if (e[0] === "rodillo") {
      const src = fuente[n++];
      const args = [...e[1]];
      if (src) args[2] = src[1][2];
      return [e[0], args, fin ? { ...e[2], flota: 1 } : e[2]] as ElementoUI;
    }
    return e;
  });
}
