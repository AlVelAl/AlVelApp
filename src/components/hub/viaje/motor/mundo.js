/* eslint-disable @typescript-eslint/no-unused-vars */
/* Mundo en vivo. Dos relojes: la CÁMARA la mueve el scroll (viaje.js); la VIDA la mueve el tiempo y no se para.
   1 unidad del mundo = 1 píxel del fondo del menú. La zona segura (480×270) se ve siempre entera;
   lo que sobra de pantalla se llena con más paisaje, así que nunca hay marco ni recorte. */
const ARTE = '/art/inicio/viaje/';

export function crearMundo({ lienzo, raiz, DATOS }) {
  const c = lienzo.getContext('2d', { alpha: false });
  const SEG_W = 480, SEG_H = 270, SOBRA_ABAJO = 45, HOR = 174;
  const OX = 80, OY = 45;                                  // el dibujo empieza en (-80, -45)
  const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cam = { x: 240, y: 135, z: 1 };
  // escenarios: cada uno trae su horizonte, su dibujo y dónde queda el centro del cielo
  const escenas = { valle: { hor: HOR, centro: 240, grano: 1, alto: 1 } };
  let esc = escenas.valle;
  const v = { w: 0, h: 0, s: 1, cx: 0, cy: 0, dpr: 1 };
  const arte = {}, extras = [];                            // extras: dibujos de cada escena, encima del paisaje
  const azar = (a, b) => a + Math.random() * (b - a);

  // se llama en cada fotograma y solo hace algo si ha cambiado el tamaño (también cuando aparece la barra de scroll, que no avisa con «resize»)
  function medir() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h || (w === v.cw && h === v.ch && dpr === v.dpr)) return false;
    v.cw = w; v.ch = h; v.dpr = dpr;
    lienzo.width = v.w = Math.round(w * v.dpr); lienzo.height = v.h = Math.round(h * v.dpr);
    v.s = Math.min(v.w / SEG_W, v.h / SEG_H);
    const abajo = Math.min((v.h - SEG_H * v.s) / 2, SOBRA_ABAJO * v.s);
    v.cx = v.w / 2; v.cy = v.h - abajo - SEG_H / 2 * v.s;
    const e = raiz.style;
    e.setProperty('--u', v.s / 2 / v.dpr + 'px');
    e.setProperty('--cx', v.cx / v.dpr + 'px'); e.setProperty('--cy', v.cy / v.dpr + 'px');
    return true;
  }
  // marco: para dibujar algo que tiene su propia escala y su propio origen (la mesa va al doble que los retornos)
  let mk = 1, mx = 0, my = 0;
  const X = x => v.cx + (x * mk + mx - cam.x) * cam.z * v.s, Y = y => v.cy + (y * mk + my - cam.y) * cam.z * v.s;
  const marco = (x, y, k, f) => { mk = k; mx = x; my = y; f(); mk = 1; mx = my = 0; };
  // pinta un trozo de imagen en coordenadas del mundo, con los bordes en píxeles enteros para que no haya rendijas
  function pinta(im, x, y, w, h, u = 0, t = 0, espejo) {
    const a = Math.round(X(x)), b = Math.round(Y(y)), d = Math.round(X(x + w)) - a, e = Math.round(Y(y + h)) - b;
    if (a > v.w || b > v.h || a + d < 0 || b + e < 0) return;
    if (espejo) { c.save(); c.translate(a + d, b); c.scale(-1, 1); c.drawImage(im, u, t, w, h, 0, 0, d, e); c.restore(); }
    else c.drawImage(im, u, t, w, h, a, b, d, e);
  }
  const punto = (x, y, w, h, col) => { c.fillStyle = col; const a = Math.round(X(x)), b = Math.round(Y(y)); c.fillRect(a, b, Math.round(X(x + w)) - a, Math.round(Y(y + h)) - b); };

  /* ---------- vida ---------- */
  // lo que está en el cielo se mueve menos que la cámara: queda más lejos
  function enCielo(im, x, y, w, h, u, prof, espejo) {
    const z = (1 + (cam.z * esc.grano - 1) * prof) * v.s, a = Math.round(v.cx + (x - 240 - (cam.x - esc.centro) / esc.grano * prof) * z), b = Math.round(Y(esc.hor) + ((y + h - HOR) * esc.alto - h) * z);
    if (a > v.w || a + w * z < 0 || b + h * z < 0) return;
    c.drawImage(im, u, 0, w, h, a, b, Math.ceil(w * z), Math.ceil(h * z));
  }
  const NUBES = [ // imagen, ancho, alto, x inicial, y, velocidad (px/s), profundidad
    ['nube-8', 72, 30, 30, 92, 1.1, .3], ['nube-8', 72, 30, 420, 78, 1.3, .3],
    ['nube-3', 71, 38, 290, 62, 2.4, .45], ['nube-5', 129, 39, 330, 26, 3, .5], ['nube-1', 115, 49, -60, 14, 3.6, .55], ['nube-3', 71, 38, 600, 4, 3.3, .5]];
  const VUELTA = 900;
  const nube = (x, t, vel) => ((x + t * vel + 220) % VUELTA) - 220;

  const bandadas = []; let proxima = 1.5;
  let aves = true, plumas = 1;                              // en las cifras no hay pájaros: se apagan poco a poco
  function pajaros(t, dt) {
    plumas = Math.min(1, Math.max(0, plumas + (aves ? dt : -dt) / .8)); if (plumas <= 0) { bandadas.length = 0; return; }
    if (aves && (proxima -= dt) < 0 && bandadas.length < 3) {
      proxima = azar(6, 15); const dir = Math.random() < .5 ? 1 : -1, n = 2 + Math.floor(azar(0, 5));
      bandadas.push({ x: dir > 0 ? -110 : 590, y: azar(45, 135), dir, vel: azar(11, 19), aves: Array.from({ length: n }, (_, i) => ({ dx: -dir * (Math.ceil(i / 2) * 9 + azar(-2, 2)), dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 4 + azar(-1.5, 1.5), f: azar(0, 6), planea: azar(0, 9) })) });
    }
    for (let k = bandadas.length; k--;) {
      const b = bandadas[k]; b.x += b.vel * b.dir * dt;
      if (b.x < -170 || b.x > 650) { bandadas.splice(k, 1); continue; }
      for (const a of b.aves) {
        const planea = (t + a.planea) % 9 > 6.8, f = planea ? 2 : Math.floor(t * 9 + a.f) % 6;
        c.globalAlpha = plumas; enCielo(arte.pajaro, b.x + a.dx, b.y + a.dy + Math.sin(t * .8 + a.f) * 3, 7, 4, f * 7, .5); c.globalAlpha = 1;
      }
    }
  }
  // viento: de vez en cuando cruza una racha suave y solo una de cada cuatro copas cercanas inclina la punta 1 píxel
  const VIENTO = { parte: .26, ritmo: 1.15, umbral: .55 };
  const sensible = (k, i) => (Math.sin(i * 127.1 + k[0] * 3.7) * 43758.5 % 1 + 1) % 1 < VIENTO.parte;
  function copas(t, lista = DATOS.copas, im = arte.copas) {
    lista.forEach((k, i) => {
      const [x, y, w, h, u, q] = k; if (X(x + w + 1) < 0 || X(x) > v.w) return;
      const racha = h > 6 && sensible(k, i) ? Math.sin(t * .42 - x * .012 + y * .015) : 0;
      const a = racha > .45 && Math.sin(t * VIENTO.ritmo + i * 2.4) > VIENTO.umbral ? 1 : 0;
      if (!a) return pinta(im, x, y, w, h, u, q);
      const h1 = Math.ceil(h * .36);
      pinta(im, x, y + h1, w, h - h1, u, q + h1); pinta(im, x + 1, y, w, h1, u, q);
    });
  }
  // balanceo suave y continuo, por franjas y en fracciones de píxel; cada árbol a su aire (terrenos de cerca y vistas generales)
  function mece(t, lista, im, amp) {
    lista.forEach(([x, y, w, h, u, q], i) => {
      if (X(x + w + 2) < 0 || X(x - 2) > v.w) return;
      const a = quieto ? 0 : (Math.sin(t * .85 + i * 1.7) * .6 + Math.sin(t * 1.9 + i * 2.9) * .25 + Math.sin(t * .23 - x * .01) * .5) * amp, n = 4, p = Math.ceil(h / n);
      for (let k = 0; k < n; k++) { const y0 = k * p, hh = Math.min(p, h - y0); if (hh > 0) pinta(im, x + a * (1 - k / (n - 1)), y + y0, w, hh, u, q + y0); }
    });
  }
  const ovejas = [[352, 208], [361, 205], [345, 214], [371, 211]].map(([x, y]) => ({ x, y, meta: x, casa: x, espera: azar(1, 6), pasta: 1, izq: Math.random() < .5 }));
  function rebano(t, dt) {
    for (const o of ovejas) {
      if ((o.espera -= dt) < 0) { o.espera = azar(2.5, 7); if (Math.random() < .5) { o.meta = o.casa + azar(-9, 9); o.pasta = 0; } else o.pasta ^= 1; }
      const d = o.meta - o.x; if (Math.abs(d) > .3) { o.x += Math.sign(d) * dt * 2.4; o.izq = d < 0; }
      pinta(arte.oveja, Math.round(o.x), o.y, 6, 6, o.pasta ? 0 : 6, 0, o.izq);
    }
  }
  const humo = [];
  let tHumo = 0;
  function chimenea(dt, cx = 309, cy = 192) {
    if (humo.de !== cx) { humo.length = 0; humo.de = cx; }
    if ((tHumo -= dt) < 0) { tHumo = azar(.35, .7); humo.push({ x: cx + azar(0, 1), y: cy, e: 0 }); }
    for (let k = humo.length; k--;) {
      const h = humo[k]; h.e += dt; h.y -= dt * 3.2; h.x += dt * (1 + h.e * .7) * .9;
      if (h.e > 4.5) { humo.splice(k, 1); continue; }
      const g = h.e > 1.6 ? 2 : 1; c.globalAlpha = .75 * (1 - h.e / 4.5); punto(Math.round(h.x), Math.round(h.y), g, g, '#f2f4f6'); c.globalAlpha = 1;
    }
  }
  // el tractor del menú: va y viene entre dos hileras
  const polvo = [];
  function tractor(t, dt) {
    const vis = Math.min(1, (1.9 - cam.z) / .3); if (vis <= 0) { polvo.length = 0; return; }   // de cerca pasa el grande
    const L = 230, p = (t * 5) % (2 * L), ida = p < L, x = 95 + (ida ? p : 2 * L - p), y = 241;
    if (Math.random() < dt * 7) polvo.push({ x: ida ? x : x + 11, y: y + 9, e: 0, d: ida ? -1 : 1 });
    for (let k = polvo.length; k--;) { const q = polvo[k]; q.e += dt; q.x += q.d * dt * 3; q.y -= dt * 1.6; if (q.e > 1.8) { polvo.splice(k, 1); continue; } c.globalAlpha = .6 * (1 - q.e / 1.8); punto(q.x, q.y, 2, 1.6, '#ecd9ae'); c.globalAlpha = 1; }
    c.globalAlpha = vis; pinta(arte.tractor, x, y - (Math.floor(t * 6) % 3 === 0 ? .25 : 0), 12, 11, 0, 0, !ida); c.globalAlpha = 1;
  }

  escenas.valle.pinta = (t, dt) => { pinta(arte.suelo, -OX, -OY, 780, 360); chimenea(dt); rebano(t, dt); copas(t); tractor(t, dt); };

  /* ---------- dibujo ---------- */
  // nubes de noche: las mismas, teñidas; solo se rehacen si cambia la luz
  const tenidas = {}; let tinte = -1;
  function nubes(t, n = 0) {
    const q = Math.round(n * 20) / 20;
    if (q > 0 && q !== tinte) { tinte = q; for (const k of new Set(NUBES.map(k => k[0]))) { const i = arte[k], l = tenidas[k] ||= document.createElement('canvas'), g = l.getContext('2d'); l.width = i.width; l.height = i.height; g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(34,46,92,${q * .72})`; g.fillRect(0, 0, l.width, l.height); } }
    NUBES.forEach(([k, w, h, x, y, s, p], i) => { if (i < 2) c.globalAlpha = .8; enCielo(q > 0 ? tenidas[k] : arte[k], nube(x, t, s), y, w, h, 0, p); c.globalAlpha = 1; });
  }
  let vida = 0, mezcla = null; const foto = document.createElement('canvas');
  function dibujar(dt) {
    if (quieto) dt = 0; vida += dt; const t = vida + 40;
    if (mezcla) {                                            // de un escenario a otro: se dibujan los dos y el primero se deshace
      const suyo = { ...cam }, de = esc; Object.assign(cam, mezcla.cam); esc = escenas[mezcla.de]; escena(t, dt); if (foto.width !== v.w || foto.height !== v.h) { foto.width = v.w; foto.height = v.h; }
      foto.getContext('2d', { alpha: false }).drawImage(lienzo, 0, 0); Object.assign(cam, suyo); esc = de; escena(t, 0); c.globalAlpha = 1 - mezcla.w; c.drawImage(foto, 0, 0); c.globalAlpha = 1;
    } else escena(t, dt);
    for (const f of extras) f(c, t, dt);
  }
  function escena(t, dt) {
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#2b60ae'; c.fillRect(0, 0, v.w, v.h);
    // el cielo es una baldosa de 64 px con el horizonte en la fila HOR; cada escenario dice a qué tamaño se ve
    const kc = (esc.cielo ? esc.cielo(cam.z) : cam.z) * v.s, y0 = Y(esc.hor) - (HOR + OY) * kc, de = ((v.cx - (esc.cielo ? 0 : cam.x) * kc) % (64 * kc)) - 64 * kc;
    for (let x = de; x < v.w; x += 64 * kc) { const a = Math.round(x), d = Math.round(x + 64 * kc) - a; if (a + d > 0) c.drawImage(arte.cielo, a, Math.round(y0), d, Math.round(221 * kc)); }
    for (const d of [0, VUELTA]) enCielo(arte.jirones, nube(0, t - 40, .7) - d, 0, 480, 130, 0, .3);
    NUBES.slice(0, 2).forEach(([n, w, h, x, y, s, p]) => { c.globalAlpha = .8; enCielo(arte[n], nube(x, t, s), y, w, h, 0, p); c.globalAlpha = 1; });
    pajaros(t, dt);
    NUBES.slice(2).forEach(([n, w, h, x, y, s, p]) => enCielo(arte[n], nube(x, t, s), y, w, h, 0, p));
    esc.pinta(t, dt);
  }
  const NOMBRES = ['cielo', 'suelo', 'copas', 'jirones', 'pergamino', 'rodillo', 'nube-1', 'nube-3', 'nube-5', 'nube-8', 'pajaro', 'oveja', 'tractor',
    'mesa-suelo', 'mesa-copas', 'mesa', 'mesa-gente', 'mesa-espaldas', 'silla-frente', 'perro', 'aperos', 'tractor-grande', 'surcos', 'logo-pixel',
    'retornos-suelo', 'retornos-copas', 'retornos-gente', 'plantar', 'varear', 'abubilla', 'oveja-grande', 'bocadillo',
    'zonas-suelo', 'zonas-encinar', 'zonas-copas', 'zonas-casas-0', 'zonas-casas-1', 'zonas-casas-2', 'zonas-nave', 'zonas-gente', 'zonas-cajas', 'zonas-caja', 'furgoneta', 'apicultor', 'ciervo', 'abubilla-mini', 'senderistas', 'luz-natural', 'luz-economica', 'luz-agricola',
    'lupa', 'astros', 'ambitos-mini', 'lupa-mesa', 'lupa-silla', 'lupa-1', 'lupa-2', 'lupa-3', 'lupa-4', 'lupa-5', 'lupa-6', 'ambitos-gente', 'ambitos-animales',
    ...Object.values(DATOS.comarcas).map(k => 'comarca-' + k.slug), ...DATOS.cartas.map(k => 'vineta-' + k.id)];
  // primero lo que se ve en el menú y luego el resto; cada imagen se reintenta un par de veces si falla la red
  const DEL_MENU = NOMBRES.slice(0, 13).filter(n => n !== 'pergamino' && n !== 'rodillo');
  const una = (n, veces = 3) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { arte[n] = i; ok(); }; i.onerror = () => veces > 1 ? setTimeout(() => una(n, veces - 1).then(ok, no), 800) : no(new Error('No carga ' + n)); i.src = ARTE + n + '.png'; });
  const cargarFondo = () => Promise.all(DEL_MENU.map(n => una(n)));
  const cargarResto = () => Promise.all(NOMBRES.filter(n => !arte[n]).map(n => una(n)));
  medir();
  return { medir, escenas, ir: n => { esc = escenas[n]; }, mezclar: m => { mezcla = m; }, hayAves: q => { aves = q; }, nubes, pinta, punto, marco, mece, copas, chimenea, azar, v, cam, arte, extras, quieto, cargarFondo, cargarResto, dibujar, X, Y, c };
}
