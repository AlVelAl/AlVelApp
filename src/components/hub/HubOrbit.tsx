"use client";
import { useActionState, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SECTIONS } from "@/lib/sections";
import { SERVICES } from "@/lib/services";
import { BOLAS_ALVELAL, BOLAS_APOYANOS, ENLACES, type BolaMenu } from "@/lib/menu-inicio";
import { enviarContacto } from "@/lib/actions/contacto";
import { inputCls, labelCls, primaryBtn } from "@/components/ui/fields";

const AUTO_DEG_PER_SEC = 2.2; // una vuelta cada casi 3 minutos: "muy despacio"
const TAP_THRESHOLD_PX = 10; // por debajo es un toque; por encima, un arrastre
const FRICTION = 0.94; // inercia: cuánto tarda en frenar tras soltar
const RADIUS = 0.36; // radio de la órbita, en proporción al tamaño del hub
const SPHERE = 0.27; // diámetro de cada burbuja, en proporción
const CENTER = 0.31; // diámetro de la burbuja del centro
// Con «Servicios» abierto: las demás se apartan y salen los servicios alrededor
const OPEN_RADIUS = 0.53;
const OPEN_SCALE = 0.6;
const OPEN_OPACITY = 0.3;
const SUB_RADIUS = 0.34;
const SUB_SPHERE = 0.21;
const OPEN_MS = 650;

// La asociación va en el centro; el resto, girando alrededor.
const CENTRO = SECTIONS.find((s) => s.id === "alvelal")!;
const ORBITA = SECTIONS.filter((s) => s.id !== "alvelal");

/**
 * Bolas que se abren alrededor: «Servicios» y «Apóyanos» viajan al centro y sacan las suyas;
 * la bola central «AlVelAl» se queda donde está y saca las suyas (web, contacto y redes).
 */
type Grupo = "servicios" | "colabora" | "alvelal";
type Sub = BolaMenu & { label: string };
const GRUPOS: Grupo[] = ["servicios", "colabora", "alvelal"];
// Un ángulo por bola, repartidas en círculo empezando arriba
const angulos = (n: number) => Array.from({ length: n }, (_, i) => -90 + (360 / n) * i);
const N_SUBS: Record<Grupo, number> = { servicios: SERVICES.length, colabora: BOLAS_APOYANOS.length, alvelal: BOLAS_ALVELAL.length };
const ANGULOS: Record<Grupo, number[]> = { servicios: angulos(N_SUBS.servicios), colabora: angulos(N_SUBS.colabora), alvelal: angulos(N_SUBS.alvelal) };
const esGrupo = (v: string | null): v is Grupo => !!v && (GRUPOS as string[]).includes(v);

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Menú principal: la burbuja de «La asociación» en el centro (con el logo de AlVelAl)
 * y las demás girando despacio. Se pueden arrastrar para girarlas (con inercia).
 * Un toque abre la sección. «Servicios» no abre página: para la órbita, se pone en
 * el centro y saca alrededor una burbuja por servicio.
 */
