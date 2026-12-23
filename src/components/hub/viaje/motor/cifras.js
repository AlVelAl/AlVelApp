/* eslint-disable @typescript-eslint/no-unused-vars */
/* Cifras: un día y su noche por año, de 2015 a 2026, al ritmo del scroll. Aquí van la luz, los astros y los contadores.
   Las cifras están en DATOS.cifras (datos-cifras.js): para actualizarlas no hace falta tocar nada más. */
export function crearCifras({ Mundo, DATOS, caja, h }) {
  const { arte, c, X, Y, v, marco, punto, extras, quieto } = Mundo, tope = (a, b, x) => Math.min(b, Math.max(a, x)), suave = t => t * t * (3 - 2 * t);
  const ARCO = .56;                                         // altura de la parábola del sol y la luna: 1 llegaría arriba del todo
  let fase = 0, activo = false, luz = 1, tibio = 0;           // fase: 0 mediodía, 0,5 medianoche
  const azar = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), ESTRELLAS = Array.from({ length: 170 }, () => [azar() * 2 - 1, azar(), azar() * 6, azar() < .2 ? 1.6 : 1]);
  extras.push((_, t, dt) => {
    const k = quieto ? 1 : 1 - Math.exp(-dt * 9), L = activo && !quieto ? tope(0, 1, .5 + .62 * Math.cos(fase * 2 * Math.PI)) : 1; luz += (L - luz) * k;
    const cerca = q => Math.max(0, 1 - Math.abs(fase - q) / .1); tibio += ((activo && !quieto ? Math.max(cerca(.27), cerca(.73) * .8) : 0) - tibio) * k;
    if (luz > .995 && tibio < .01 && !activo) return;
    const hy = Y(58) - 7 * v.s, s = v.s, n = 1 - luz;
    if (n > .004) { c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${255 - 182 * n | 0},${255 - 172 * n | 0},${255 - 108 * n | 0})`; c.fillRect(0, 0, v.w, v.h); c.globalCompositeOperation = 'source-over'; }
    if (tibio > .01) { const g = c.createLinearGradient(0, 0, 0, v.h); g.addColorStop(0, 'rgba(255,140,70,0)'); g.addColorStop(tope(.05, .95, hy / v.h), `rgba(255,140,70,${.42 * tibio})`); g.addColorStop(1, `rgba(255,140,70,${.12 * tibio})`); c.fillStyle = g; c.fillRect(0, 0, v.w, v.h); }
    if (n > .3) { c.fillStyle = '#ecefff'; for (const [x, y, f, m] of ESTRELLAS) { c.globalAlpha = tope(0, 1, (n - .3) / .4) * (.55 + .45 * Math.sin(t * 1.6 + f)) * (1 - y * .6); c.fillRect(Math.round(v.cx + x * v.w / 2), Math.round(y * (hy - 8 * s)), Math.ceil(m * s * .8), Math.ceil(m * s * .8)); } c.globalAlpha = 1; }
    if (activo && !quieto) {                                    // el sol de día y la luna de noche cruzan el cielo en arco y se esconden tras el horizonte
      c.save(); c.beginPath(); c.rect(0, 0, v.w, hy); c.clip();
      for (const [q, u] of [[((fase + .25) % 1) * 2, 0], [((fase + .75) % 1) * 2, 26]]) if (q <= 1) { const ancho = Math.min(v.w / 2, 290 * s), x = v.cx - ancho + 2 * ancho * q, y = hy + 16 * s - 4 * q * (1 - q) * ARCO * (hy + 16 * s), m = Math.round(26 * s); c.drawImage(arte.astros, u, 0, 26, 26, Math.round(x - m / 2), Math.round(y - m / 2), m, m); }
      c.restore();
    }
    Mundo.nubes(t, n);                                         // las nubes, por delante de los astros
    if (n > .45) marco(-1320, -422, 2, () => DATOS.zonas.luces.forEach(([x, y, w, h], i) => { if (tope(0, 1, (n - .45) / .3) * 10 > i * 7 % 10) punto(x, y, w, h, i % 5 === 3 ? '#ffc060' : '#ffd678'); }));
  });

  /* ---------- contadores de rodillo ---------- */
  const ANIO = [2015, 2026], tira = '<i>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<u>${n}</u>`).join('') + '</i>';
  const plantilla = (n, f) => f === 'M' ? '+' + n.toFixed(1).replace('.', ',') + 'M€' : f === 'K' ? n + 'K' : String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const rueda = txt => [...txt].map(k => /\d/.test(k) ? `<span class="tambor">${tira}</span>` : `<span class="signo">${k}</span>`).join('');
  caja.innerHTML = `<li class="anio" aria-label="${h('anios')}"><div class="marco" aria-hidden="true">${rueda('2015')}</div></li>` + DATOS.cifras.map((k, i) => { const p = plantilla(k.valor, k.formato); return `<li class="cifra" style="--x:${k.x - 480};--y:${k.y - 270};--i:${i};${k.ancho ? `--a:${k.ancho};` : ''}--t:${3.6 + i * 7 % 5 * .5}s"><div class="flota2"><div class="marco" aria-hidden="true">${rueda(p)}</div><p class="texto"><span class="oculto">${p} </span>${h(`cifras.${k.id}`)}</p></div></li>`; }).join('');
  const lis = [...caja.children].map((el, i) => { const d = i ? DATOS.cifras[i - 1] : null, meta = d ? +plantilla(d.valor, d.formato).replace(/\D/g, '') : 0; return { el, meta, rit: 1 + (i * 5 % 7) * .035, t: [...el.querySelectorAll('i')], antes: [] }; });
  function gira(k, n) {                                          // cada tambor solo rueda cuando los de su derecha pasan de 9 a 0
    const N = k.t.length; let resto = n; const giro = [];
    for (let j = N - 1, m = n % 10; j >= 0; j--) { giro[j] = m; const ent = Math.floor(m), fr = m - ent; resto = Math.floor(resto / 10); m = resto % 10 + (ent === 9 ? fr : 0); }
    giro.forEach((g, j) => { const q = g.toFixed(2); if (q !== k.antes[j]) { k.antes[j] = q; k.t[j].style.transform = `translateY(${-g * 100 / 11}%)`; } });
  }
  // arranca despacio, acelera y frena al final: los años, el sol y las cifras comparten este ritmo
  const ritmo = x => { const s = t => t * t * t * (t * (6 * t - 15) + 10); return .22 * x + .78 * s(x); };
  return {
    // a: avance del scroll en el tramo (0–1); ver: están los contadores; lejos: 0 en su sitio, 1 alejados del todo (cierre)
    poner(a, ver, lejos, dia) {
      activo = dia; a = ritmo(a); fase = dia ? (a * (ANIO[1] - ANIO[0])) % 1 : 0; caja.classList.toggle('on', ver); if (!ver) return;
      caja.style.setProperty('--lejos', 1 - lejos); caja.style.opacity = tope(0, 1, (1 - lejos) * 1.4 - .1); gira(lis[0], ANIO[0] + (ANIO[1] - ANIO[0]) * a);
      const g = tope(0, 1, a * 1.02); for (const k of lis.slice(1)) { const n = k.meta * Math.min(1, g * k.rit); gira(k, n >= k.meta - .02 ? k.meta : n); k.el.classList.toggle('lleno', a >= .995); }
    }
  };
}
