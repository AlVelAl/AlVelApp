import { VidaPaisaje } from "./VidaPaisaje";
import { CIELO } from "@/lib/paisaje-geo";

/**
 * Fondo del inicio: el paisaje del altiplano en pixel art (vertical en móvil,
 * horizontal en pantallas anchas), unas nubes que pasan despacio, y el tractor
 * y los pájaros de VidaPaisaje.
 */
const DERIVA = [
  { n: 1, top: "6%", w: "clamp(150px, 34vw, 300px)", dur: 140, delay: -20 },
  { n: 5, top: "15%", w: "clamp(170px, 40vw, 340px)", dur: 190, delay: -120 },
  { n: 3, top: "27%", w: "clamp(110px, 24vw, 210px)", dur: 120, delay: -70 },
  { n: 8, top: "36%", w: "clamp(130px, 28vw, 240px)", dur: 170, delay: -150 },
];

export function Paisaje() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ background: CIELO }}>
      <picture>
        <source media="(min-aspect-ratio: 4/5)" srcSet="/art/paisaje-ancho.png" />
        {/* Colocación en globals.css (.paisaje-img), igual que src/lib/paisaje-geo.ts */}
        <img src="/art/paisaje-alto.png" alt="" className="paisaje-img pixelated" />
      </picture>
      {DERIVA.map((c) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={c.n}
          src={`/art/nube-${c.n}.png`}
          alt=""
          className="nube-deriva pixelated absolute left-0 opacity-90"
          style={{ top: c.top, width: c.w, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
        />
      ))}
      <VidaPaisaje />
    </div>
  );
}
