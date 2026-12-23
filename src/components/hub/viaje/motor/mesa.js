/* eslint-disable @typescript-eslint/no-unused-vars */
/* La mesa del cortijo. Todo lo de aquí se mueve con el tiempo: comensales, globos, perro, ovejas y humo. */
export function crearMesa({ Mundo, DATOS }) {
  const { pinta, arte, c, X, Y, azar, quieto } = Mundo, M = { animo: 2 };
  const G = DATOS.mesa.gente, HIL = { fondo: 143, delante: 172, punta: 160 };
  /* cada comensal: sitio, hacia dónde mira y qué hace. e = escucha, h = habla, b = bebe */
  const quien = [['d0', 968, HIL.fondo, 0], ['d1', 995, HIL.fondo, 0], ['d2', 1022, HIL.fondo, 0], ['d3', 1050, HIL.fondo, 1], ['d4', 1077, HIL.fondo, 1], ['gr', 940, HIL.punta, 0], ['pd', 1106, HIL.punta, 1]]
    .map(([n, x, by, izq], i) => ({ n, x, by, izq: !!izq, i, g: 'e', t0: -i * 1.7, queda: azar(1, 5) }));
  const espaldas = [979, 1008, 1037, 1066].map((x, i) => ({ x, i, g: 0, queda: azar(1, 6) })), GR = quien[5], globos = []; let otro = .8;
  function dibuja(p, t) { const [fila, n, fps] = G[p.n + p.g], f = quieto ? 0 : p.g === 'b' ? Math.min(n - 1, Math.floor((t - p.t0) * fps)) : Math.floor((t - p.t0) * fps) % n; pinta(arte['mesa-gente'], p.x - (p.izq ? 30 : 26), p.by - 54, 56, 60, f * 56, fila * 60, p.izq); }
  const silla = p => pinta(arte['lupa-silla'], p.x - (p.izq ? 12 : 10), p.by - 23, 22, 26, 0, 0, p.izq);
  function gestos(t, dt, falta) {
    const pon = (p, g, d) => { p.g = g; p.t0 = t; p.queda = d; };
    for (const p of quien) if ((p.queda -= dt) < 0) { if (p.g === 'e' && Math.random() < .35) pon(p, 'b', 12 / 5.5); else if (p.g !== 'e') pon(p, 'e', azar(3, 7)); else p.queda = azar(3, 7); }
    for (const p of espaldas) if ((p.queda -= dt) < 0) { p.g = p.g ? 0 : [1, 2, 3, 1, 2][Math.floor(azar(0, 5))]; p.queda = p.g === 3 ? azar(1.6, 2.6) : p.g ? azar(2, 4) : azar(2.5, 7); }
    if ((otro -= dt) < 0) {
      otro = azar(1.4, 2.6) * 2 / M.animo; const libres = quien.filter(p => p.g === 'e' && !(falta && p === GR) && !globos.some(g => g.p === p || Math.abs(g.p.x - p.x) < 40));
      if (globos.length < M.animo && libres.length) { const p = libres[Math.floor(azar(0, libres.length))], dura = azar(2.8, 4); pon(p, 'h', dura - .4); globos.push({ p, e: 0, dura }); }
    }
  }
  function hablar(dt, falta) {
    for (let k = globos.length; k--;) {
      const g = globos[k]; g.e += dt; if (falta && g.p === GR) g.dura = Math.min(g.dura, g.e + .25); if (g.e >= g.dura) { globos.splice(k, 1); continue; }
      const s = v => v * v * (3 - 2 * v), a = Math.min(s(Math.min(1, g.e / .7)), s(Math.min(1, (g.dura - g.e) / .9)));
      c.globalAlpha = a * .96; pinta(arte.bocadillo, g.p.x - (g.p.izq ? 14 : 4), g.p.by - 52 - Math.min(1, g.e / 1.2) * 1.5, 18, 13, Math.floor(g.e * 2.6) % 4 * 18, 0, !g.p.izq); c.globalAlpha = 1;
    }
  }
  /* perro tranquilo: casi siempre sentado o tumbado; de vez en cuando mira a los que comen o pide con la pata */
  const perro = { est: 'sentado', queda: 5 }, LUEGO = { sentado: ['mira', 'mira', 'pide', 'tumbado'], mira: ['sentado', 'pide'], pide: ['sentado'], tumbado: ['atento'], atento: ['sentado', 'tumbado'] }, DURA = { sentado: [4, 8], mira: [2, 3.5], pide: [1.6, 2.2], tumbado: [8, 14], atento: [1.6, 3] };
  function can(t, dt) {
    if ((perro.queda -= dt) < 0) { const l = LUEGO[perro.est]; perro.est = l[Math.floor(Math.random() * l.length)]; perro.queda = azar(...DURA[perro.est]); }
    const e = perro.est, rabo = Math.sin(t * .8) > .55 ? [0, 1, 2, 1][Math.floor(t * 4) % 4] : 0, resp = Math.sin(t * 1.5) > 0 ? 1 : 0;   // mueve el rabo a ratos
    const f = quieto ? 0 : e === 'sentado' ? (rabo || (t % 5.3 < .14 ? 8 : 0)) : e === 'mira' ? 4 + (rabo ? 1 : 0) : e === 'pide' ? (Math.sin(t * 5) > 0 ? 7 : 6) : e === 'atento' ? 11 : t % 9 > 4 ? 12 + resp : 9 + resp;
    pinta(arte.perro, 884, 176 - 29, 38, 32, f * 38, 0);
  }
  // un rebaño vale para cualquier escala: el dibujo, el tamaño de la celda y dónde caen los pies
  function rebano(sitios, im, [w, h, px, py], paso) {
    const L = sitios.map(([x, by, izq]) => ({ x, by, izq: !!izq, casa: x, meta: x, est: 'pasta', queda: azar(1, 6), ph: azar(0, 9), paso: 0 }));
    return (t, dt) => {
      for (const o of L) {
        if ((o.queda -= dt) < 0) {
          const q = Math.random(); o.est = o.est === 'pasta' ? (q < .5 ? 'mira' : 'anda') : 'pasta'; o.queda = o.est === 'mira' ? azar(1.4, 3) : o.est === 'anda' ? 9 : azar(3, 7);
          if (o.est === 'anda') { o.meta = o.casa + azar(-13, 13) * paso; o.izq = o.meta < o.x; }
        }
        let f = 3 + (Math.sin(t * 5 + o.ph) > .2 ? 1 : 0);
        if (o.est === 'mira') f = Math.sin(t * 1.9 + o.ph) > .96 ? 1 : 0;
        if (o.est === 'anda') { const d = o.meta - o.x; if (Math.abs(d) < .4) o.queda = 0; else { const v = dt * 4.2 * paso; o.x += Math.sign(d) * Math.min(v, Math.abs(d)); o.paso += v; o.izq = d < 0; } f = 5 + Math.floor(o.paso / (1.1 * paso)) % 2; }
        if (o.est === 'pasta' && o.queda < .25) f = 2;
        pinta(arte[im], o.x - (o.izq ? w - px : px), o.by - py, w, h, f * w, 0, o.izq);   // al girarse, los pies no se mueven del sitio
      }
    };
  }
  M.rebano = rebano;
  const ovejas = rebano([[1156, 184, 0], [1200, 200, 1], [1246, 178, 0], [838, 192, 0]], 'oveja-grande', [38, 26, 17, 22], .9);
  const lejos = DATOS.mesa.copas.slice(0, 3), cerca = DATOS.mesa.copas.slice(3);
  // capas, para que el granjero pueda pasar por detrás. La casa y los árboles van a grano doble; la gente, a la escala de los retornos
  M.fondo = (t, dt) => { pinta(arte['mesa-suelo'], -30, -20, 390, 205); Mundo.chimenea(dt, 100, 48); Mundo.mece(t, lejos, arte['mesa-copas'], .5); };
  // sube: 0 sentado … 1 de pie; null si ya se ha ido
  M.gente = (t, dt, sube) => {
    gestos(t, dt, sube !== 0);
    for (const p of quien) if (p.by === HIL.fondo) { pinta(arte['silla-frente'], p.x - 10, p.by - 27, 20, 24); dibuja(p, t); }
    for (const p of quien) if (p.by === HIL.punta) { silla(p); if (p !== GR || sube === 0) dibuja(p, t); else if (sube !== null) pinta(arte['mesa-gente'], p.x - 26, p.by - 54, 56, 60, Math.round(sube * 11) * 56, G.grl[0] * 60); }
    pinta(arte.mesa, 955, 127, 136, 40);
    for (const p of espaldas) { const f = p.g === 3 ? 3 + Math.floor(t * 3) % 2 : p.g; pinta(arte['mesa-espaldas'], p.x - 17, HIL.delante - 36, 34, 40, f * 34, p.i * 40); }
  };
  M.delante = (t, dt, sube) => { can(t, dt); ovejas(t, dt); hablar(dt, sube !== 0); };
  M.copas = t => Mundo.mece(t, cerca, arte['mesa-copas'], .6);
  M.silla = [GR.x + 6, GR.by];                                 // dónde queda de pie
  return M;
}
