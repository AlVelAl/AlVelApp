/* eslint-disable @typescript-eslint/no-unused-vars */
/* El tractor cruza la pantalla entera, de derecha a izquierda, y su polvo crece detrás hasta taparla.
   Con la pantalla llena (LLENO) se cambia el valle por la mesa y el polvo se va deshaciendo.
   Va con el scroll, hacia delante y hacia atrás; el tiempo solo remueve el polvo y hace temblar el motor. */
export function crearPolvo({ Mundo }) {
  const { arte, pinta, v, cam, extras, X, Y, quieto } = Mundo, LLENO = .76, SALE = .6, SUELO = 249;
  let avance = 0;
  const TONOS = [[196, 170, 128], [220, 199, 160], [238, 224, 194], [251, 244, 226]], BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + .5) / 16);
  // ruido que se repite cada 256 píxeles: da los bultos de la polvareda
  const R = new Float32Array(65536);
  for (const [cel, peso] of [[64, .42], [32, .33], [16, .25]]) {
    const n = 256 / cel, g = Float32Array.from({ length: n * n }, Math.random), s = q => q * q * (3 - 2 * q);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = x / cel | 0, j = y / cel | 0, a = s(x / cel - i), b = s(y / cel - j), k = (p, q) => g[(q % n) * n + p % n];
      R[y * 256 + x] += peso * ((k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b);
    }
  }
  const tela = document.createElement('canvas'), g = tela.getContext('2d'); let datos;
  const en01 = q => q < 0 ? 0 : q > 1 ? 1 : q;
  // el tractor pasa por delante, a su distancia: mientras la cámara se acerca a la casa, él conserva su tamaño
  const PLANO = { x: 262, y: 188, z: 2 };
  extras.push((c, t) => {
    if (avance <= 0 || avance >= 1 || quieto) return; const suya = { ...cam }; if (avance < LLENO) Object.assign(cam, PLANO);
    const g2 = 2 * v.s, w = Math.ceil(v.w / g2), h = Math.ceil(v.h / g2);          // 1 píxel de polvo = 1 píxel del dibujo de cerca
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; datos = g.createImageData(w, h); }
    const ys = Math.round(Y(SUELO) / g2), xt = w + 6 - (w + 56) * (avance / SALE);
    if (avance < SALE + .02) {                                                       // surcos recién hechos y tractor
      const mx = q => cam.x + (q * g2 - v.cx) / cam.z / v.s, x = mx(xt), fin = mx(w);
      for (let s = x + 33; s < fin; s += 64) pinta(arte.surcos, s, SUELO - 3, 64, 6);
      pinta(arte['tractor-grande'], x, SUELO - 18 + (Math.floor(t * 11) % 2 ? -.4 : 0), 38, 20, (Math.floor(-xt * .4) % 3 + 3) % 3 * 38, 0);
    }
    const tras = xt + 30, llena = en01((avance - SALE * .82) / (LLENO - .03 - SALE * .82)), quita = en01((avance - LLENO) / (1 - LLENO)), px = datos.data;
    const ox = Math.floor(t * 9 + quita * 40), oy = Math.floor(t * 5 + quita * 26);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const n = R[((y + oy) & 255) * 256 + ((x + ox) & 255)]; let d;
      if (avance >= LLENO) d = 1.75 * (1 - quita) - .3 + (n - .5) * 1.5 * quita;
      else {
        const b = x - tras; d = 0;
        if (b > 0) { const alto = ys - 7 - b * .5 - (n - .42) * 130 * en01(b / 70), bajo = ys + 7 + b * .3; d = en01((y - alto) / (12 + b * .16)) * en01((bajo - y) / 9) * en01(b / 12) * (.8 + .5 * en01(b / 110)); }
        d += llena * llena * 1.6;
      }
      d += (n - .5) * 1.5 * (1 - llena * .7) * en01(d * 3); const by = BAYER[(y & 3) * 4 + (x & 3)];
      if (d < .28 + by * .42) { px[i + 3] = 0; continue; }
      const luz = (R[((y + oy + 5) & 255) * 256 + ((x + ox + 4) & 255)] - n) * -9 + 1.7 + (n - .5) * 2.2, k = TONOS[Math.max(0, Math.min(3, Math.floor(luz + by)))];
      px[i] = k[0]; px[i + 1] = k[1]; px[i + 2] = k[2]; px[i + 3] = 255;
    }
    Object.assign(cam, suya); g.putImageData(datos, 0, 0); c.drawImage(tela, 0, 0, w, h, 0, 0, w * g2, h * g2);
  });
  return { LLENO, poner(a) { avance = a; } };
}
