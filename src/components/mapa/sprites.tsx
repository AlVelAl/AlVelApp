"use client";
import ANIM from "../../../public/art/mapa/sprites/vida/animaciones.json";

export type Anim = { frame_w: number; frame_h: number; frames: number; ms_por_frame: number };
export const ANIMS = ANIM as Record<string, Anim>;
export const SP = "/art/mapa/sprites/";
/** «vida/proyectos/coloquios_tira.png» → su entrada de animaciones.json (o null si es un dibujo quieto). */
export function animOf(src: string): Anim | null {
  const m = src.match(/vida\/(.+)_tira\.png$/);
  return m ? ANIMS[m[1]] ?? null : null;
}
/** Escala en pantalla de un sprite: la del mapa (las piezas van a ×2), pero nunca menos de ½ y en pasos enteros hasta ×3. */
export function spriteScale(s: number) {
  const q = 2 * s;
  return q < 0.75 ? 0.5 : q < 1.5 ? 1 : q < 2.5 ? 2 : q < 3.5 ? 3 : q;
}


export function SpriteImg({ src, flip }: { src: string; flip?: boolean }) {
  const a = animOf(src);
  if (a) {
    return (
      <span className="sprite-img tira block" style={{
        width: a.frame_w, height: a.frame_h, backgroundImage: `url(${SP}${src})`,
        ["--tira-dx" as string]: `-${a.frame_w * a.frames}px`, ["--tira-n" as string]: a.frames, ["--tira-ms" as string]: `${a.frames * a.ms_por_frame}ms`,
        transform: flip ? "scaleX(-1)" : undefined,
      } as React.CSSProperties} />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={SP + src} alt="" draggable={false} className="sprite-img px-img pixelated block max-w-none" />;
}

