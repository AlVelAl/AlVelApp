 
/* Seis grandes ámbitos: seis escenas pequeñas repartidas por el territorio, con gente que se mueve. El ratón es la lupa:
   lejos de las escenas es pequeña y solo aumenta el suelo; al acercarse a una crece y enseña la actividad; al alejarse, encoge. */
export function crearAmbitos({ Mundo, DATOS, Mesa, Zonas, t }) {
  const { pinta, marco, arte, c, X, Y, cam, v, extras, quieto } = Mundo, G = DATOS.ambitos, { gente: mini } = Zonas;
  const tope = (a, b, x) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t);
  // sitio en el terreno (píxeles del pueblo), de izquierda a derecha; nombre, texto y color
  const SITIOS = [
    { x: 83, y: 384, nombre: t('ambitos.restauracion.nombre'), dice: t('ambitos.restauracion.texto'), color: '#3e7a4a' },
    { x: 192, y: 424, nombre: t('ambitos.social.nombre'), dice: t('ambitos.social.texto'), color: '#c0503c' },
    { x: 300, y: 322, nombre: t('ambitos.economica.nombre'), dice: t('ambitos.economica.texto'), color: '#c9821f' },
    { x: 412, y: 348, nombre: t('ambitos.agricultura.nombre'), dice: t('ambitos.agricultura.texto'), color: '#5f8f33' },
    { x: 522, y: 428, nombre: t('ambitos.transferencia.nombre'), dice: t('ambitos.transferencia.texto'), color: '#7a5a8f' },
    { x: 617, y: 256, nombre: t('ambitos.inspiracion.nombre'), dice: t('ambitos.inspiracion.texto'), color: '#4070b8' }];

  /* ---------- las escenas, en pequeño ---------- */
  const f2 = (t, r, i = 0) => Math.floor(t * r + i) % 2, habla = (t, i) => Math.sin(t * 1.7 + i * 2) > .2 ? (f2(t, 2.4, i) ? 'gesto' : 'gesto2') : 'quieto';
  const oveja = (t, i, x, y) => pinta(arte.oveja, x + Math.round(Math.sin(t * .23 + i * 2) * 4), y - 6, 6, 6, Math.sin(t * .7 + i) > 0 ? 0 : 6, 0, Math.cos(t * .23 + i * 2) < 0);
  const PEQUENAS = [
    t => { const k = (t * 5) % 60, ida = k < 30; mini(9, 'caja', 62 + (ida ? k : 60 - k), 377, !ida); mini(0, f2(t, 1.6) ? 'planta' : 'planta2', 64, 392); mini(5, f2(t, 1.4, .5) ? 'planta' : 'planta2', 88, 388, true); mini(7, f2(t, 1.7, .3) ? 'planta' : 'planta2', 104, 396, true); },
    t => { [[4, 'sienta', 181, 419, 0], [1, habla(t, 0), 192, 417, 0], [9, 'sienta', 203, 419, 1], [2, 'sienta', 172, 428, 0], [11, 'sienta', 212, 428, 1], [7, 'sienta', 183, 437, 0], [8, 'sienta', 202, 437, 1]].forEach(([n, p, x, y, izq], i) => mini(n, p, x, y - (p === 'sienta' && Math.sin(t * .9 + i * 2.1) > .85 ? 0 : 0), !!izq)); },
    t => { mini(3, habla(t, 1), 299, 325); pinta(arte['ambitos-mini'], 283, 306, 34, 26); mini(6, habla(t, 2.4), 279, 334); mini(10, 'quieto', 320, 335, true); },
    t => { mini(0, Math.sin(t * .6) > .3 ? 'gesto' : 'quieto', 414, 358); [[386, 360], [398, 369], [430, 362], [442, 371], [424, 373]].forEach(([x, y], i) => oveja(t, i, x, y)); },
    t => { pinta(arte['ambitos-mini'], 494, 411, 20, 22, 36, 0); mini(5, habla(t, 3), 521, 432, Math.sin(t * .5) > .4); [[9, 536, 430], [2, 546, 433], [3, 534, 439], [4, 545, 442], [8, 555, 438]].forEach(([n, x, y], i) => mini(n, i === 1 && Math.sin(t * .8) > .8 ? 'gesto' : 'quieto', x, y, true)); }];
  const pequenas = t => { for (const f of PEQUENAS) f(t); };

  /* ---------- las escenas, dentro de la lupa ---------- */
  const g = (n, x, by, t, izq = false, fase = 0) => { const [f, N, fps] = G[n]; pinta(arte['ambitos-gente'], x - (izq ? 30 : 26), by - 54, 56, 60, (quieto ? 0 : Math.floor(t * fps + fase) % N) * 56, f * 60, izq); };
  const bicho = (f, x, by, t, fps) => pinta(arte['ambitos-animales'], x - 32, by - 70, 72, 76, Math.floor(t * fps) % 12 * 72, f * 76);
  const silla = (x, by, izq) => pinta(arte['lupa-silla'], x - (izq ? 12 : 10), by - 24, 22, 26, 0, 0, izq);
  const rebano = Mesa.rebano([[52, 100, 0], [104, 116, 1], [58, 132, 1]], 'oveja-grande', [38, 26, 17, 22], 1.2);
  const FONDO = [2, 4, 3, 1, 5, 6], GRANDES = [
    t => { const k = (t * 9) % 150, ida = k < 75; g('porta', 38 + (ida ? k : 150 - k), 96, t, !ida); g('planta1', 36, 114, t); g('planta2', 104, 124, t, true, 4); },
    t => { for (const [n, x, by, izq] of [['s2', 74, 102, 0], ['s1', 46, 106, 0], ['s3', 104, 106, 1], ['s4', 32, 120, 0], ['s5', 118, 120, 1], ['s6', 52, 133, 0], ['s7', 98, 134, 1]]) { silla(x, by, !!izq); g(n, x, by, t, !!izq, x % 7); } },
    t => { g('vende', 74, 106, t); pinta(arte['lupa-mesa'], 20, 78, 110, 50); g('cliente2', 21, 124, t); g('cliente1', 129, 124, t, true, 3); },
    (t, dt) => { g('pastor', 82, 104, t); rebano(t, dt); },
    t => { g('profe', 84, 110, t); g('a1', 124, 110, t, true, 2); g('apunta', 106, 122, t, true); g('a2', 128, 126, t, true, 5); g('a3', 104, 137, t, true, 8); g('a4', 42, 132, t, false, 3); },
    t => { const L = 250, p = q => ((t * 15 + q) % L) - 50; bicho(1, p(215), 113, t, 11); g('r1', p(170), 114, t); g('r2', p(142), 112, t, false, 5); g('r4', p(108), 114, t, false, 2); bicho(0, p(74), 113, t, 11); g('r3', p(30), 114, t, false, 7); }];

  /* ---------- la lupa ---------- */
  const CERCA = 15, LEJOS = 46, MIN = 14, MAX = 62;           // distancias a la escena y radios del cristal, en píxeles de la zona segura (480×270)
  const L = { x: 0, y: 0, vista: 0, e: 0, i: 0, cx: 0, cy: 0 };
  let puntero = null, visible = 0;
  const enPantalla = i => [X(SITIOS[i].x * 2 - 1320), Y(SITIOS[i].y * 2 - 422)];
  extras.push((_, t, dt) => {
    const s = v.s, k = quieto ? 1 : 1 - Math.exp(-dt * 11); L.vista += ((puntero ? visible : 0) - L.vista) * k; if (L.vista < .02) { L.e = 0; L.fuera = true; return; }
    if (puntero) { const r = quieto || L.fuera ? 1 : 1 - Math.exp(-dt * 26); L.x += (puntero[0] - L.x) * r; L.y += (puntero[1] - L.y) * r; L.fuera = false; }
    let d = 1e9, n = 0; for (let i = 0; i < 6; i++) { const [x, y] = enPantalla(i), q = Math.hypot(x - L.x, (y - L.y) * 1.15) / s; if (q < d) { d = q; n = i; } }
    if (n !== L.i && L.e > .12) d = 1e9; else L.i = n;           // primero se cierra la que estaba abierta
    L.e += (suave(tope(0, 1, (LEJOS - d) / (LEJOS - CERCA))) * visible - L.e) * k; const e = L.e, R = mez(MIN, MAX, e) * mez(.5, 1, L.vista);
    // al crecer se aparta lo justo de los bordes para caber entera con su letrero
    const x = L.cx = mez(L.x, tope(v.cx - 164 * s, v.cx + 158 * s, L.x), e), y = L.cy = mez(L.y, tope(v.cy - 12 * s, v.cy + 14 * s, L.y), e);
    const [r0, u, w, m, lc] = DATOS.lupas.reduce((a, b) => Math.abs(b[0] - R) < Math.abs(a[0] - R) ? b : a), q = R / r0, r = R * s;
    c.globalAlpha = L.vista; c.save(); c.beginPath(); c.arc(x, y, r + s * .6, 0, 7); c.clip();
    const a = r / 1.7; c.drawImage(c.canvas, x - a, y - a, 2 * a, 2 * a, x - r, y - r, 2 * r, 2 * r);           // lejos de las escenas solo aumenta lo que tiene debajo
    const ve = suave(tope(0, 1, (e - .12) / .3));
    if (ve > 0) {
      const [sx, sy] = enPantalla(L.i), K = s * mez(.42, 1, e), z = cam.z * s, dx = tope(-11, 11, (L.x - sx) / s * .5), dy = tope(-8, 8, (L.y - sy) / s * .4);
      c.globalAlpha = L.vista * ve; marco(cam.x + (x - (75 + dx) * K - v.cx) / z, cam.y + (y - (86 + dy) * K - v.cy) / z, K / z, () => { pinta(arte['lupa-' + FONDO[L.i]], 0, 0, 150, 150); GRANDES[L.i](t, dt); });
    }
    c.restore(); c.save(); c.beginPath(); c.rect(0, 0, v.w, v.h); c.arc(x, y, r, 0, 7); c.clip('evenodd'); c.globalAlpha = .24 * L.vista; c.fillStyle = '#2a1c10'; c.beginPath(); c.arc(x + (2 + 3 * e) * s, y + (3 + 6 * e) * s, r * 1.17, 0, 7); c.fill(); c.restore();
    c.globalAlpha = L.vista; c.drawImage(arte.lupa, u, w, m, m, Math.round(x - lc * q * s), Math.round(y - lc * q * s), Math.round(m * q * s), Math.round(m * q * s)); c.globalAlpha = 1;
  });
  return { SITIOS, enPantalla, pequenas, L, poner(vis, p) { visible = vis; puntero = p; }, get abierta() { return L.e > .55 ? L.i : -1; } };
}
