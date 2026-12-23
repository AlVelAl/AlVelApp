"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { crearViaje } from "./motor/viaje";
import "./viaje.css";

/**
 * El viaje del inicio: un solo lienzo a pantalla completa que dibuja en vivo el fondo del menú y,
 * al bajar, la historia de AlVelAl, hasta volver al menú.
 *
 * - El motor está en motor/ (los ritmos, en TRAMOS y RITMO de motor/viaje.js; las cifras, en
 *   motor/datos-cifras.js). Aquí solo se monta, se apaga al salir y se le da el menú de verdad.
 * - Los huecos vacíos (cartas, retornos, zonas…) los rellena el motor.
 * - Con «reducir movimiento» el motor no anima nada por su cuenta; los textos siguen al scroll.
 */

type ConAvisos = Window & { __viajeListo?: boolean; __menuListo?: boolean };

export function Viaje({ children }: { children: ReactNode }) {
  const t = useTranslations("viajeVivo");
  const raiz = useRef<HTMLElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // La entrada con nubes (HubScene) avisa al terminar: hasta entonces no sale «Baja para descubrir…»
    let menuListo = false;
    let espera = 0;
    const alMenu = () => {
      espera = window.setTimeout(() => (menuListo = true), 900);
    };
    const w = window as ConAvisos;
    if (w.__menuListo) menuListo = true;
    else window.addEventListener("menu-listo", alMenu, { once: true });

    const apagar = crearViaje({
      raiz: raiz.current!,
      ui: ui.current!,
      lienzo: lienzo.current!,
      capaMenu: menu.current!,
      t: t as (clave: string) => string,
      familia: getComputedStyle(ui.current!).fontFamily,
      menuListo: () => menuListo,
      // …y HubScene espera a este aviso para abrir las nubes
      alEstarListo: () => {
        w.__viajeListo = true;
        window.dispatchEvent(new Event("viaje-listo"));
      },
    });
    return () => {
      apagar();
      window.clearTimeout(espera);
      window.removeEventListener("menu-listo", alMenu);
    };
  }, [t]);

  const frase = (id: string, clave: "frase" | "fraseZonas" | "fraseAmbitos") => (
    <h2 className="texto frase" id={id}>
      <span>{`${t(`${clave}.antes`)} `}</span>
      <b>{t(`${clave}.clave`)}</b>
      <span>{` ${t(`${clave}.despues`)}`}</span>
    </h2>
  );

  return (
    <section ref={raiz} aria-label={t("titulo")} className="viaje-raiz relative min-h-dvh">
      <div ref={ui} className="vj">
        <canvas ref={lienzo} id="vj-mundo" aria-hidden="true" />
        <div id="vj-ui">
          <h2 className="texto" id="vj-t-historia">{t("historia")}</h2>
          <div id="vj-comarcas" />
          <aside id="vj-ficha" role="status">
            <h3 />
            <small />
            <p />
          </aside>
          <h2 className="texto oro" id="vj-t-retos">{t("retos")}</h2>
          <section id="vj-cartas" aria-label={t("retosEtiqueta")} />
          <section id="vj-origen" aria-label={t("origenEtiqueta")}>
            <p className="texto">{t("origen.problema")}</p>
            <p className="texto">{t("origen.comprendieron")}</p>
            <p className="texto oro">{t("origen.conectar")}</p>
          </section>
          <div id="vj-nacio">
            <h2 className="texto oro">{t("nacio")}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/inicio/viaje/logo-pixel.png" alt="AlVelAl" />
          </div>
          {frase("vj-frase", "frase")}
          <section id="vj-retornos" aria-label={t("retornosEtiqueta")} />
          <section id="vj-vista" aria-label={t("vistaEtiqueta")} />
          {frase("vj-frase-zonas", "fraseZonas")}
          <section id="vj-zonas" aria-label={t("zonasEtiqueta")} />
          {frase("vj-frase-ambitos", "fraseAmbitos")}
          <section id="vj-ambitos" aria-label={t("ambitosEtiqueta")} />
          <p className="texto" id="vj-guia" />
          <h2 className="texto" id="vj-t-vision">{t("vision")}</h2>
          <p className="texto oro" id="vj-t-orgullo">{t("orgullo")}</p>
          <ul id="vj-cifras" aria-label={t("cifrasEtiqueta")} />
          <h2 className="texto" id="vj-t-apoyo">{t("apoyo")}</h2>
          <p className="texto oro" id="vj-t-sumate">{t("sumate")}</p>
        </div>
        <p className="texto" id="vj-aviso" />
        <button type="button" id="vj-saltar">{t("saltar")}</button>
      </div>

      {/* El menú de verdad: el motor lo sube y lo apaga al empezar a bajar, y lo devuelve al final */}
      <div className="pointer-events-none sticky top-0 z-50 h-dvh">
        <div ref={menu} className="pointer-events-auto absolute inset-x-0 top-0">
          {children}
        </div>
      </div>
    </section>
  );
}
