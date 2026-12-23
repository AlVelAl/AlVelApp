/* eslint-disable @typescript-eslint/no-unused-vars */
/* Los 4 retornos, en el mismo terreno que la mesa. Unidad: 1 píxel de los personajes de cerca.
   Los paseos van con el scroll, hacia delante y hacia atrás; lo que se hace en el sitio (cavar, plantar, varear, charlar) arranca al llegar y sigue solo. */
export function crearRetornos({ Mundo, DATOS, Mesa, Zonas }) {
  const { pinta, punto, marco, mece, arte, c, X, Y, azar, quieto, cam, v } = Mundo, R = DATOS.ret, GY = 142;
  const XP = { economico: 218, social: 390, inspiracion: 562, natural: 734 }, [BANCO, SILLAY] = Mesa.silla, HOYO = 740;
  const tope = (a, b, x) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t);
  const te = { natural: 0, vista: 0 }, activa = {}, av = { social: 0, inspiracion: 0, llega: 0, vuelo: 0, reunidos: false };   // te: segundos desde que se llega · av: avance del scroll (0–1)
  const andando = { x: BANCO, y: SILLAY, de: false, izq: false, quieto: 1, sube: 0 };

  // personaje: gesto = [fila, fotogramas, fotogramas por segundo]; debajo de cada fila va la misma con los ojos cerrados
  function gente(quien, gesto, x, by, t, { izq = false, fase = 0, col, alfa = 1, respira = true } = {}) {
    const [fila, n, fps] = R.gente[quien][gesto], f = col ?? Math.floor(t * fps + fase * 3) % n, guino = (t + fase * 1.7) % 3.9 < .14 ? 1 : 0;
    const u = f * 44, q = (fila + guino) * 50, d = respira && !quieto ? (Math.sin(t * 1.6 + fase) * .5 + .5) * .7 : 0;
    const a = Math.round(X(x - 22)), w = Math.round(X(x + 22)) - a, y0 = Math.round(Y(by - 46 - d)), y1 = Math.round(Y(by - 12 - d)), y2 = Math.round(Y(by + 4));
    if (a > v.w || a + w < 0) return; c.save(); c.globalAlpha *= alfa; if (izq) { c.translate(2 * a + w, 0); c.scale(-1, 1); }
    c.drawImage(arte['retornos-gente'], u, q + 34, 44, 16, a, y1, w, y2 - y1); c.drawImage(arte['retornos-gente'], u, q, 44, 34, a, y0, w, y1 - y0); c.restore();
  }

  /* natural: secuencia entera de cavar y plantar; al acabar se queda mirando, se seca la frente y respira */
  let resto = 0, visto = 0;
  function natural(t) {
    const P = R.plantar; if (te.natural > 0) visto = te.natural; let f = Math.floor(visto * P.fps); if (quieto) f = P.n - 1; else if (f >= P.n) f = P.n - P.bucle + (f - P.n) % P.bucle;
    pinta(arte.plantar, HOYO - 54, GY - 50, 80, 62, f % P.col * 80, Math.floor(f / P.col) * 62, true);
  }
  // abubilla: llega volando a la copa del árbol de la derecha, al ritmo del scroll, abre la cresta al posarse y se queda
  const [kx, ky, kw] = R.copas.atras[2], RAMA = [kx + kw * .52, ky + 3];
  let antes = 0, atras = false, posada = 0;
  function abubilla(t) {
    if (av.vuelo > 0) return;                                  // ya va hacia el pueblo
    const q = quieto ? 1 : av.llega; if (q !== antes) { atras = q < antes; antes = q; } if (q <= 0) return;   // el camino lo pone el scroll; si se vuelve atrás, se marcha mirando hacia donde va
    if (q < 1) { posada = t; const e = 1 - Math.pow(1 - q, 1.8), f = Zonas.aleteo(t); pinta(arte.abubilla, RAMA[0] - 17 - 230 * (1 - e), RAMA[1] - 23 - 26 * (1 - e) - 14 * Math.sin(q * Math.PI) + Zonas.onda(t) * Math.min(1, (1 - q) * 4), 34, 34, (2 + f) * 34, 0, !atras); }
    else { const pica = Math.sin(t * 1.1) > .72 && Math.floor(t * 4) % 2, cresta = t - posada < 2 || Math.sin(t * .47) > .6, der = Math.sin(t * .21) > .1; pinta(arte.abubilla, RAMA[0] - 17, RAMA[1] - 25, 34, 34, (cresta ? 15 : pica ? 1 : 0) * 34, 0, der); }
  }

  /* económico: la vara va siempre en las dos manos; cada golpe sacude la copa y caen almendras */
  const almendras = []; let ultimo = -1, sacude = 0;
  function economico(t, dt) {
    const f = quieto ? 12 : Math.floor(t * 11) % R.varear.n;
    if (f !== ultimo) { ultimo = f; if ([7, 11, 21, 25].includes(f)) { sacude = .22; for (let i = 0; i < 5; i++) almendras.push({ x: azar(214, 252), y: azar(92, 114), vy: azar(0, 14), vx: azar(-5, 5), fin: GY + azar(0, 4), e: 0 }); } }
    sacude -= dt; pinta(arte.varear, 184, GY - 74, 72, 78, f * 72, 0);
    for (let k = almendras.length; k--;) {
      const a = almendras[k]; if (a.y < a.fin) { a.vy += 190 * dt; a.y += a.vy * dt; a.x += a.vx * dt; if (a.y >= a.fin) { a.y = a.fin; if (a.vy > 60) { a.vy = -a.vy * .25; a.y -= .1; } } } else if ((a.e += dt) > 2.5) { almendras.splice(k, 1); continue; }
      punto(Math.round(a.x), Math.round(a.y), 2, 1, '#c9a14a'); punto(Math.round(a.x), Math.round(a.y) + 1, 1, 1, '#a37f35');
    }
  }
  function almendro() {
    const { copa: k, tronco: p } = R.eco, im = arte['retornos-copas'], d = sacude > 0 ? (sacude > .11 ? 1 : -1) : 0, h = Math.ceil(k[3] * .55);
    pinta(im, p[0], p[1], p[2], p[3], p[4], p[5]);
    pinta(im, k[0], k[1] + h, k[2], k[3] - h, k[4], k[5] + h); pinta(im, k[0] + d, k[1], k[2], h, k[4], k[5]);
  }

  /* social: ella sale de detrás del almendro, se encuentran y charlan por turnos */
  const SX = XP.social + 6, TURNO = 3.4, SALE = 232, LLEGA = SX - 17, PASO = 19; let hablan = 0;
  // un paseo atado al scroll: las piernas van con el camino andado y, si se para, se queda de pie. Vuelve mirando hacia atrás
  const marcha = {};
  function anda(quien, x, by, t, dt, { ida = 1, de = 0, gesto = 'walk', parado = 'listen', fase = 0, alfa = 1 } = {}) {
    const m = marcha[quien] ||= { x, q: 1, izq: ida < 0 }, d = x - m.x; m.x = x; if (Math.abs(d) > .015) { m.q = 0; m.izq = d < 0; } else m.q += dt;
    if (m.q > .13 && parado) gente(quien, parado, x, by, t, { izq: m.izq, fase, alfa }); else gente(quien, gesto, x, by, t, { izq: m.izq, respira: false, alfa, col: Math.floor(Math.abs(x - de) / PASO * 12) % 12 });
    return m;
  }
  const ella = () => mez(SALE, LLEGA, av.social);
  function socialDetras(t, dt) { const x = ella(); if (av.social > 0 && x < 264) anda('talk1', x, GY, t, dt, { de: SALE, alfa: tope(0, 1, (x - SALE) / 6) }); }
  function social(t, dt) {
    const x = ella(), juntos = av.social >= 1; hablan = juntos ? hablan + dt : 0; const turno = Math.floor(hablan / TURNO) % 2, k = hablan % TURNO;
    gente('talk2', !juntos ? 'wait' : turno ? 'talk' : 'listen', SX + 17, GY, t, { izq: true, fase: 2.1 });
    if (juntos) { gente('talk1', turno ? 'listen' : 'talk', x, GY, t, { fase: .7 }); marcha.talk1 = { x, q: 1, izq: false }; } else if (av.social > 0 && x >= 264) anda('talk1', x, GY, t, dt, { de: SALE });
    if (juntos && !quieto) { const a = Math.min(suave(tope(0, 1, k / .5)), suave(tope(0, 1, (TURNO - k) / .5))); c.globalAlpha = a; pinta(arte.bocadillo, turno ? SX + 14 : SX - 30, GY - 52 - Math.min(1, k) * 1.5, 18, 13, Math.floor(k * 2.6) % 4 * 18, 0, !turno); c.globalAlpha = 1; }
  }

  /* inspiración: mientras la cámara va del natural al económico solo hay una persona, liada con la guirnalda en su árbol.
     Los demás se colocan cuando la cámara está en el económico, lejos, así que al llegar ya están todos */
  const COL = ['#c0443a', '#e8b64a', '#4880c9', '#6a9a3c', '#efeadf'], notas = []; let otra = 1;
  function guirnalda(x0, y0, x1, y1, t) {
    const L = Math.max(1, Math.round(Math.abs(x1 - x0))), comba = 3 + L * .07;
    for (let i = 0; i <= L; i++) {
      const q = i / L, x = Math.round(x0 + (x1 - x0) * q), y = Math.round(y0 + (y1 - y0) * q + comba * Math.sin(Math.PI * q) + (quieto ? 0 : .7 * Math.sin(t * 1.7 + x * .1)));
      punto(x, y, 1, 1, '#3c321e'); if (i % 6 !== 3) continue;
      const s = Math.sin(t * 2.3 + i * .9) > .55 ? 1 : 0; for (let r = 0; r < 4; r++) punto(x - 2 + (r >> 1) + (r > 1 ? s : 0), y + 1 + r, 5 - 2 * (r >> 1), 1, COL[Math.floor(i / 6) % 5]);
    }
  }
  const tramo = (a, b) => tope(0, 1, (av.inspiracion - a) / (b - a));
  function liada(x, y, t) { for (let i = 0; i < 17; i++) { const dx = Math.round(Math.sin(i * .9) * 1.6 + (quieto ? 0 : Math.sin(t * 1.6 + i * .3) * i * .07)); punto(x + dx, y + i, 1, 1, '#3c321e'); if (i % 4 === 2) { const l = i % 8 === 2 ? 1 : -3; for (let r = 0; r < 3; r++) punto(x + dx + l + (r > 1 ? 1 : 0), y + i + r, r > 1 ? 1 : 3, 1, COL[i % 5]); } } }
  function inspiracion(t, dt) {
    const x = XP.inspiracion, izq = x - 52, coge = izq + 19, der = x + 49, lleva = tramo(.2, .74), G = [izq + 9, GY - 36];
    gente('g1', 'hang', izq + 6, GY - 2, t, { fase: 1.3 });
    if (!av.reunidos) { liada(G[0], G[1], t); notas.length = 0; return; }      // en el travelling hacia el económico está sola
    // el otro ya tiene la punta en la mano: al hacer scroll la lleva hasta su árbol y la guirnalda se estira
    const gx = mez(coge, der, lleva), m = marcha.g2 ||= { x: gx, q: 1, izq: true }, d = gx - m.x; m.x = gx; if (Math.abs(d) > .015) { m.q = 0; m.izq = d < 0; } else m.q += dt;
    const anda = m.q < .13 && lleva > 0 && lleva < 1, mira = lleva <= 0 || lleva >= 1 ? true : m.izq, ges = anda ? 'walkup' : 'hang', col = anda ? Math.floor((gx - coge) / PASO * 12) % 12 : Math.floor(t * R.gente.g2.hang[2]) % 12, p = R.manos['g2-' + ges][col];
    gente('g2', ges, gx, GY - 2, t, { col, izq: mira, respira: false }); guirnalda(G[0], G[1], gx + (mira ? -p[0] : p[0]), GY - 2 + p[1], t);
    punto(x - 9, GY - 6, 13, 6, '#6b4a2e'); punto(x - 9, GY - 6, 13, 1, '#a37c50'); punto(x - 9, GY, 14, 1, '#7c6646');
    gente('gui', 'sit', x - 2, GY, t, { fase: 3, respira: false }); gente('clap', t % 7 < 4.6 ? 'clap' : 'listen', x + 26, GY + 4, t, { izq: true, fase: 4.4 });
    if ((otra -= dt) < 0) { otra = azar(.7, 1.5); notas.push({ x: x + azar(2, 14), y: GY - 34, e: 0, f: azar(0, 6), c: ['#7a5a8f', '#4880c9', '#c0443a'][Math.floor(azar(0, 3))] }); }
    for (let k = notas.length; k--;) {
      const n = notas[k]; n.e += dt; if (n.e > 3) { notas.splice(k, 1); continue; }
      const nx = Math.round(n.x + Math.sin(n.e * 2.4 + n.f) * 4), ny = Math.round(n.y - n.e * 9); c.globalAlpha = Math.min(1, n.e / .3, (3 - n.e) / .9);
      punto(nx + 2, ny, 1, 4, n.c); punto(nx + 3, ny, 1, 2, n.c); punto(nx, ny + 3, 2, 2, n.c); c.globalAlpha = 1;
    }
  }

  /* más gente, que llega andando cuando la cámara se aleja */
  const MAS = [['e1', 158, 156, -190, 'listen', false], ['e2', 446, 148, 385, 'talk', false], ['e3', 472, 150, 350, 'listen', true], ['e4', 640, 160, 770, 'clap', true], ['e5', 690, 154, 800, 'walk', true], ['e6', 290, 153, 392, 'stand', false]]
    .map(([n, x, y, de, ges, izq], i) => ({ n, x, y, de, ges, izq, i }));
  function masGente(t) {
    for (const p of MAS) {
      const falta = p.x - p.de, rec = quieto ? Math.abs(falta) : Math.min(Math.abs(falta), Math.max(0, te.vista - p.i * .15) * 38), x = p.de + Math.sign(falta) * rec, llega = rec >= Math.abs(falta);
      if (!te.vista && !quieto) continue;
      if (!llega) gente(p.n, 'walk', x, p.y, t, { izq: falta < 0, respira: false, col: Math.floor(rec / 19 * 12) % 12 });
      else if (p.ges === 'walk') { const k = (te.vista * 13) % 120, ida = k < 60, dx = ida ? k : 120 - k; gente(p.n, 'walk', p.x - dx, p.y, t, { izq: ida, respira: false, col: Math.floor(k / 19 * 12) % 12 }); }
      else gente(p.n, p.ges, p.x, p.y, t, { izq: p.izq, fase: p.i * 1.3 });
    }
  }
  // almendros de delante, a grano doble: tronco y sombra fijos, copa que se mece. En orden, para que tape el de más cerca
  const HILERA = [...R.copas.delante].sort((a, b) => a[7] + a[9] - b[7] - b[9]);
  function delante(t) { for (const k of HILERA) { const [x, y, w, h, u, q] = k.slice(6); if (X(x + w + 20) < 0 || X(x - 20) > v.w) continue; pinta(arte['retornos-copas'], x, y, w, h, u, q); mece(t + x * .37, [k], arte['retornos-copas'], 1.15); } }
  const ovejas = Mesa.rebano([[152, 158, 0], [286, 162, 1], [58, 168, 0], [664, 172, 1]], 'oveja-grande', [38, 26, 17, 22], 1.6);

  Mundo.escenas.mesa = { hor: 58, centro: 1020, grano: 2, alto: .55, cielo: z => z >= 1 ? 2 : 1.2 + (z - .5) * 1.6, pinta(t, dt) {
    for (const k in te) if (activa[k]) te[k] += dt; else if (k === 'vista') te[k] = Math.max(0, Math.min(te[k], 9) - dt * 3.5);   // si se vuelve atrás, se van por donde vinieron
    pinta(arte['retornos-suelo'], -170, 30, 1530, 450);
    marco(720, -84, 2, () => Mesa.fondo(t, dt));
    marco(-1320, -422, 2, () => Zonas.fondo(t, dt));
    if (X(-170) > v.w) { if (av.vuelo > 0) Zonas.vuelo(t, av.vuelo, RAMA); marco(-1320, -422, 2, () => Zonas.cerca(t)); marco(0, 0, 2, () => delante(t)); return; }
    mece(t, R.copas.atras, arte['retornos-copas'], .7);
    const hay = 1 - Zonas.retiro; if (hay <= 0) { almendro(); marco(0, 0, 2, () => delante(t)); return; } c.globalAlpha = hay;   // en las cifras no hay nadie
    socialDetras(t, dt); almendro(); economico(t, dt); social(t, dt); inspiracion(t, dt); abubilla(t);
    // la pala y la bandeja ya están en el hoyo, esperándolo
    const cava = te.natural > 0; if (cava) resto = .35; else { pinta(arte.aperos, HOYO - 54, GY - 50, 80, 62, 0, 0, true); if (resto > 0) { resto -= dt; c.globalAlpha = hay * Math.max(0, resto / .35); natural(t); c.globalAlpha = hay; } }
    if (andando.de) {
      if (cava) natural(t);
      else gente('granjero', andando.quieto > .12 ? 'stand' : 'walk', andando.x, andando.y, t, { izq: andando.izq, respira: andando.quieto > .12, ...(andando.quieto > .12 ? {} : { col: ((Math.floor((BANCO - andando.x) / 19 * 12) * (andando.izq ? 1 : -1)) % 12 + 12) % 12 }) });
    }
    const sube = andando.de ? null : andando.sube; Mesa.gente(t, dt, sube);
    masGente(t); ovejas(t, dt); Mesa.delante(t, dt, sube); c.globalAlpha = 1;
    marco(720, -84, 2, () => Mesa.copas(t));
    marco(-1320, -422, 2, () => Zonas.cerca(t)); marco(0, 0, 2, () => delante(t)); Zonas.vuelo(t, av.vuelo, RAMA);
  } };

  return {
    andando, av,
    // q: 0 sentado, 1 en el hoyo. Se levanta (hasta ,12), se gira y echa a andar. Las piernas van con el camino andado: si el scroll se para, él se para
    andar(q, dt) {
      const e = tope(0, 1, (q - .17) / .83), x = mez(BANCO, HOYO, e), d = x - andando.x; andando.sube = tope(0, 1, q / .12); andando.de = q > .12; andando.x = x; andando.y = q < .17 ? SILLAY - 4 * tope(0, 1, (q - .12) / .05) : mez(SILLAY - 4, GY, Math.min(1, e * 1.9));
      if (e <= 0) { andando.izq = q > .145; andando.quieto = 1; } else if (e >= 1) { andando.izq = true; andando.quieto = 1; } else if (Math.abs(d) > .02) { andando.izq = d < 0; andando.quieto = 0; } else andando.quieto += dt;
    },
    fase(n, entra, sale, atras) { if (entra) activa[n] = true; if (atras) activa[n] = false; if (sale) { activa[n] = false; te[n] = 0; } if (quieto && entra) te[n] = 60; },
  };
}