export function HubOrbit({
  intro = false,
  logo,
  centerRef,
}: {
  /** Durante la apertura solo se ve el logo (lo mueve HubScene). */
  intro?: boolean;
  logo?: ReactNode;
  centerRef?: RefObject<HTMLDivElement | null>;
}) {
  const t = useTranslations("sections");
  const ts = useTranslations("servicios");
  const ring = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const subs = useRef<Record<Grupo, (HTMLLIElement | null)[]>>({ servicios: [], colabora: [], alvelal: [] });
  const center = useRef<HTMLDivElement>(null);
  const dashed = useRef<HTMLDivElement>(null);
  const tm = useTranslations("menuInicio");
  const [abierto, setAbierto] = useState<Grupo | null>(null);
  // El último grupo abierto: sus bolas siguen a la vista mientras se cierra
  const [grupo, setGrupo] = useState<Grupo>("servicios");
  const [contacto, setContacto] = useState(false);
  const open = abierto !== null;
  const abrir = (g: Grupo) => {
    setGrupo(g);
    setAbierto((cur) => (cur === g ? null : g));
  };
  const cerrar = () => setAbierto(null);
  const state = useRef({
    angle: -90,
    velocity: 0, // grados por fotograma tras soltar
    dragging: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastAngle: 0,
    lastTime: 0,
    moved: false,
    reduced: false,
    size: 0,
    open: false,
    grupo: "servicios" as Grupo,
    progress: 0, // 0 cerrado, 1 abierto
  });

  // Desde otras páginas, «/?menu=alvelal» (o colabora / servicios) abre ese grupo al llegar
  useEffect(() => {
    const url = new URL(window.location.href);
    const g = url.searchParams.get("menu");
    if (!esGrupo(g)) return;
    setGrupo(g);
    setAbierto(g);
    url.searchParams.delete("menu");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  useEffect(() => {
    state.current.open = open;
    state.current.grupo = grupo;
    if (state.current.reduced) state.current.progress = open ? 1 : 0;
  }, [open, grupo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (contacto ? setContacto(false) : setAbierto(null));
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, contacto]);

  useEffect(() => {
    const s = state.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    s.reduced = mq.matches;
    const onMq = () => (s.reduced = mq.matches);
    mq.addEventListener("change", onMq);

    const el = ring.current!;
    const ro = new ResizeObserver(() => {
      s.size = el.clientWidth;
      place();
    });
    ro.observe(el);

    function put(li: HTMLElement | null, x: number, y: number, d: number, scale: number, opacity: number) {
      if (!li) return;
      li.style.transform = `translate3d(${Math.round(x - d / 2)}px, ${Math.round(y - d / 2)}px, 0) scale(${scale.toFixed(3)})`;
      li.style.width = li.style.height = `${d}px`;
      li.style.opacity = opacity.toFixed(3);
    }

    function place() {
      const size = s.size;
      const c = size / 2;
      const p = ease(s.progress);
      const d = size * SPHERE;
      ORBITA.forEach((sec, i) => {
        const a = ((s.angle + i * (360 / ORBITA.length)) * Math.PI) / 180;
        const ox = c + size * RADIUS * Math.cos(a);
        const oy = c + size * RADIUS * Math.sin(a);
        if (sec.id === s.grupo) {
          // Servicios / Apóyanos viaja al centro
          put(items.current[i], lerp(ox, c, p), lerp(oy, c, p), lerp(d, size * CENTER, p), 1, 1);
        } else {
          const r = size * lerp(RADIUS, OPEN_RADIUS, p);
          put(items.current[i], c + r * Math.cos(a), c + r * Math.sin(a), d, lerp(1, OPEN_SCALE, p), lerp(1, OPEN_OPACITY, p));
        }
      });
      GRUPOS.forEach((g) => {
        const lista = subs.current[g];
        const n = N_SUBS[g];
        for (let i = 0; i < n; i++) {
          const li = lista[i];
          // un poco escalonadas al salir
          const q = g === s.grupo ? Math.min(1, Math.max(0, (s.progress - i * (0.48 / n)) / 0.68)) : 0;
          const a = (ANGULOS[g][i] * Math.PI) / 180;
          const r = size * SUB_RADIUS * lerp(0.4, 1, ease(q));
          put(li ?? null, c + r * Math.cos(a), c + r * Math.sin(a), size * SUB_SPHERE, lerp(0.3, 1, ease(q)), ease(q));
          if (li) li.style.visibility = q > 0 ? "visible" : "hidden";
        }
      });
      if (center.current) {
        // La bola central se queda cuando es ella la que abre sus bolas
        const pc = s.grupo === "alvelal" ? 0 : p;
        center.current.style.opacity = (1 - pc).toFixed(3);
        center.current.style.transform = `scale(${lerp(1, 0.6, pc).toFixed(3)})`;
        center.current.style.visibility = pc >= 1 ? "hidden" : "visible";
      }
      if (dashed.current) dashed.current.style.opacity = (1 - p).toFixed(3);
    }

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - prev) / 1000;
      prev = now;
      // Con el menú apagado por el viaje del inicio no hay nada que mover
      if (el.closest("[data-apagado]")) {
        raf = requestAnimationFrame(tick);
        return;
      }
      // abrir / cerrar Servicios
      const target = s.open ? 1 : 0;
      if (s.progress !== target) {
        const step = (dt * 1000) / OPEN_MS;
        s.progress = s.open ? Math.min(1, s.progress + step) : Math.max(0, s.progress - step);
      }
      if (!s.dragging && !s.open && s.progress === 0) {
        if (Math.abs(s.velocity) > 0.02) {
          s.angle += s.velocity;
          s.velocity *= FRICTION;
        } else if (!s.reduced && !document.hidden) {
          s.angle += AUTO_DEG_PER_SEC * dt;
        }
      }
      place();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mq.removeEventListener("change", onMq);
    };
  }, []);

  function pointerAngle(e: React.PointerEvent) {
    const rect = ring.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)) * 180) / Math.PI;
  }

  function onPointerDown(e: React.PointerEvent) {
    const s = state.current;
    if (e.button !== 0 || s.open) return;
    s.pointerId = e.pointerId;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.lastAngle = pointerAngle(e);
    s.lastTime = performance.now();
    s.moved = false;
    s.velocity = 0;
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = state.current;
    if (e.pointerId !== s.pointerId) return;
    if (!s.dragging) {
      if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < TAP_THRESHOLD_PX) return;
      s.dragging = true;
      s.moved = true;
      ring.current!.setPointerCapture(e.pointerId);
    }
    const a = pointerAngle(e);
    let delta = a - s.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    s.angle += delta;
    const now = performance.now();
    const frames = Math.max(1, (now - s.lastTime) / 16.7);
    s.velocity = delta / frames;
    s.lastAngle = a;
    s.lastTime = now;
  }

  function onPointerUp(e: React.PointerEvent) {
    const s = state.current;
    if (e.pointerId !== s.pointerId) return;
    s.dragging = false;
    s.pointerId = -1;
    if (s.reduced) s.velocity = 0;
    if (performance.now() - s.lastTime > 80) s.velocity = 0;
  }

  const bubble = "pixelated absolute inset-0 h-full w-full drop-shadow-[0_6px_8px_rgb(20_50_90/0.35)] transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95";
  const label = "absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 font-pixel leading-tight shadow-[0_3px_10px_-4px_rgb(20_50_90/0.5)]";
  const fade = { opacity: intro ? 0 : 1, transition: "opacity 800ms ease-out 200ms" };

  const subsDe: Record<Grupo, Sub[]> = {
    servicios: SERVICES.map((sv) => ({ id: sv.id, esfera: sv.id, href: sv.href, label: ts(`${sv.id}.label`) })),
    colabora: BOLAS_APOYANOS.map((b) => ({ ...b, label: tm(`apoyanos.${b.id}`) })),
    alvelal: BOLAS_ALVELAL.map((b) => ({ ...b, label: tm(`alvelal.${b.id}`) })),
  };

  function subBola(g: Grupo, b: Sub) {
    const activa = abierto === g;
    const dentro = (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/art/burbuja-${b.esfera}.png`} alt="" draggable={false} className={bubble} />
        {b.icono ? (
          // Logo de la red en pixel art (22 px sobre una esfera de 38), centrado en la esfera
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/art/icono-${b.icono}.png`} alt="" draggable={false}
            className="pixelated pointer-events-none absolute left-1/2 top-1/2 w-[58%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 group-hover:-translate-y-[calc(50%+2px)]" />
        ) : null}
        <span className={`${label} bg-papel/95 text-[14px] text-tinta`}>{b.label}</span>
      </>
    );
    const cls = "group relative block h-full w-full rounded-full";
    const tab = activa ? undefined : -1;
    if (b.accion === "contacto") {
      return (
        <button type="button" tabIndex={tab} onClick={() => setContacto(true)} className={cls} aria-haspopup="dialog">
          {dentro}
        </button>
      );
    }
    if (!b.href) {
      // Aún sin enlace (versión de prueba): se ve, pero no hace nada
      return (
        <button type="button" tabIndex={tab} aria-disabled="true" title={tm("pronto")} className={`${cls} cursor-default`}>
          {dentro}
          <span className="sr-only">{tm("pronto")}</span>
        </button>
      );
    }
    if (/^https?:/.test(b.href)) {
      return (
        <a href={b.href} target="_blank" rel="noopener noreferrer" draggable={false} tabIndex={tab} className={cls} aria-label={`${b.label} (${tm("nuevaPestana")})`}>
          {dentro}
        </a>
      );
    }
    return (
      <Link href={b.href} draggable={false} tabIndex={tab} className={cls}>
        {dentro}
      </Link>
    );
  }

  return (
    // En pantallas bajas las esferas se encogen para que el menú entero (tablón, esferas y lema) quepa
    <div
      ref={ring}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={(e) => {
        // Si ha sido un arrastre, que no se abra la sección.
        if (state.current.moved) {
          e.preventDefault();
          e.stopPropagation();
          state.current.moved = false;
        }
      }}
      className="relative mx-auto aspect-square w-full max-w-[min(420px,max(260px,100dvh-335px))] touch-none select-none lg:max-w-[min(500px,max(260px,100dvh-335px))]"
    >
      {/* Al tocar fuera de las burbujas con un grupo abierto, se cierra */}
      {open ? <button type="button" aria-label={tm("cerrar")} onClick={cerrar} className="absolute -inset-4 cursor-default" /> : null}
      <div data-viaje-apaga className="pointer-events-none absolute inset-0">
        <div data-intro-menu style={fade} className="absolute inset-0">
          <div
            ref={dashed}
            aria-hidden
            className="absolute rounded-full border-2 border-dashed border-white/55"
            style={{ inset: `${(0.5 - RADIUS) * 100}%` }}
          />
        </div>
      </div>

      {/* AlVelAl, en el centro, con el logo: abre alrededor la web, el contacto y las redes */}
      <div className="pointer-events-none absolute inset-0 z-[15] flex items-center justify-center">
        <div ref={center} className="relative aspect-square" style={{ width: `${CENTER * 100}%` }}>
          <button
            type="button"
            onClick={() => abrir("alvelal")}
            draggable={false}
            tabIndex={open && abierto !== "alvelal" ? -1 : undefined}
            aria-expanded={abierto === "alvelal"}
            aria-controls="hub-alvelal"
            data-viaje-bola="centro"
            className={`group absolute inset-0 block rounded-full ${open && abierto !== "alvelal" ? "pointer-events-none" : "pointer-events-auto"}`}
            aria-label={abierto === "alvelal" ? tm("cerrar") : t(`${CENTRO.id}.long`)}
          >
            <div ref={centerRef} className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/burbuja-asociacion.png" alt="" draggable={false} className={bubble} data-intro-menu style={fade} />
            </div>
            {logo}
            <span className={`${label} bg-oliva text-[15px] text-crema`} data-intro-menu style={fade}>
              AlVelAl{abierto === "alvelal" ? " ✕" : ""}
            </span>
          </button>
        </div>
      </div>

      <ul aria-label={t("navLabel")} data-intro-menu style={fade}>
        {ORBITA.map((sec, i) => (
          <li
            key={sec.id}
            ref={(el) => {
              items.current[i] = el;
            }}
            className="absolute left-0 top-0 z-10 will-change-transform"
            style={{ width: 0, height: 0 }}
          >
            {esGrupo(sec.id) ? (
              <button
                type="button"
                aria-expanded={abierto === sec.id}
                aria-controls={`hub-${sec.id}`}
                tabIndex={open && abierto !== sec.id ? -1 : undefined}
                onClick={() => abrir(sec.id as Grupo)}
                data-viaje-bola={sec.id}
                className={`group relative block h-full w-full rounded-full ${open && abierto !== sec.id ? "pointer-events-none" : ""}`}
                aria-label={abierto === sec.id ? tm("cerrar") : t(`${sec.id}.long`)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/art/burbuja-${sec.id}.png`} alt="" draggable={false} className={bubble} />
                <span className={`${label} bg-papel/95 text-[16px] text-tinta`}>
                  {t(`${sec.id}.short`)}
                  {abierto === sec.id ? " ✕" : ""}
                </span>
              </button>
            ) : (
              <Link
                href={sec.href}
                draggable={false}
                tabIndex={open ? -1 : undefined}
                data-viaje-bola={sec.id}
                className={`group relative block h-full w-full rounded-full ${open ? "pointer-events-none" : ""}`}
                aria-label={t(`${sec.id}.long`)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/art/burbuja-${sec.id}.png`} alt="" draggable={false} className={bubble} />
                <span className={`${label} bg-papel/95 text-[16px] text-tinta`}>{t(`${sec.id}.short`)}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>

      {GRUPOS.map((g) => (
        <ul key={g} id={`hub-${g}`} data-viaje-apaga aria-label={g === "alvelal" ? "AlVelAl" : t(`${g}.long`)}>
          {subsDe[g].map((b, i) => (
            <li
              key={b.id}
              ref={(el) => {
                subs.current[g][i] = el;
              }}
              className="absolute left-0 top-0 z-20 will-change-transform"
              style={{ width: 0, height: 0, visibility: "hidden" }}
            >
              {subBola(g, b)}
            </li>
          ))}
        </ul>
      ))}

      {contacto ? <FichaContacto onClose={() => setContacto(false)} /> : null}
    </div>
  );
}

/** Ficha de contacto de AlVelAl (bola «Contacto»): formulario y, al lado, el correo y el teléfono. */
function FichaContacto({ onClose }: { onClose: () => void }) {
  const tm = useTranslations("menuInicio");
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => btn.current?.focus(), []);
  const c = ENLACES.contacto;
  const [estado, enviar, enviando] = useActionState(enviarContacto, undefined);
  const mailto = (e: { nombre?: string; mensaje?: string }) =>
    `mailto:${c.email}?subject=${encodeURIComponent(`${tm("contacto.asunto")}${e.nombre ? `: ${e.nombre}` : ""}`)}&body=${encodeURIComponent(e.mensaje ?? "")}`;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[rgb(20_40_70/0.35)] p-4"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-contacto-titulo"
        onClick={(e) => e.stopPropagation()}
        className="pixel-box relative my-auto w-full max-w-[680px] bg-papel p-5 text-tinta"
      >
        <button ref={btn} type="button" onClick={onClose} aria-label={tm("cerrar")} className="absolute right-2 top-1 px-2 font-pixel text-[22px] leading-none">
          ✕
        </button>
        <h2 id="ficha-contacto-titulo" className="font-pixel text-[26px] leading-none">{tm("contacto.titulo")}</h2>
        <p className="mt-1 text-[14px] text-gris">{tm("contacto.texto")}</p>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row">
          {estado?.ok ? (
            <p role="status" className="flex-1 self-center text-center font-pixel text-[20px] text-oliva">{tm("contacto.enviado")}</p>
          ) : (
            <form action={enviar} className="flex flex-1 flex-col gap-3">
              <label className={labelCls}>
                {tm("contacto.nombre")}
                <input className={inputCls} name="nombre" required minLength={2} maxLength={80} autoComplete="name" defaultValue={estado?.nombre} />
              </label>
              <label className={labelCls}>
                {tm("contacto.tuCorreo")}
                <input className={inputCls} name="email" type="email" required maxLength={120} autoComplete="email" defaultValue={estado?.email} />
              </label>
              <label className={labelCls}>
                {tm("contacto.mensaje")}
                <textarea className={`${inputCls} h-32 py-2`} name="mensaje" required minLength={10} maxLength={2000} defaultValue={estado?.mensaje} />
              </label>
              {/* Trampa para robots: oculta para las personas */}
              <input name="web" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
              {estado?.error === "campos" ? <p role="alert" className="text-[14px] font-bold text-tierra">{tm("contacto.faltan")}</p> : null}
              {estado?.error === "correo" ? (
                <p role="alert" className="text-[14px] text-tierra">
                  {tm("contacto.noSale")}{" "}
                  <a href={mailto(estado)} className="font-bold underline underline-offset-2">{tm("contacto.abrirCorreo")}</a>
                </p>
              ) : null}
              <button className={primaryBtn} disabled={enviando}>{enviando ? tm("contacto.enviando") : tm("contacto.enviar")}</button>
            </form>
          )}
          <ul className="flex flex-col gap-3 text-[16px] sm:w-[210px] sm:border-l-2 sm:border-dashed sm:border-linea sm:pl-5">
            {c.email ? (
              <li>
                <span className="block text-[12px] font-bold uppercase tracking-wide text-gris">{tm("contacto.email")}</span>
                <a href={`mailto:${c.email}`} className="break-all underline underline-offset-2">{c.email}</a>
              </li>
            ) : null}
            {c.telefono ? (
              <li>
                <span className="block text-[12px] font-bold uppercase tracking-wide text-gris">{tm("contacto.telefono")}</span>
                <a href={`tel:${c.telefono.replace(/\s/g, "")}`} className="underline underline-offset-2">{c.telefono}</a>
              </li>
            ) : null}
            {c.formulario ? (
              <li>
                <a href={c.formulario} target="_blank" rel="noopener noreferrer" className="text-[14px] underline underline-offset-2">{tm("contacto.web")}</a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </div>
  );
}
