/* eslint-disable @typescript-eslint/no-unused-vars */
/* Las 3 zonas: encinar, pueblo y campo. Cada una duerme (se mueve apenas) o está despierta (bucle completo) mientras el ratón siga encima.
   Al dormirse nadie salta: cada cual acaba lo que hacía y vuelve a su sitio. Unidad: 1 píxel del pueblo = 2 del terreno común. */
export function crearZonas({ Mundo, DATOS, ambitos }) {
  const { pinta, punto, marco, mece, arte, c, X, Y, azar, quieto, cam, v } = Mundo, Z = DATOS.zonas, HP = 240, ST = 306;
  const tope = (a, b, x) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t);
  const zona = {}; for (const n in Z.info) zona[n] = { on: false, luz: 0 };
  let retiro = 0;                                            // 0 todos en su sitio · 1 no queda nadie (cifras); lo mueve el scroll
  let llegado = false;                                       // la abubilla del viaje ya está en el encinar

  /* ---------- natural ---------- */
  // la abubilla del viaje, la única del encinar: posada abre la cresta y picotea; despierta, revolotea sobre las copas y vuelve a su encina
  const NIDO = [103, 216], ave = { est: 'posado', f: 0, queda: 1, px: NIDO[0], py: NIDO[1], vx: 0, vy: 0, mx: 0, my: 0, giro: 0, brio: 30, izq: true, fase: 0 };
  function abubilla(t, dt) {
    const a = ave, [nx, ny] = NIDO, ido = retiro > .3, on = (zona.natural.on || ido) && !quieto; if (!llegado) { a.est = 'posado'; a.f = 1; a.queda = 1.6; a.izq = true; return; }   // aún viene de camino; al posarse, abre la cresta
    if (ido && (quieto || a.est === 'fuera')) return; if (a.est === 'fuera') a.est = 'vuelve';
    if (a.est === 'posado') {
      if (!on) {
        if ((a.queda -= dt) < 0) { a.f = a.f ? 0 : Math.random() < .5 ? 1 : 2; a.queda = a.f === 2 ? .3 : a.f ? azar(1.2, 2.4) : azar(1, 3.6); if (!a.f && Math.random() < .3) a.izq = !a.izq; }
        pinta(arte['abubilla-mini'], nx - 7, ny - 11, 14, 12, a.f * 14, 0, !a.izq); return;
      }
      a.est = 'vuela'; a.px = nx; a.py = ny - 4; a.vx = 0; a.vy = -22; a.giro = .9; a.mx = nx - 30; a.my = 206; a.fase = 0;
    }
    if (on) { a.est = 'vuela'; if ((a.giro -= dt) < 0 || Math.hypot(a.mx - a.px, a.my - a.py) < 7) { a.giro = azar(1.2, 2.6); a.mx = a.px > 92 ? azar(28, 78) : azar(98, 146); a.my = azar(200, 246); a.brio = azar(24, 36); } }
    if (ido) { a.mx = -260; a.my = 150; a.brio = 85; if (a.px < -190) { a.est = 'fuera'; return; } }
    else if (!on) { a.est = 'vuelve'; a.mx = nx; a.my = ny - 4; a.brio = 34; }
    const vuelve = a.est === 'vuelve', dx = a.mx - a.px, dy = a.my - a.py, d = Math.hypot(dx, dy) || 1, frena = vuelve ? Math.min(1, d / 14) : 1, k = Math.min(1, dt * (vuelve ? 4 : 2));
    a.vx += (dx / d * a.brio * frena - a.vx) * k; a.vy += (dy / d * a.brio * .75 * frena - a.vy) * k; a.px += a.vx * dt; a.py += a.vy * dt; a.fase += dt;
    if (vuelve && d < 1.6) { a.est = 'posado'; a.f = 1; a.queda = 1.6; pinta(arte['abubilla-mini'], nx - 7, ny - 11, 14, 12, 14, 0, !a.izq); return; }
    if (Math.abs(a.vx) > 3) a.izq = a.vx < 0;
    pinta(arte['abubilla-mini'], a.px - 7, a.py - 7 + onda(a.fase) * .28 * (vuelve ? frena : 1), 14, 12, (3 + [0, 1, 2, 3, 2, 1][Math.floor(aleteo(a.fase) / 2) % 6]) * 14, 0, !a.izq);
  }
  // el ciervo: asoma, pasta sin separarse del borde del encinar y, al dormirse la zona, vuelve detrás de su encina
  const CASA = [114, 302], RONDA = [[145, 315], [151, 320], [156, 317], [153, 326], [147, 323]], gamo = { x: CASA[0], y: CASA[1], k: 0, pace: 0, izq: false, paso: 0, fuera: false };
  function ciervo(t, dt) {
    const g = gamo, on = zona.natural.on && !quieto; if (on) g.fuera = true; if (!g.fuera) return;
    let f; if (!on) g.pace = Math.min(g.pace, .15);
    if (g.pace > 0) { g.pace -= dt; const k = g.pace % 2.6; f = k > 1.9 ? (Math.floor(t * 5) % 7 ? 0 : 1) : Math.floor(t * 3) % 2 ? 2 : 3; }
    else {
      const m = on ? RONDA[g.k] : g.x > 141 ? [139, 313] : CASA, dx = m[0] - g.x, dy = m[1] - g.y, d = Math.hypot(dx, dy), p = dt * (on ? 13 : 20);
      if (d <= p + .2) { g.x = m[0]; g.y = m[1]; if (on) { g.k = (g.k + 1) % RONDA.length; g.pace = azar(1.8, 4.2); } else if (m === CASA) { g.fuera = false; g.k = 0; } }
      else { g.x += dx / d * p; g.y += dy / d * p; g.paso += p; if (Math.abs(dx) > 1) g.izq = dx < 0; }
      f = 4 + Math.floor(g.paso / 2.6) % 4;
    }
    pinta(arte.ciervo, g.x - (g.izq ? 15 : 11), g.y - 20, 26, 22, f * 26, 0, g.izq);
  }
  function encinar(t, dt) {
    pinta(arte['zonas-encinar'], -100, 195, 900, 405);
    Z.copas.forEach((k, i) => {                               // sacudidas cortas: la encina del ciervo más a menudo que las otras
      if (k[0] > 160) return; const suya = i === Z.encina, ciclo = suya ? 3.1 : 7 + i % 5, q = (t + i * 1.9) % ciclo, a = q < .75 ? Math.round(Math.sin(q * 17) * 1.1) : 0;
      if (!a || quieto) return; const h = Math.ceil(k[3] * (suya ? .7 : .5)); pinta(arte['zonas-copas'], k[0] + a, k[1], k[2], h, k[4], k[5]);
    });
  }

  /* ---------- económica ---------- */
  const POSES = ['quieto', 'anda0', 'anda1', 'anda2', 'anda3', 'gesto', 'gesto2', 'caja', 'cajabaja', 'sienta', 'planta', 'planta2'];
  const gente = (n, pose, x, y, izq) => pinta(arte['zonas-gente'], Math.round(x) - 7, y - 15, 15, 17, Math.max(0, POSES.indexOf(pose)) * 15, n * 17, izq);
  // pocos vecinos y solo por recorridos a la vista: así nadie desaparece detrás de una casa y vuelve a salir.
  // recorrido: fila de casas y puerta de salida, puntos de paso, y puerta de llegada (también se hace al revés)
  const ALTA = 284, BAJA = ST + 4, HUECO = 270.5, RECORRIDOS = [
    [[258, 281], [[260, ALTA], [283, ALTA]], [281, 285]], [[258, 281], [[260, ALTA], [HUECO, ALTA], [HUECO, BAJA], [284, BAJA]], [282, 301]],
    [[281, 285], [[283, ALTA], [HUECO, ALTA], [HUECO, BAJA], [284, BAJA]], [282, 301]], [[193, 284], [[195, ALTA], [220, ALTA]], [218, 282]]];
  const vecinos = [], VEC = { tope: 3, cada: [1.6, 3.2] }; let sale = 0;
  function vecindario(dt) {
    const on = zona.economica.on && !quieto; if (!on) sale = .15;
    if (on && (sale -= dt) < 0 && vecinos.length < VEC.tope) {
      sale = azar(...VEC.cada); const libres = RECORRIDOS.filter(r => !vecinos.some(p => p.r === r)), r = libres[Math.floor(azar(0, libres.length))], al = Math.random() < .5, a = al ? r[2] : r[0], b = al ? r[0] : r[2], m = al ? [...r[1]].reverse() : r[1];
      let n; do n = Math.floor(azar(0, 12)); while (n === 2 || n === 5 || vecinos.some(p => p.n === n));
      vecinos.push({ n, r, R: [[a[0] + 2, a[1]], ...m, [b[0] + 2, b[1]]], k: 1, x: a[0] + 2, y: a[1], e: 0, vel: azar(11, 14), a, b, paso: 0, izq: false });
    }
    for (let i = vecinos.length; i--;) {
      const p = vecinos[i], m = p.R[p.k], dx = m[0] - p.x, dy = m[1] - p.y, d = Math.hypot(dx, dy), puerta = p.k === 1 || p.k === p.R.length - 1, s = dt * p.vel * (puerta ? 3.5 : on ? 1 : 1.5); p.e += dt;
      if (d <= s) { p.x = m[0]; p.y = m[1]; if (++p.k >= p.R.length) vecinos.splice(i, 1); } else { p.x += dx / d * s; p.y += dy / d * s; p.paso += s; if (Math.abs(dx) > .5) p.izq = dx < 0; }
    }
  }
  const capa = y => y <= HP + 51 ? 1 : y <= ST + 1 ? 2 : 3;       // 3: por delante de la furgoneta y las cajas
  function paseo(f) {
    for (const p of vecinos) for (const [q, abierta] of [[p.a, p.e < .45], [p.b, p.k >= p.R.length - 1]]) if (abierta && (q[1] < 290 ? 1 : 2) === f) punto(q[0] + 1, q[1] - 7, 2, 7, '#2e2620');
    for (const p of vecinos) if (capa(p.y) === f) gente(p.n, 'anda' + Math.floor(p.paso / 2.4) % 4, p.x, Math.round(p.y), p.izq);
  }
  // la furgoneta se acerca, él saca la caja, se la da a ella, ella se gira y la deja detrás de la pila (que así no crece)
  const FA = 170, FB = 197, carga = { p: 0, k: 0, on: false }, CICLO = 4.6; let vfur = 0;
  function reparto(t, dt) {
    const on = zona.economica.on && !quieto, C = carga;
    if (on || C.k > 0) { C.p = Math.min(1, C.p + dt / 1.7); if (C.p >= 1) { C.k += dt / CICLO; if (C.k >= 1) C.k = on ? C.k - 1 : 0; } } else C.p = Math.max(0, C.p - dt / 1.9);
    const e = suave(C.p), xf = mez(FA, FB, e), mueve = C.p > 0 && C.p < 1, abierta = C.p >= .97, k = C.k * CICLO;
    pinta(arte.furgoneta, xf, ST + 2 - 14 + (mueve && Math.floor(t * 9) % 2 ? -.3 : 0), 28, 16, ((abierta ? 4 : 0) + (mueve ? Math.floor(xf / 1.5) % 4 : 0)) * 28, 0);
    const PUERTA = 209, DA = 228, EL = 2, ELLA = 5; let x = 228, pose, izq = false, X2 = 238, pose2, izq2 = true, caja = null;
    if (C.p < 1) {
      x = mez(228, PUERTA + 3, suave(tope(0, 1, (C.p - .45) / .55))); const anda = C.p > .45;
      pose = anda ? 'anda' + Math.floor(x / 2) % 4 : Math.sin(t * 1.9) > .1 ? (Math.floor(t * 2.6) % 2 ? 'gesto' : 'gesto2') : 'quieto'; izq = anda && zona.economica.on;
      pose2 = Math.sin(t * 1.9) < -.15 ? (Math.floor(t * 2.3) % 2 ? 'gesto' : 'gesto2') : 'quieto';
    } else {
      if (k < .7) { x = PUERTA + 3; izq = true; pose = k > .3 ? 'gesto2' : 'quieto'; }
      else if (k < 1.9) { x = mez(PUERTA + 3, DA, (k - .7) / 1.2); pose = 'anda' + Math.floor(x / 2) % 4; caja = [x + 1, ST - 6]; }
      else if (k < 2.3) { x = DA; pose = 'gesto2'; caja = [mez(DA + 1, X2 - 7, suave((k - 1.9) / .4)), ST - 6]; pose2 = 'gesto2'; }
      else { x = mez(DA, PUERTA + 3, tope(0, 1, (k - 2.5) / 1.4)); izq = k > 2.45; pose = k > 2.5 && k < 3.9 ? 'anda' + Math.floor(x / 2) % 4 : 'quieto'; }
      if (k >= 2.3 && k < 2.6) { izq2 = false; caja = [X2 + 1, ST - 6]; pose2 = 'quieto'; }
      else if (k >= 2.6 && k < 3.1) { const q = (k - 2.6) / .5; X2 += q * 4; izq2 = false; caja = [X2 + 1, ST - 6]; pose2 = 'anda' + Math.floor(X2 / 2) % 4; }
      else if (k >= 3.1 && k < 3.6) { const q = suave((k - 3.1) / .5); X2 += 4; izq2 = false; caja = [X2 + 1 + q * 6, ST - 6 + q * 2]; pose2 = 'gesto2'; }
      else if (k >= 3.6 && k < 4.1) { X2 += 4 * (1 - (k - 3.6) / .5); pose2 = 'anda' + Math.floor(X2 / 2) % 4; }
      pose2 ||= 'quieto';
    }
    if (retiro > 0) { x = mez(x, 284, suave(tope(0, 1, retiro / .8))); X2 = mez(X2, 284, suave(tope(0, 1, retiro / .7))); pose = 'anda' + Math.floor(x / 2) % 4; pose2 = 'anda' + Math.floor(X2 / 2) % 4; izq = izq2 = false; if (x < 283.5) gente(EL, pose, x, ST + 2, izq); if (X2 < 283.5) gente(ELLA, pose2, X2, ST + 1, izq2); }   // entran en casa
    else { gente(EL, pose, x, ST + 2, izq); gente(ELLA, pose2, X2, ST + 1, izq2); }
    if (caja) pinta(arte['zonas-caja'], caja[0], caja[1], 6, 5);
    pinta(arte['zonas-cajas'], 249, ST - 10, 14, 12);
  }
  const humos = [];
  function humo(t, dt) {
    for (const [x, y] of Z.chimeneas) if (Math.random() < dt * (zona.economica.on ? 2.6 : 1.1)) humos.push({ x, y, e: 0, d: azar(.6, 1.2) });
    for (let k = humos.length; k--;) { const h = humos[k]; h.e += dt; h.y -= dt * 4; h.x += dt * h.d * (1 + h.e); if (h.e > 3.4) { humos.splice(k, 1); continue; } c.globalAlpha = .7 * (1 - h.e / 3.4); punto(Math.round(h.x), Math.round(h.y), h.e > 1.3 ? 2 : 1, h.e > 1.3 ? 2 : 1, '#f2f4f6'); c.globalAlpha = 1; }
  }

  /* ---------- agrícola: el tractor sale hacia nosotros, gira y pasa por delante de la pared derecha ---------- */
  const tr = { p: 0 }, humillo = [];
  function tractor(t, dt, delante) {
    const p = tr.p, dentro = p < .3; if (dentro === delante) return;
    const x = p < .3 ? 390 + p / .3 * 3 : 393 + suave((p - .3) / .7) * 46, y = 302 + Math.min(1, p / .36) * 9, vivo = p > 0, tiembla = vivo && Math.floor(t * 13) % 2 ? -.3 : 0;
    pinta(arte['tractor-grande'], x, y - 18 + tiembla, 25, 20, (vivo ? Math.floor(t * 10) % 3 : 0) * 38, 0, true);
    if (dentro) { c.globalAlpha = .58 * (1 - p / .3); punto(387, 290, 33, 15, '#2a211a'); c.globalAlpha = 1; }
    if (vivo && !dentro && Math.random() < dt * 9) humillo.push({ x: x + 3, y: y - 1, e: 0 });
  }
  function campo(t, dt) {
    const on = zona.agricola.on && !quieto; tr.p = tope(0, 1, tr.p + (on ? dt / 2.8 : -dt / 2.6));
    tractor(t, dt, false); pinta(arte['zonas-nave'], 380, 284, 50, 22); tractor(t, dt, true);
    for (let k = humillo.length; k--;) { const h = humillo[k]; h.e += dt; h.x -= dt * 7; h.y -= dt * 2; if (h.e > 1.3) { humillo.splice(k, 1); continue; } c.globalAlpha = .7 * (1 - h.e / 1.3); punto(h.x, h.y, 2, 2, '#efe0ba'); c.globalAlpha = 1; }
    // apicultor: dormido trabaja en su colmena; despierto recorre las tres
    const A = api; A.a = tope(0, 1, A.a + (on ? dt : -dt) / 1.4); if (on || A.a > 0) A.f += dt * .85; A.v += dt * (1.15 + A.a * .55);
    const x = 372 - suave(A.a) * (16 - Math.cos(A.f) * 16 + 3) + retiro * 30, va = A.x === undefined ? 0 : x - A.x; A.x = x; A.anda = Math.abs(va) > dt * 2.2 ? .12 : A.anda - dt; if (Math.abs(va) > .01) A.izq = va < 0;
    if (retiro < 1) { c.globalAlpha = tope(0, 1, (1 - retiro) * 3); pinta(arte.apicultor, x - 6, 326 - 16, 18, 18, (A.anda > 0 ? 2 + Math.floor(t * 6) % 2 : Math.sin(t * .9) > .25 ? 1 : 0) * 18, 0, A.anda > 0 ? A.izq : true); c.globalAlpha = 1; }
    // abejas: vueltas tranquilas alrededor de cada colmena; al despertar se suman unas pocas, de una en una
    for (let i = 0; i < 13; i++) {
      const hay = tope(0, 1, i < 6 ? 1 : A.a * 7 - (i - 6)) * (1 - retiro); if (hay <= 0) continue;
      const a = A.v * (.85 + i % 4 * .14) + i * 2.4, r = 1 + A.a * .25, bx = 338 + i % 3 * 13 + Math.cos(a) * (6 + i % 4 * 1.8) * r, by = 311 + Math.sin(a) * (3 + i % 3 * 1.2) * r + Math.sin(A.v * 2.1 + i) * .8;
      c.globalAlpha = hay; punto(bx, by, 1, 1, i % 2 ? '#2b2420' : '#f0b93a'); c.globalAlpha = 1;
    }
  }
  const api = { a: 0, f: 0, v: 0, x: undefined, anda: 0, izq: true };

  /* ---------- ruta del estraperlo, al fondo, entre los almendros ---------- */
  // cuatro grupos separados: siempre hay alguno pasando por el sitio de la lupa
  function ruta(t) {
    if (retiro >= 1) return; c.globalAlpha = 1 - retiro;
    for (let g = 0; g < 4; g++) { const bx = 420 + (t * 5.5 + g * 105) % 420; for (let i = 0; i < [5, 3, 5, 4][g]; i++) pinta(arte.senderistas, bx - i * 13 - (i > 2 ? 4 : 0), HP + 8 + i % 2, 13, 12, (i * 2 + Math.floor(t * 3 + i * .6 + g) % 2) * 13, 0); }
    c.globalAlpha = 1;
  }

  function fondo(t, dt) {
    if (X(680) < 0) return;
    for (const n in zona) zona[n].luz = tope(0, 1, zona[n].luz + (zona[n].on ? dt : -dt) / .45);
    pinta(arte['zonas-suelo'], -100, 195, 900, 405); ruta(t);
    mece(t, Z.copas.filter(k => k[0] > 160), arte['zonas-copas'], .8);
    if (X(320) > 0) {
      vecindario(dt); humo(t, dt); for (let f = 0; f < 3; f++) { pinta(arte['zonas-casas-' + f], 170, 195, 150, 120); paseo(f); } reparto(t, dt); paseo(3);
      ciervo(t, dt); encinar(t, dt); abubilla(t, dt);
    }
    campo(t, dt);
    for (const n in zona) if (zona[n].luz > 0) { c.globalAlpha = suave(zona[n].luz) * .85; pinta(arte['luz-' + n], -100, 195, 900, 405); c.globalAlpha = 1; }
  }
  function cerca(t) { if (retiro >= 1 || X(680) < 0) return; c.globalAlpha = 1 - retiro; ambitos().pequenas(t); c.globalAlpha = 1; }
  // zona que hay bajo un punto de la pantalla (píxeles del lienzo)
  function en(sx, sy) {
    const x = ((sx - v.cx) / cam.z / v.s + cam.x + 1320) / 2, y = ((sy - v.cy) / cam.z / v.s + cam.y + 422) / 2, borde = 122 + (y - HP) * .22;
    if (y > 214 && x < borde) return 'natural'; if (x > 166 && x < 312 && y > 226 && y < 314) return 'economica'; if (x > 318 && x < 580 && y > 246 && y < 332) return 'agricola';
    return zona.natural.on && x < 180 && y > 300 && y < 336 ? 'natural' : null;
  }

  /* vuelo de la abubilla desde los retornos hasta el encinar; q lo pone el scroll */
  // cinco aletazos y un planeo; entra y sale del planeo por el fotograma que más se le parece
  const aleteo = t => { const R = 2.5, u = t % (5 / R + 1); return u < 5 / R ? (3 + Math.floor(u * R * 12)) % 12 : 12; };
  // vuelo ondulado, el suyo: sube mientras aletea y cae un poco al planear
  const onda = t => { const u = t % 3; return u < 2 ? mez(5, -5, suave(u / 2)) : mez(-5, 5, suave(u - 2)); };
  function vuelo(t, q, [rx, ry]) {
    llegado = q >= 1; if (q <= 0 || q >= 1) return;
    const [ax, ay] = NIDO, dx = ax * 2 - 1320 + 8, dy = ay * 2 - 422 - 6, e = suave(q), x = mez(rx, dx, e), y = mez(ry - 10, dy, q) - 120 * Math.sin(Math.PI * Math.min(1, q * 1.03)), k = mez(1, 2, tope(0, 1, q / .08)) * mez(1, .5, suave(tope(0, 1, (q - .86) / .14)));
    const f = aleteo(t);
    marco(x - 13 * k, y - 18 * k, k, () => pinta(arte.abubilla, 0, onda(t) * tope(0, 1, (1 - q) * 9) * tope(0, 1, q * 9), 34, 34, (2 + f) * 34, 0));
  }
  return { aleteo, onda, fondo, cerca, gente, retirar(q) { retiro = q; }, get retiro() { return retiro; }, vuelo, en, despierta(n) { for (const k in zona) zona[k].on = k === n; }, zona };
}
