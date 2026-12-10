import P from "./proyeccion.json";

/**
 * Proyección del mapa isométrico (la misma que scripts/art/mapa.py).
 * Pasa una latitud/longitud a píxeles de la ilustración mapa-base.webp,
 * teniendo en cuenta la altura del terreno en ese punto.
 */

const C30 = Math.cos(Math.PI / 6);
const S30 = Math.sin(Math.PI / 6);
const G = P.grid;

export const MAP_W = P.width;
export const MAP_H = P.height;

function heightAt(lat: number, lng: number): number {
  const fr = (G.lat1 - lat) / G.step;
  const fc = (lng - G.lng0) / G.step;
  const r = Math.max(0, Math.min(G.rows - 1.001, fr));
  const c = Math.max(0, Math.min(G.cols - 1.001, fc));
  const r0 = Math.floor(r), c0 = Math.floor(c);
  const fy = r - r0, fx = c - c0;
  const h = (rr: number, cc: number) => G.h[rr * G.cols + cc];
  return (
    h(r0, c0) * (1 - fx) * (1 - fy) + h(r0, c0 + 1) * fx * (1 - fy) +
    h(r0 + 1, c0) * (1 - fx) * fy + h(r0 + 1, c0 + 1) * fx * fy
  );
}

/** ¿Cae el punto dentro del territorio AlVelAl? (rejilla gruesa, ~1 km) */
export function insideTerritory(lat: number, lng: number): boolean {
  const r = Math.round((G.lat1 - lat) / G.step);
  const c = Math.round((lng - G.lng0) / G.step);
  if (r < 0 || c < 0 || r >= G.rows || c >= G.cols) return false;
  return G.inside[r * G.cols + c] === "1";
}

export function project(lat: number, lng: number): { x: number; y: number } {
  const u = (lng - P.lngO) * P.kx;
  const v = (lat - P.latO) * P.ky;
  const h = heightAt(lat, lng);
  return {
    x: (u + v) * C30 * P.s + P.ox,
    y: (u - v) * S30 * P.s - ((h - P.h0) / 1000) * P.exag * P.s + P.oy,
  };
}

/** Inversa aproximada: de un píxel del mapa a latitud/longitud (iterando con la altura). */
export function unproject(x: number, y: number): { lat: number; lng: number } {
  let h = P.h0;
  let lat = P.latO, lng = P.lngO;
  for (let i = 0; i < 6; i++) {
    const a = (x - P.ox) / (C30 * P.s); // u + v
    const t = (y - P.oy + ((h - P.h0) / 1000) * P.exag * P.s) / (S30 * P.s); // u - v
    const u = (a + t) / 2, v = (a - t) / 2;
    lng = P.lngO + u / P.kx;
    lat = P.latO + v / P.ky;
    h = heightAt(lat, lng);
  }
  return { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
}
