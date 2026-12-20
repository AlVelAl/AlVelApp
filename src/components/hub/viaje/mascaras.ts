import { VIAJE } from "./config";

/** Máscara de una capa de 480×270: qué píxeles no son transparentes, su centro y su caja. */
export type Mascara = { alfa: Uint8Array; w: number; h: number; cx: number; cy: number; caja: [number, number, number, number] };

function cargarImagen(src: string) {
  return new Promise<HTMLImageElement>((ok, mal) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = mal;
    im.src = src;
  });
}

export async function cargarMascara(ruta: string): Promise<{ mascara: Mascara; datos: ImageData }> {
  const im = await cargarImagen(VIAJE.BASE + ruta);
  const w = im.naturalWidth;
  const h = im.naturalHeight;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(im, 0, 0);
  const datos = g.getImageData(0, 0, w, h);
  const crudo = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) crudo[i] = datos.data[i * 4 + 3] > 16 ? 1 : 0;
  // Las capas de las comarcas son un rayado: se rellenan los huecos entre rayas para que toda
  // la comarca responda al ratón (cierre morfológico de 3 píxeles).
  const alfa = erosionar(dilatar(crudo, w, h, 3), w, h, 3);
  let sx = 0, sy = 0, n = 0;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < w * h; i++) {
    if (alfa[i]) {
      const x = i % w, y = (i / w) | 0;
      sx += x; sy += y; n++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { mascara: { alfa, w, h, cx: n ? sx / n : w / 2, cy: n ? sy / n : h / 2, caja: [x0, y0, x1, y1] }, datos };
}

function paso(a: Uint8Array, w: number, h: number, crecer: boolean) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = crecer ? 0 : 1;
      for (let dy = -1; dy <= 1 && v === (crecer ? 0 : 1); dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          const b = xx >= 0 && yy >= 0 && xx < w && yy < h ? a[yy * w + xx] : 0;
          if (crecer && b) { v = 1; break; }
          if (!crecer && !b) { v = 0; break; }
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}
const dilatar = (a: Uint8Array, w: number, h: number, r: number) => { for (let i = 0; i < r; i++) a = paso(a, w, h, true); return a; };
const erosionar = (a: Uint8Array, w: number, h: number, r: number) => { for (let i = 0; i < r; i++) a = paso(a, w, h, false); return a; };

/** ¿El punto (en el lienzo de 960×540) cae dentro de la máscara (de 480×270)? */
export function dentro(m: Mascara, x960: number, y960: number) {
  const x = Math.floor(x960 / 2);
  const y = Math.floor(y960 / 2);
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
  return m.alfa[y * m.w + x] === 1;
}

/** Resaltado de una zona: su máscara aclarada un 22 % y un borde de luz (como imagen). */
export function capaDeLuz(m: Mascara) {
  const { w, h, alfa } = m;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  const img = g.createImageData(w, h);
  const en = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && alfa[y * w + x] === 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!en(x, y)) continue;
      const i = (y * w + x) * 4;
      const borde = !en(x - 1, y) || !en(x + 1, y) || !en(x, y - 1) || !en(x, y + 1);
      img.data[i] = 255;
      img.data[i + 1] = borde ? 246 : 255;
      img.data[i + 2] = borde ? 200 : 255;
      img.data[i + 3] = borde ? 235 : 56; // ≈22 % de blanco encima
    }
  }
  g.putImageData(img, 0, 0);
  return cv.toDataURL();
}
