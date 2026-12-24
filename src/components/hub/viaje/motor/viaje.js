 
import { DATOS } from "./datos";
import "./datos-mesa";
import "./datos-retornos";
import "./datos-zonas";
import "./datos-ambitos";
import "./datos-cifras";
import { crearMundo } from "./mundo";
import { crearMesa } from "./mesa";
import { crearZonas } from "./zonas";
import { crearRetornos } from "./retornos";
import { crearPolvo } from "./polvo";
import { crearAmbitos } from "./ambitos";
import { crearCifras } from "./cifras";

/* El viaje: qué pasa en cada tramo de scroll. Las duraciones y transiciones se tocan solo en TRAMOS y RITMO. */
/**
 * Enciende el viaje dentro de la app. Devuelve la función que lo apaga del todo (bucle y avisos incluidos).
 *   raiz: la sección que da el largo del scroll · ui: la capa de textos y botones · lienzo: el fondo
 *   capaMenu: el menú de verdad · t: textos (messages → viaje) · familia: la letra de la app para el lienzo
 *   menuListo(): si ya ha acabado la entrada con nubes · alEstarListo(): el fondo del menú ya se puede ver
 */
export function crearViaje({ raiz, ui, lienzo, capaMenu, t, familia, menuListo, alEstarListo }) {
const corte = new AbortController(), oye = (donde, que, f) => donde.addEventListener(que, f, { signal: corte.signal });
const esc = x => String(x).replace(/[&<>"]/g, k => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[k]), h = k => esc(t(k));
const $ = s => ui.querySelector(s);
// el orden importa: cada pieza añade su dibujo encima de las anteriores
const Mundo = crearMundo({ lienzo, raiz, DATOS }), Mesa = crearMesa({ Mundo, DATOS }), Zonas = crearZonas({ Mundo, DATOS, ambitos: () => Ambitos }), Retornos = crearRetornos({ Mundo, DATOS, Mesa, Zonas }),
  Polvo = crearPolvo({ Mundo }), Ambitos = crearAmbitos({ Mundo, DATOS, Mesa, Zonas, t }), Cifras = crearCifras({ Mundo, DATOS, caja: $('#vj-cifras'), h });
const { v, cam, arte, extras, quieto } = Mundo;

/* ---------- configuración ---------- */
const TRAMOS = [            // cada tramo empieza donde acaba el anterior; «largo» son píxeles de scroll
  { id: 'menu', largo: 410 },                // empieza con un colchón (ORILLA.principio) en el que se sigue en el menú
  { id: 'acercarse', largo: 650 },
  { id: 'presenta', largo: 1400 },           // la primera frase, sola en el centro; al final sube el pergamino y la empuja
  { id: 'pergamino', largo: 2000 },
  { id: 'bajar', largo: 1000 },
  { id: 'reparto', largo: 1500 },
  { id: 'cartas', largo: 1500 },
  { id: 'salida', largo: 350 },
  { id: 'tractor', largo: 2600 },            // el tractor cruza y levanta el polvo al ritmo del scroll
  { id: 'problema', largo: 700 },
  { id: 'comprendieron', largo: 1300 },
  { id: 'conectar', largo: 900 },
  { id: 'nacio', largo: 2600 },
  { id: 'levantarse', largo: 2200 },
  { id: 'natural', largo: 1800 },
  { id: 'economico', largo: 1700 },
  { id: 'social', largo: 2300 },
  { id: 'inspiracion', largo: 2400 },
  { id: 'vista', largo: 2200 },
  { id: 'abubilla', largo: 2600 },             // la abubilla vuela de los retornos al pueblo
  { id: 'zonas', largo: 2600 },
  { id: 'alejarse', largo: 1400 },           // la cámara se aleja y enseña más tierra
  { id: 'lupas', largo: 2600 },              // el ratón es la lupa: rato para mirar las seis escenas
  { id: 'cielo', largo: 1500 },              // la cámara sube al cielo; la gente se va a casa y los pájaros también
  { id: 'vision', largo: 1900 },
  { id: 'anios', largo: 7400 },              // de 2015 a 2026: un día y su noche por año
  { id: 'logros', largo: 1300 },             // las cifras completas, quietas para leerlas
  { id: 'cierre', largo: 2000 },             // las cifras se alejan y el pueblo pasa a ser el del menú
  { id: 'volver', largo: 2600 },             // de vuelta al fondo del menú
  { id: 'fin', largo: 200 }];                // caen las esferas, todas de una vez
const RITMO = { suavidad: 8, aviso: 3, guia: 1.5 };   // segundos; guia: lo que tarda en salir «Pasa el ratón…» después de los nombres (suavidad: cuanto más alto, menos inercia)
const CAMARA = [            // tramo, avance dentro del tramo (0–1), x, y, zoom
  ['menu', 0, 240, 135, 1], ['acercarse', 0, 240, 135, 1], ['pergamino', 0, 240, 145, 1.3], ['bajar', 0, 240, 147, 1.34],
  ['reparto', 0, 180, 185.5, 2], ['salida', 0, 255, 187.5, 2], ['tractor', .04, 262, 188, 2], ['tractor', .74, 334, 195, 3.3]];   // mientras pasa el tractor, la cámara se acerca a la casa
// la mesa y los retornos comparten terreno; al levantarse el granjero la cámara lo sigue (ver sigue())
const CAMARA_MESA = [['tractor', .7, 1016, 68, .94], ['problema', .3, 1014, 72, 1.12], ['conectar', 1, 1014, 72, 1.14], ['levantarse', 0, 1010, 72, 1.14], ['levantarse', 1, 740, 85.5, 2], ['natural', .97, 740, 85.5, 2],
  ['economico', .3, 248, 85.5, 2], ['economico', .97, 248, 85.5, 2], ['social', .3, 396, 85.5, 2], ['social', .97, 396, 85.5, 2], ['inspiracion', .24, 568, 85.5, 2], ['inspiracion', .97, 568, 85.5, 2],
  ['vista', .5, 476, 92, .5], ['abubilla', .03, 476, 92, .5], ['abubilla', 1, -840, 40, .5], ['alejarse', .1, -840, 40, .5], ['alejarse', 1, -620, 243, .375], ['cielo', .08, -620, 243, .375], ['cielo', 1, -620, -150, .375], ['cierre', .2, -620, -150, .375], ['cierre', 1, -440, -190, .3], ['fin', 1, -440, -190, .3]];

const ini = {}; let total = 0; for (const t of TRAMOS) { ini[t.id] = total; t.ini = total; total += t.largo; }
const en = (id, f = 0) => ini[id] + TRAMOS.find(t => t.id === id).largo * f;
const pasar = l => l.map(([id, f, x, y, z]) => ({ p: en(id, f), x, y, z })), clavesValle = pasar(CAMARA), clavesMesa = pasar(CAMARA_MESA);
const suave = t => t * t * (3 - 2 * t), tope = (a, b, x) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t;
// si el menú no cabe entero en la pantalla, antes de empezar (y al volver) se baja lo que le falta: «sobra»
let sobra = 0;
const ajustar = () => { sobra = Math.max(0, capaMenu.offsetHeight - v.ch); raiz.style.height = `calc(${total + sobra * 2}px + 100dvh)`; };
const rodado = () => -raiz.getBoundingClientRect().top;   // píxeles bajados desde el principio de la sección

/* ---------- menú ---------- */
// el menú de verdad (HubScene y HubOrbit): las esferas suben y se apagan de una en una al salir, y caen al volver
const ORDEN_BOLAS = ['centro', 'colabora', 'tablon', 'servicios', 'mapa', 'club', 'miespacio'];
const bolas = ORDEN_BOLAS.map(n => capaMenu.querySelector(`[data-viaje-bola="${n}"]`)), tablon = capaMenu.querySelector('[data-viaje-noticias]'), apagan = [...capaMenu.querySelectorAll('[data-viaje-apaga]')];
// El scroll solo da la salida: irse y caer son animaciones enteras, que acaban aunque el scroll se pare a medias. Vale para el principio y para el final.
const CAIDA = { entra: .95, sale: .9, bola: .6, turno: .055 };   // segundos: caer, irse, lo que tarda en caer cada esfera y lo que espera a la anterior
const ORILLA = { principio: 220, final: 140 };   // píxeles de scroll desde cada punta en los que el menú está puesto; en los del principio sube con el scroll, como una página normal, y se puede usar
const alLlegar = q => { const k = 1.4, x = q - 1; return 1 + (k + 1) * x * x * x + k * x * x; };   // llega rápido, se pasa un poco y se asienta
let puesto = 1, cae = false, menuEn = 1;   // puesto: 0 menú fuera · 1 en su sitio; cae: si está entrando (si se cambia de idea a medias, deshace el mismo camino)
function menu(dt) {
  const r = rodado(), toca = pos < ORILLA.principio || pos > total - ORILLA.final, u = v.s / 2 / v.dpr;
  capaMenu.style.top = -(pos > total / 2 ? tope(0, sobra, r - sobra - total) : tope(0, sobra + ORILLA.principio, r)) + 'px';
  if (puesto === 0) cae = true; else if (puesto === 1) cae = false;
  puesto = quieto ? +toca : tope(0, 1, puesto + (toca ? 1 : -1) * dt / (cae ? CAIDA.entra : CAIDA.sale));
  if (puesto === menuEn) return; menuEn = puesto; const q = 1 - puesto;
  capaMenu.inert = q > .3; capaMenu.toggleAttribute('data-apagado', q >= 1);   // apagado no recibe clics ni foco
  capaMenu.style.visibility = q >= 1 ? 'hidden' : ''; capaMenu.style.opacity = q >= 1 ? 0 : '';
  if (tablon) tablon.style.transform = q ? `translateY(${-(cae ? 1 - alLlegar(puesto) : q * q) * Math.max(200 * u, tablon.offsetTop + tablon.offsetHeight + 30)}px)` : '';
  for (const e of apagan) e.style.opacity = q ? Math.max(0, 1 - q * 2.5) : '';
  bolas.forEach((e, i) => {
    if (!e) return; if (!q) { e.style.transform = e.style.opacity = ''; return; }
    if (cae) { const f = tope(0, 1, (puesto * CAIDA.entra - i * CAIDA.turno) / CAIDA.bola); e.style.transform = `translateY(${-(1 - alLlegar(f)) * 330 * u}px)`; e.style.opacity = Math.min(1, f * 3); }
    else { const s = tope(0, 1, q * 1.7 - i * .1); e.style.transform = s ? `translateY(${-s * s * 330 * u}px)` : ''; e.style.opacity = s ? 1 - s * s : ''; }
  });
}

/* ---------- pergamino: se abre y se cierra con el scroll, en los dos sentidos; flota siempre ---------- */
const PG = { x: 38, y: 58, w: 404, h: 200, abierto: 0, sobre: null }, sombra = document.createElement('canvas');
const nombres = Object.keys(DATOS.comarcas), dice = (n, k) => t(`comarcas.${DATOS.comarcas[n].slug}.${k}`);
// color de cada provincia: [trazo del rayado y borde de la ficha, letra de la provincia (más oscura, para que se lea), nombre resaltado en el mapa (claro) y su borde]
const GRANADA = ['#8a9db4', '#566d86', '#d3deea', '#465a70'], ALMERIA = ['#85ad78', '#4b7545', '#d5e8cb', '#3f6239'], MURCIA = ['#c86f74', '#a03340', '#f8d6d3', '#822a35'];
const PROVINCIA = { guadix: GRANADA, altiplano: GRANADA, velez: ALMERIA, almanzora: ALMERIA, noroeste: MURCIA };
const rayados = {};         // el rayado de cada comarca, teñido una sola vez
const rayado = slug => {
  if (rayados[slug]) return rayados[slug];
  const l = document.createElement('canvas'); l.width = PG.w; l.height = PG.h; const g = l.getContext('2d');
  g.drawImage(arte['comarca-' + slug], 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = PROVINCIA[slug][0]; g.fillRect(0, 0, PG.w, PG.h);
  return rayados[slug] = l;
};
const onda = (x, t) => quieto ? 0 : Math.sin(t * 1.05) * 2.6 + Math.sin(t * 1.7 - x * .016) * 1.5;
const FUERA = 240 + 45;     // lo que baja el pergamino para no verse
let caida = FUERA, tGuia = 0; const guia = t(matchMedia('(hover:hover)').matches ? 'comarcasRaton' : 'comarcasTactil');
const PX = x => v.cx + (x - 240) * v.s, PY = y => v.cy + (y - 135) * v.s;   // el pergamino va con la pantalla, no con la cámara
extras.push((c, t, dt) => {
  PG.abierto = tope(0, 1, Math.min((pos - en('presenta', .55)) / (en('pergamino', .25) - en('presenta', .55)), (en('bajar', .5) - pos) / (en('bajar', .5) - en('pergamino', .92))));
  const a = PG.abierto; if (a <= 0) { caida = FUERA; tGuia = 0; return; }
  const k = tope(0, 1, a / .35), sube = pos < en('pergamino', .5) ? suave(k) : 1 - Math.pow(1 - k, 3),   // entra sin tirones; se va como siempre
     abre = suave(tope(0, 1, (a - .3) / .7));
  caida = (1 - sube) * FUERA;
  const media = 8 + (PG.w / 2 - 14) * abre, x0 = 240 - media, x1 = 240 + media, s = v.s;
  const franja = (im, sx, w, dx, dy, oy) => { const A = Math.round(PX(sx + dx)), B = Math.round(PX(sx + dx + w)); c.drawImage(im, sx - PG.x, 0, w, PG.h, A, Math.round(PY(PG.y + caida + oy + dy)), B - A, Math.round(PG.h * s)); };
  if (!sombra.width || sombra.width !== PG.w) { sombra.width = PG.w; sombra.height = PG.h; const g = sombra.getContext('2d'); g.drawImage(arte.pergamino, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#2b2416'; g.fillRect(0, 0, PG.w, PG.h); }
  const alto = 9 + (quieto ? 0 : Math.sin(t * 1.05 + Math.PI) * 2);
  c.globalAlpha = .26; for (let x = Math.ceil(x0); x < x1; x += 4) franja(sombra, x, Math.min(4, x1 - x), 6, alto, 0); c.globalAlpha = 1;
  for (let x = Math.ceil(x0); x < x1; x += 4) { const w = Math.min(4, x1 - x), o = onda(x, t); franja(arte.pergamino, x, w, 0, 0, o); if (PG.sobre && a >= 1) franja(rayado(DATOS.comarcas[PG.sobre].slug), x, w, 0, 0, o); }
  for (const x of [x0, x1]) c.drawImage(arte.rodillo, Math.round(PX(x - 6)), Math.round(PY(PG.y - 2 + caida + onda(x, t))), Math.round(12 * s), Math.round(204 * s));
  // nombres a tinta: aparecen cuando el pergamino llega a su sitio
  const g = tope(0, 1, (a - .88) / .12); if (g <= 0) return;
  tGuia = g > .5 ? tGuia + dt : 0; const luz = quieto ? 1 : suave(tope(0, 1, (tGuia - RITMO.guia) / .7)) * (.84 + .16 * Math.cos((tGuia - RITMO.guia - .7) * 2.6));   // parpadeo muy leve
  c.globalAlpha = g * luz; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `${11.5 * s}px ${familia}`; c.fillStyle = '#7a4a2c'; c.fillText(guia, PX(262), PY(80 + onda(262, t))); c.globalAlpha = g; c.font = `${12 * s}px ${familia}`;
  for (const n of nombres) { const k = DATOS.comarcas[n], y = PY(k.y + onda(k.x, t)), [tinta, borde] = PG.sobre === n ? PROVINCIA[k.slug].slice(2) : ['#4a3422', '#f3e3b8']; c.lineWidth = 2.6 * s; c.strokeStyle = borde; c.strokeText(dice(n, 'nombre'), PX(k.x), y); c.fillStyle = tinta; c.fillText(dice(n, 'nombre'), PX(k.x), y); }
  c.globalAlpha = 1;
});
const comarcaEn = (cx, cy) => { const x = Math.floor((cx * v.dpr - v.cx) / v.s + 240), y = Math.floor((cy * v.dpr - v.cy) / v.s + 135 - onda(x, ahora + 40)); return nombres.find(n => DATOS.comarcas[n].filas.some(f => f[0] === y && x >= f[1] && x <= f[2])) || null; };
function elegir(n) {
  if (n === PG.sobre) return; PG.sobre = n; $('#vj-ficha').classList.toggle('on', !!n); raiz.style.cursor = n ? 'pointer' : '';
  if (!n) return; const f = $('#vj-ficha'), [trazo, letra] = PROVINCIA[DATOS.comarcas[n].slug];
  f.style.setProperty('--prov', trazo); f.style.setProperty('--prov-letra', letra);
  f.querySelector('h3').textContent = dice(n, 'nombre'); f.querySelector('small').textContent = dice(n, 'provincia'); f.querySelector('p').textContent = dice(n, 'texto');
}
const explorable = () => PG.abierto >= 1;
oye(window, 'pointermove', e => { if (e.pointerType === 'mouse') elegir(explorable() ? comarcaEn(e.clientX, e.clientY) : null); });
oye(window, 'click', e => { if (explorable() && !e.target.closest('button')) elegir(comarcaEn(e.clientX, e.clientY)); });
$('#vj-comarcas').innerHTML = nombres.map(n => `<button aria-label="${esc(`${dice(n, 'nombre')}, ${dice(n, 'provincia')}. ${dice(n, 'texto')}`)}" style="left:calc(var(--u)*${(DATOS.comarcas[n].x - 240) * 2});top:calc(var(--u)*${(DATOS.comarcas[n].y - 135) * 2})"></button>`).join('');
ui.querySelectorAll('#vj-comarcas button').forEach((b, i) => { b.onfocus = () => elegir(nombres[i]); b.onblur = () => elegir(null); });

/* ---------- cartas de las amenazas ---------- */
$('#vj-cartas').innerHTML = DATOS.cartas.map(k => ({ ...k, titulo: h(`cartas.${k.id}.titulo`), texto: h(`cartas.${k.id}.texto`) })).map((k, i) => `<button class="carta" style="left:calc(var(--u)*${k.x - 480});top:calc(var(--u)*${k.y - 262});--col:${k.color};--t:${[4.6, 5.3, 4.9, 5.7, 5.1][i]}s;--d:${[-1, -3.4, -2.2, -.4, -4.1][i]}s" aria-label="${k.titulo}. ${k.texto}"><span class="reparto"><span class="flota"><span class="gira"><span class="cara"><b${k.titulo.length > 20 ? ' class="largo"' : ''}>${k.titulo}</b><canvas width="96" height="66"></canvas></span><span class="cara dorso"><b${k.titulo.length > 20 ? ' class="largo"' : ''}>${k.titulo}</b><span>${k.texto}</span></span></span></span></span></button>`).join('');
const cartas = [...ui.querySelectorAll('.carta')].map((el, i) => ({ el, i, t: 0, f: -1, g: el.querySelector('canvas').getContext('2d'), im: 'vineta-' + DATOS.cartas[i].id }));
const VIN = { fps: 12, desarrollo: 60, espera: [36, 36, 36, 36, 36] };       // la viñeta se cuenta, reposa y vuelve a empezar
for (const k of cartas) k.el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') k.el.classList.toggle('vuelta'); });
function retos(dt) {
  for (const k of cartas) {
    const on = pos >= en('reparto', .08 + k.i * .17), fuera = pos >= en('salida', .1 + k.i * .1) || cruce > .3;
    k.el.classList.toggle('on', on && !fuera); k.el.classList.toggle('fuera', fuera); k.el.tabIndex = on && !fuera ? 0 : -1;
    if (!on || fuera) { k.t = 0; continue; }
    k.t += dt; const n = VIN.desarrollo + VIN.espera[k.i], f = quieto ? 62 : Math.floor(Math.max(0, k.t - .5) * VIN.fps) % n;
    if (f !== k.f) { k.f = f; k.g.drawImage(arte[k.im], f % 12 * 96, Math.floor(f / 12) * 66, 96, 66, 0, 0, 96, 66); }
  }
}

/* ---------- los 4 retornos ---------- */
const ORDEN = ['natural', 'economico', 'social', 'inspiracion'], VISTA = ['economico', 'social', 'inspiracion', 'natural'], RI = Object.fromEntries(Object.entries(DATOS.ret.info).map(([n, k]) => [n, { ...k, nombre: h(`retornos.${n}.nombre`), corto: h(`retornos.${n}.corto`), texto: h(`retornos.${n}.texto`) }]));
$('#vj-retornos').innerHTML = ORDEN.map(n => `<div class="retorno" style="--col:${RI[n].color}"><p class="texto">${RI[n].texto}</p><div class="insignia"><span><b class="chapa">${RI[n].nombre}</b><img src="/art/inicio/viaje/icono-${n}.png" alt=""></span></div></div>`).join('');
$('#vj-vista').innerHTML = VISTA.map((n, i) => `<button class="vr" style="--col:${RI[n].color};--i:${i}" aria-label="${RI[n].nombre}. ${RI[n].texto}"><b class="chapa">${RI[n].corto}</b><img src="/art/inicio/viaje/icono-${n}.png" alt=""><span class="nota">${RI[n].texto}</span></button>`).join('');
const paneles = [...ui.querySelectorAll('.retorno')], botones = [...ui.querySelectorAll('.vr')];
for (const b of botones) { b.onpointerenter = e => { if (e.pointerType === 'mouse') b.classList.add('abre'); }; b.onpointerleave = e => { if (e.pointerType === 'mouse') b.classList.remove('abre'); }; b.onpointerup = e => { if (e.pointerType !== 'mouse') { const a = b.classList.contains('abre'); botones.forEach(k => k.classList.remove('abre')); b.classList.toggle('abre', !a); } }; }
// adónde va «los 4 retornos» cuando se queda solo: centrado y arriba
function medirFrase() { const u = v.s / 2 / v.dpr; ui.querySelectorAll('.frase').forEach(p => { const b = p.querySelector('b'); p.style.setProperty('--dx', p.offsetWidth / 2 - (b.offsetLeft + b.offsetWidth / 2) + 'px'); p.style.setProperty('--dy', 40 * u - (b.offsetTop + b.offsetHeight / 2) + 'px'); }); }
function sigue() {          // del banco al hoyo: primero la sigue, luego se acerca
  const q = (pos - en('levantarse')) / (en('natural') - en('levantarse')); if (q <= 0 || q >= 1) return;
  const f = suave(tope(0, 1, (q - .08) / .3)), z = suave(tope(0, 1, (q - .58) / .42));
  cam.x = mez(mez(1010, Retornos.andando.x - 14, f), 740, z); cam.y = mez(72, 85.5, suave(tope(0, 1, q / .7))); cam.z = 1.14 * Math.pow(2 / 1.14, z);
}
function retornos(dt) {
  const q = (pos - en('levantarse')) / (en('natural') - en('levantarse'));
  Retornos.andar(tope(0, 1, (q - .03) / .86), dt);
  Retornos.fase('natural', pos >= en('levantarse', .905), pos < en('levantarse', .895)); 
  Retornos.av.social = tope(0, 1, (pos - en('social', .02)) / (en('social', .52) - en('social', .02))); Retornos.av.inspiracion = tope(0, 1, (pos - en('inspiracion', .03)) / (en('inspiracion', .9) - en('inspiracion', .03)));
  Retornos.av.reunidos = pos >= en('social', .01); Retornos.av.llega = tope(0, 1, (pos - en('levantarse', .82)) / (en('natural', .22) - en('levantarse', .82)));   // la abubilla se acerca al árbol
  Retornos.av.vuelo = tope(0, 1, (pos - en('abubilla', .02)) / (en('abubilla') + 2600 * .98 - en('abubilla', .02)));
  Retornos.fase('vista', pos >= en('vista', .06), false, pos < en('vista', .06));
  const vista = pos > en('vista', .3) && pos < en('abubilla', .04), f = $('#vj-frase'); f.classList.toggle('on', (pos > en('levantarse', .12) && pos < en('natural', .22)) || vista); f.classList.toggle('solo', pos > en('levantarse', .62));
  ORDEN.forEach((n, i) => paneles[i].classList.toggle('on', pos > en(n, i ? .32 : .27) && pos < en(n, .93)));
  const ab = pos > en('vista', .52) && pos < en('abubilla', .02), u = v.s / 2 / v.dpr;
  VISTA.forEach((n, i) => { const b = botones[i]; b.classList.toggle('on', ab); b.tabIndex = ab ? 0 : -1; if (!ab) { b.classList.remove('abre'); return; }
    b.style.left = (Mundo.X(RI[n].x + 8) - v.cx) / v.dpr + 'px'; b.style.top = (Mundo.Y(42) - v.cy) / v.dpr + Math.sin(ahora * 1.3 + i * 1.6) * 3 * u + 'px'; });
}

/* ---------- las 3 zonas: el ratón encima (de la chapa o del dibujo) las despierta; al quitarlo se duermen ---------- */
const ZI = Object.fromEntries(Object.entries(DATOS.zonas.info).map(([n, k]) => [n, { ...k, nombre: h(`zonas.${n}.nombre`), texto: h(`zonas.${n}.texto`) }])), ZN = Object.keys(ZI);
$('#vj-zonas').innerHTML = ZN.map((n, i) => `<button class="zona" style="--col:${ZI[n].color};--i:${i}" aria-label="${ZI[n].nombre}. ${ZI[n].texto}"><b class="chapa">${ZI[n].nombre}</b></button>`).join('') + ZN.map(n => `<p class="texto zona-texto">${ZI[n].texto}</p>`).join('');
const chapas = [...ui.querySelectorAll('.zona')], textosZ = [...ui.querySelectorAll('.zona-texto')], raton = { x: -1, y: -1, chapa: null, fijo: null };
chapas.forEach((b, i) => { b.onpointerenter = e => { if (e.pointerType === 'mouse') raton.chapa = ZN[i]; }; b.onpointerleave = () => raton.chapa = null; b.onfocus = () => { if (b.matches(':focus-visible')) raton.fijo = ZN[i]; }; b.onblur = () => raton.fijo = null; b.onpointerup = e => { if (e.pointerType !== 'mouse') raton.fijo = raton.fijo === ZN[i] ? null : ZN[i]; }; });
oye(window, 'pointermove', e => { if (e.pointerType === 'mouse') { raton.x = e.clientX; raton.y = e.clientY; } }); oye(document, 'pointerleave', () => raton.x = -1);
let zonaViva = null;
function zonas() {
  const ab = pos > en('zonas', .12) && pos < en('alejarse', .1), n = !ab ? null : raton.chapa || (raton.x >= 0 && Zonas.en(raton.x * v.dpr, raton.y * v.dpr)) || raton.fijo;
  if (n !== zonaViva) { zonaViva = n; Zonas.despierta(n); raiz.style.cursor = n ? 'pointer' : ''; }
  ZN.forEach((k, i) => { const b = chapas[i]; b.classList.toggle('on', ab); b.classList.toggle('abre', k === n); b.tabIndex = ab ? 0 : -1; b.style.left = (Mundo.X(ZI[k].x * 2 - 1320) - v.cx) / v.dpr + 'px'; textosZ[i].classList.toggle('on', k === n); });
  $('#vj-zonas').classList.toggle('activa', !!n);
  const f = $('#vj-frase-zonas'); f.classList.toggle('on', pos > en('abubilla', .5) && pos < en('alejarse', .12)); f.classList.toggle('solo', pos > en('zonas', .1));
}

/* ---------- seis ámbitos: el ratón es la lupa. Con el dedo o el teclado, la lupa va a la escena elegida ---------- */
const AS = Ambitos.SITIOS.map(a => ({ ...a, nombre: esc(a.nombre), dice: esc(a.dice) })), HAY_RATON = matchMedia('(hover:hover)').matches;
$('#vj-ambitos').innerHTML = AS.map(a => `<button class="amb" aria-label="${a.nombre}. ${a.dice}"><span class="texto">${a.nombre}</span></button>`).join('') + AS.map(a => `<div class="letrero" style="--col:${a.color}"><b>${a.nombre}</b><i>${a.dice}</i></div>`).join('');
$('#vj-guia').textContent = t(HAY_RATON ? 'ambitosRaton' : 'ambitosTactil');
const ambs = [...ui.querySelectorAll('.amb')], letreros = [...ui.querySelectorAll('.letrero')]; let fija = -1;
ambs.forEach((b, i) => { b.onfocus = () => { if (b.matches(':focus-visible')) fija = i; }; b.onblur = () => { if (fija === i) fija = -1; }; b.onpointerup = e => { if (e.pointerType !== 'mouse') fija = fija === i ? -1 : i; }; });
oye(window, 'pointermove', e => { if (e.pointerType === 'mouse') fija = -1; });
function ambitos() {
  const listo = pos > en('alejarse', .8) && pos < en('cielo', .1); if (!listo) fija = -1;
  const q = tope(0, 1, Math.min((pos - en('alejarse', .78)) / (en('alejarse', .95) - en('alejarse', .78)), (en('cielo', .12) - pos) / (en('cielo', .12) - en('cielo', .03))));
  const raya = fija >= 0 ? Ambitos.enPantalla(fija) : HAY_RATON ? (raton.x >= 0 ? [raton.x * v.dpr, raton.y * v.dpr] : [v.cx, v.cy + 20 * v.s]) : null; Ambitos.poner(suave(q), raya);
  raiz.classList.toggle('lupa', listo && HAY_RATON); const i = listo ? Ambitos.abierta : -1; $('#vj-ambitos').classList.toggle('mira', Ambitos.L.e > .35);
  AS.forEach((_, k) => { const b = ambs[k], [x, y] = Ambitos.enPantalla(k), l = letreros[k]; b.classList.toggle('on', listo); b.tabIndex = listo ? 0 : -1; b.style.left = (x - v.cx) / v.dpr + 'px'; b.style.top = (y - v.cy) / v.dpr + 'px';
    l.classList.toggle('on', k === i); if (k === i) { l.style.left = tope(-132, 132, (Ambitos.L.cx - v.cx) / v.s) * v.s / v.dpr + 'px'; l.style.top = (Ambitos.L.cy - v.cy + 55 * v.s) / v.dpr + 'px'; } });
  const f = $('#vj-frase-ambitos'); f.classList.toggle('on', pos > en('alejarse', .3) && pos < en('cielo', .12)); f.classList.toggle('solo', pos > en('alejarse', .85)); ver('#vj-guia', listo && pos > en('alejarse', .97) && Ambitos.L.e < .1);
}

/* ---------- cifras y cierre ---------- */
function final() {
  const p = (a, fa, b, fb) => tope(0, 1, (pos - en(a, fa)) / (en(b, fb) - en(a, fa)));
  Zonas.retirar(p('cielo', .1, 'cielo', .75)); Mundo.hayAves(pos < en('abubilla', .45) || pos > en('volver', .3));   // desde que llega al encinar, solo ella
  Cifras.poner(p('anios', .04, 'anios', .97), pos > en('anios', 0) && pos < en('cierre', .5), suave(p('cierre', 0, 'cierre', .5)), pos > en('anios', .03) && pos < en('logros', 0));
  ver('#vj-t-vision', pos > en('vision', .02) && pos < en('vision', .93)); ver('#vj-t-orgullo', pos > en('vision', .42) && pos < en('vision', .93));
  ver('#vj-t-apoyo', pos > en('cierre', .52) && pos < en('volver', .72)); ver('#vj-t-sumate', pos > en('volver', .02) && pos < en('volver', .72));
}
// el pueblo del territorio se convierte en el pueblo del fondo del menú: misma iglesia, mismo sitio, mismo tamaño
const TORRE = 2 * 248 - 1320, casa = z => { const zm = 7.3 * z, sx = (TORRE - cam.x) * z; return { x: 107 - sx / zm, y: 174 - (58 - cam.y) * z / zm, z: zm }; };

const origen = [...ui.querySelectorAll('#vj-origen p')];

// cierre: mientras la cámara se aleja, el terreno se deshace en el fondo del menú; luego sigue sola hasta el encuadre del menú
function regreso() {
  Mundo.mezclar(null); if (pos <= en('cierre', .4)) return; const w = suave(tope(0, 1, (pos - en('cierre', .4)) / (en('cierre', 1) - en('cierre', .4)))), suya = { ...cam }, m = casa(cam.z);
  Object.assign(cam, m); Mundo.ir('valle'); if (w < 1) return Mundo.mezclar({ de: 'mesa', cam: suya, w });
  const e = suave(tope(0, 1, (pos - en('volver')) / (en('volver', 1) - en('volver')))), z = Math.pow(m.z, 1 - e), k = (m.z / z - 1) / (m.z - 1); cam.z = z; cam.x = mez(m.x, 240, k); cam.y = mez(m.y, 135, k);   // zoom alrededor de un punto fijo
}

// la primera frase espera en el centro; el pergamino, al subir, la lleva hasta su sitio de arriba sin tocarla
const historia = $('#vj-t-historia'); let empujada = null;
function empuja() {
  const u = v.s / 2 / v.dpr, d = Math.round(Math.min(250 * u - historia.offsetHeight / 2, pos < en('pergamino', .5) ? caida * 2 * u : 0) * 10) / 10;
  if (d !== empujada) historia.style.transform = `translateY(${empujada = d}px)`;
}

/* ---------- reloj único ---------- */
let bucle = 0, todo = false, letrero = null;   // todo: ya están todas las imágenes; hasta entonces no se pasa del menú
let cruce = 0;              // 0 valle · 0,76 pantalla llena de polvo, se cambia de escenario · 1 mesa
let pos = 0, ahora = 0, antes = 0, parado = 0, ultimo = -1;
const ver = (s, on) => $(s).classList.toggle('on', on);
function paso(ms) {
  if (Mundo.medir()) { ajustar(); medirFrase(); }
  const dt = Math.min(.05, (ms - antes) / 1000 || 0); antes = ms; if (!quieto) ahora += dt;
  const bajado = rodado(), meta = tope(0, todo ? total : en('acercarse', .45), bajado - sobra); pos += (meta - pos) * (quieto ? 1 : 1 - Math.exp(-dt * RITMO.suavidad)); if (Math.abs(meta - pos) < .3) pos = meta;
  cruce = tope(0, 1, (pos - en('tractor', .02)) / (en('tractor', .97) - en('tractor', .02))); if (quieto) cruce = cruce < .5 ? 0 : 1;
  const mesa = cruce >= Polvo.LLENO, claves = mesa ? clavesMesa : clavesValle, lista = cruce > .9; Mundo.ir(mesa ? 'mesa' : 'valle'); Polvo.poner(cruce);
  let i = claves.findIndex(k => k.p > pos); if (i < 0) i = claves.length; const a = claves[Math.max(0, i - 1)], b = claves[Math.min(claves.length - 1, i)];
  const e = b.p > a.p ? suave((pos - a.p) / (b.p - a.p)) : 0; cam.x = mez(a.x, b.x, e); cam.y = mez(a.y, b.y, e); cam.z = a.z * Math.pow(b.z / a.z, e);
  retornos(dt); zonas(); ambitos(); final(); if (mesa) sigue();
  regreso();
  Mundo.dibujar(dt); menu(dt); retos(dt);
  if (!explorable() && PG.sobre) elegir(null); $('#vj-comarcas').hidden = !explorable();
  ver('#vj-t-historia', pos > en('acercarse', .55) && pos < en('bajar', .05)); empuja(); ver('#vj-t-retos', pos > en('bajar', .6) && pos < en('salida', .3) && cruce < .3);
  const hablan = pos < en('nacio', .06);
  origen.forEach((p, k) => p.classList.toggle('on', lista && hablan && pos > en(['problema', 'comprendieron', 'conectar'][k], .02)));
  Mesa.animo = pos > en('nacio', .1) ? 3 : 2; ver('#vj-nacio', lista && pos > en('nacio', .12) && pos < en('nacio', .96));
  parado = bajado === ultimo ? parado + dt : 0; ultimo = bajado;
  const arriba = pos < ORILLA.principio, elige = botones.some(b => b.classList.contains('abre')); $('#vj-vista').classList.toggle('activa', elige); const pone = arriba ? 'baja' : 'sigue'; if (pone !== letrero) $('#vj-aviso').textContent = t(letrero = pone);
  $('#vj-aviso').classList.toggle('viaje', !arriba);
  ver('#vj-aviso', (arriba && menuListo() && (sobra < 4 || bajado > sobra - 4)) || (parado > RITMO.aviso && pos < en('volver', .7) && !PG.sobre && !elige && !zonaViva && Ambitos.abierta < 0)); ver('#vj-saltar', !puesto);
  bucle = requestAnimationFrame(paso);
}
// «instant»: la app tiene el scroll suave puesto en toda la página, y aquí recorrería el viaje entero hacia atrás
$('#vj-saltar').onclick = () => { pos = 0; window.scrollTo({ top: window.scrollY - rodado(), behavior: 'instant' }); };

/* ---------- encender y apagar ---------- */
const parar = () => { cancelAnimationFrame(bucle); bucle = 0; }, seguir = () => { if (!bucle && !document.hidden && !corte.signal.aborted) bucle = requestAnimationFrame(paso); };
let listo = false;
oye(document, 'visibilitychange', () => { if (document.hidden) parar(); else if (listo) seguir(); });   // con la pestaña oculta no trabaja
const mide = new ResizeObserver(ajustar); mide.observe(capaMenu); ajustar();
Promise.all([Mundo.cargarFondo(), document.fonts.load(`20px ${familia.split(',')[0]}`).catch(() => {})]).then(() => {
  if (corte.signal.aborted) return; listo = true; medirFrase(); seguir(); alEstarListo();
  return Mundo.cargarResto().then(() => { todo = true; const meta = tope(0, total, rodado() - sobra); if (meta - pos > 3000) { pos = meta; puesto = 0; } });   // si se vuelve a mitad del viaje, se sigue desde ahí
}).catch(e => { if (corte.signal.aborted) return; console.error(e); alEstarListo(); });
return () => {
  parar(); corte.abort(); mide.disconnect(); raiz.classList.remove('lupa'); raiz.style.cursor = '';
  capaMenu.inert = false; capaMenu.removeAttribute('data-apagado'); for (const e of [capaMenu, tablon, ...apagan, ...bolas]) if (e) for (const k of ['top', 'visibility', 'opacity', 'transform']) e.style[k] = '';
};
}
