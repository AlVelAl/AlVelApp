import type { MapAvatar } from "@/lib/data-mapa";
import * as cerca from "./cerca";

/**
 * La vida del mapa: rebaños con su pastor y su perro, tractores, coches por
 * las carreteras, gente en los pueblos, socios con su avatar, cabras montesas,
 * águilas, bandadas de pájaros, abejas y humo de las chimeneas.
 * Todo se pinta en un <canvas> del tamaño de la pantalla, con el mismo encuadre
 * que el mapa; los animales se mueven unas 12 veces por segundo.
 */

export type LifeInput = {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  /** Encuadre actual del mapa (escala y desplazamiento en pantalla). */
  getView: () => { s: number; x: number; y: number };
  /** Píxeles del mapa por km dividido entre 13,5 (para que las distancias cuadren). */
  scale: number;
  towns: { name: string; x: number; y: number; size: number }[];
  roads: { x: number; y: number }[][];
  avatars: MapAvatar[];
  bees: { x: number; y: number }[];
  animate: boolean;
};

export type LifeHandle = {
  stop: () => void;
  setRunning: (on: boolean) => void;
  hitAvatar: (x: number, y: number, r: number) => MapAvatar | null;
  avatarPos: (id: string) => { x: number; y: number } | null;
};

const SPRITES = [
  "oveja", "oveja2", "perro", "pastor", "persona1", "persona2", "persona3", "coche", "coche2", "furgoneta",
  "tractor", "cabra", "pajaro", "aguila", "abeja", "humo",
] as const;
type SpriteName = (typeof SPRITES)[number];

type Mask = { w: number; h: number; k: number; data: Uint8ClampedArray };
type Walker = {
  sprite: SpriteName | string; x: number; y: number; tx: number; ty: number; speed: number;
  hx: number; hy: number; radius: number; mask: Mask | null; frame: number; flip: boolean; wait: number;
  avatar?: MapAvatar;
};

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(im);
    im.src = src;
  });
}

async function loadMask(src: string, w: number): Promise<Mask | null> {
  const im = await loadImg(src);
  if (!im.width) return null;
  const k = w / im.width;
  const c = document.createElement("canvas");
  c.width = im.width;
  c.height = im.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(im, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, k, data: ctx.getImageData(0, 0, c.width, c.height).data };
}

function inMask(m: Mask | null, x: number, y: number) {
  if (!m) return true;
  const cx = Math.floor(x / m.k), cy = Math.floor(y / m.k);
  if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h) return false;
  return m.data[(cy * m.w + cx) * 4 + 3] > 128;
}

function samplePoint(m: Mask | null, r: () => number, w: number, h: number, near?: { x: number; y: number; d: number }) {
  for (let i = 0; i < 400; i++) {
    const x = near ? near.x + (r() - 0.5) * 2 * near.d : r() * w;
    const y = near ? near.y + (r() - 0.5) * 2 * near.d : r() * h;
    if (inMask(m, x, y)) return { x, y };
  }
  return null;
}

export function startLife(input: LifeInput): LifeHandle {
  const { canvas, width: W, height: H } = input;
  const R = input.scale;
  const ctx = canvas.getContext("2d")!;
  let running = input.animate;
  let stopped = false;
  let raf = 0;
  const r = rand(20261210);
  const img: Record<string, HTMLImageElement> = {};
  const walkers: Walker[] = [];
  const flocks: { cx: number; cy: number; tx: number; ty: number; sheep: { dx: number; dy: number; s: SpriteName; f: number; flip: boolean }[]; mask: Mask | null; shepherd: Walker; dog: Walker }[] = [];
  const cars: { road: { x: number; y: number }[]; len: number[]; total: number; d: number; dir: number; speed: number; sprite: SpriteName }[] = [];
  const tractors: { x0: number; y0: number; x1: number; y1: number; t: number; dir: number; dust: { x: number; y: number; a: number }[] }[] = [];
  const eagles: { cx: number; cy: number; rad: number; a: number; speed: number }[] = [];
  const birds: { x: number; y: number; vx: number; vy: number; n: number }[] = [];
  const smoke: { x: number; y: number; puffs: { y: number; a: number; dx: number }[] }[] = [];
  let tick = 0;
  let lastVis: ReturnType<typeof cerca.drawGround> = [];
  cerca.setTowns(input.towns);
  cerca.setOnData(() => { lastKey = ""; });

  const setup = async () => {
    const [natural, agricola, economica] = await Promise.all([
      loadMask("/art/mapa/zona-natural.png", W),
      loadMask("/art/mapa/zona-agricola.png", W),
      loadMask("/art/mapa/zona-economica.png", W),
    ]);
    await Promise.all([
      ...SPRITES.map(async (s) => (img[s] = await loadImg(`/art/mapa/vida/${s}.png`))),
      ...[...new Set(input.avatars.map((a) => a.avatar))].map(async (a) => (img[`av-${a}`] = await loadImg(`/art/mapa/avatares/${a}.png`))),
    ]);
    await cerca.ready();
    if (stopped) return;

    // Rebaños en la zona agrícola (pastos y rastrojos)
    for (let i = 0; i < 80; i++) {
      const m = agricola; // solo en pastos y rastrojos, nunca en el monte
      const p = samplePoint(m, r, W, H);
      if (!p) continue;
      const n = 4 + Math.floor(r() * 5);
      const sheep = Array.from({ length: n }, () => ({
        dx: (r() - 0.5) * 26, dy: (r() - 0.5) * 12, s: (r() < 0.7 ? "oveja" : "oveja2") as SpriteName, f: Math.floor(r() * 2), flip: r() < 0.5,
      }));
      const mk = (s: SpriteName): Walker => ({ sprite: s, x: p.x, y: p.y, tx: p.x, ty: p.y, speed: 1.2, hx: p.x, hy: p.y, radius: 0, mask: m, frame: 0, flip: false, wait: 0 });
      flocks.push({ cx: p.x, cy: p.y, tx: p.x, ty: p.y, sheep, mask: m, shepherd: mk("pastor"), dog: mk("perro") });
    }
    // Tractores trabajando en la zona agrícola
    for (let i = 0; i < 200; i++) {
      const p = samplePoint(agricola, r, W, H);
      if (!p) continue;
      const ang = (r() - 0.5) * 0.6; // a lo largo de un surco
      const L = (10 + r() * 10) * R;
      tractors.push({ x0: p.x, y0: p.y, x1: p.x + L, y1: p.y + L * ang, t: r(), dir: 1, dust: [] });
    }
    // Coches y furgonetas por las carreteras
    for (const road of input.roads) {
      if (road.length < 2) continue;
      const len: number[] = [0];
      for (let j = 1; j < road.length; j++) len.push(len[j - 1] + Math.hypot(road[j].x - road[j - 1].x, road[j].y - road[j - 1].y));
      const total = len[len.length - 1];
      const n = Math.max(1, Math.round(total / (45 * R)));
      for (let j = 0; j < n; j++) {
        const kinds: SpriteName[] = ["coche", "coche2", "furgoneta", "coche2"];
        cars.push({ road, len, total, d: r() * total, dir: r() < 0.5 ? 1 : -1, speed: (7 + r() * 6) * R * 0.6, sprite: kinds[Math.floor(r() * kinds.length)] });
      }
    }
    // Gente paseando por los pueblos
    const people: SpriteName[] = ["persona1", "persona2", "persona3"];
    for (const tw of input.towns) {
      const n = tw.size === 3 ? 14 : tw.size === 2 ? 8 : 3;
      for (let j = 0; j < n; j++) {
        const rad = (tw.size * 6 + 4) * R * 0.8;
        walkers.push({ sprite: people[Math.floor(r() * 3)], x: tw.x + (r() - 0.5) * rad, y: tw.y + (r() - 0.5) * rad * 0.6, tx: tw.x, ty: tw.y, speed: 1.6, hx: tw.x, hy: tw.y, radius: rad, mask: null, frame: 0, flip: false, wait: r() * 20 });
      }
      const nh = tw.size === 3 ? 3 : tw.size === 2 ? 2 : r() < 0.5 ? 1 : 0;
      for (let j = 0; j < nh; j++) smoke.push({ x: tw.x + (r() - 0.5) * 14 * R, y: tw.y - 4 + (r() - 0.5) * 6 * R, puffs: [] });
    }
    // Socios con su avatar, cerca de su municipio
    for (const a of input.avatars) {
      walkers.push({ sprite: `av-${a.avatar}`, x: a.x, y: a.y, tx: a.x, ty: a.y, speed: 1.4, hx: a.x, hy: a.y, radius: 9 * R, mask: null, frame: 0, flip: false, wait: r() * 10, avatar: a });
    }
    // Cabras montesas en la zona natural
    for (let i = 0; i < 220; i++) {
      const p = samplePoint(natural, r, W, H);
      if (p) walkers.push({ sprite: "cabra", x: p.x, y: p.y, tx: p.x, ty: p.y, speed: 1.0, hx: p.x, hy: p.y, radius: 10 * R, mask: natural, frame: 0, flip: false, wait: r() * 30 });
    }
    // Gente trabajando en el campo
    for (let i = 0; i < 260; i++) {
      const p = samplePoint(agricola, r, W, H);
      if (p) walkers.push({ sprite: people[Math.floor(r() * 3)], x: p.x, y: p.y, tx: p.x, ty: p.y, speed: 1.0, hx: p.x, hy: p.y, radius: 4 * R, mask: agricola, frame: 0, flip: false, wait: r() * 40 });
    }
    void economica;
    // Águilas sobre las sierras
    for (let i = 0; i < 40; i++) {
      const p = samplePoint(natural, r, W, H);
      if (p) eagles.push({ cx: p.x, cy: p.y - 40 * R, rad: (14 + r() * 16) * R, a: r() * 6.28, speed: 0.04 + r() * 0.03 });
    }
    // Bandadas que cruzan el cielo
    for (let i = 0; i < 30; i++) birds.push({ x: r() * W, y: 40 + r() * (H - 120), vx: 3 + r() * 3, vy: (r() - 0.5) * 0.6, n: 4 + Math.floor(r() * 4) });
    ready = true;
    lastKey = "";
  };

  const step = () => {
    tick++;
    if (input.getView().s >= cerca.DETAIL_S) cerca.stepLife(lastVis, r);
    // rebaños: el grupo se mueve despacio; cada oveja se recoloca a ratos
    for (const f of flocks) {
      const d = Math.hypot(f.tx - f.cx, f.ty - f.cy);
      if (d < 1) {
        const p = samplePoint(f.mask, r, W, H, { x: f.cx, y: f.cy, d: 30 * R });
        if (p) { f.tx = p.x; f.ty = p.y; }
      } else {
        f.cx += ((f.tx - f.cx) / d) * 0.35;
        f.cy += ((f.ty - f.cy) / d) * 0.35;
      }
      for (const s of f.sheep) {
        if (r() < 0.08) s.f = 1 - s.f;
        if (r() < 0.02) { s.dx += (r() - 0.5) * 2; s.dy += (r() - 0.5) * 1; s.dx = Math.max(-16, Math.min(16, s.dx)); s.dy = Math.max(-8, Math.min(8, s.dy)); }
        if (r() < 0.01) s.flip = !s.flip;
      }
      moveWalker(f.shepherd, f.cx - 18, f.cy + 3);
      moveWalker(f.dog, f.cx + 18 + Math.sin(tick / 9) * 6, f.cy + Math.cos(tick / 7) * 5, 2.6);
    }
    for (const w of walkers) {
      if (w.wait > 0) { w.wait--; continue; }
      const d = Math.hypot(w.tx - w.x, w.ty - w.y);
      if (d < 1) {
        const p = samplePoint(w.mask, r, W, H, { x: w.hx, y: w.hy, d: w.radius });
        if (p) { w.tx = p.x; w.ty = p.y; }
        w.wait = Math.floor(r() * 25);
      } else {
        moveWalker(w, w.tx, w.ty);
      }
    }
    for (const c of cars) {
      c.d += c.dir * c.speed * 0.08;
      if (c.d < 0 || c.d > c.total) { c.dir *= -1; c.d = Math.max(0, Math.min(c.total, c.d)); }
    }
    for (const t of tractors) {
      t.t += t.dir * 0.006;
      if (t.t > 1 || t.t < 0) { t.dir *= -1; t.t = Math.max(0, Math.min(1, t.t)); }
      if (tick % 3 === 0) {
        const x = t.x0 + (t.x1 - t.x0) * t.t, y = t.y0 + (t.y1 - t.y0) * t.t;
        t.dust.push({ x: x - t.dir * 4, y: y - 1, a: 1 });
      }
      for (const p of t.dust) { p.a -= 0.08; p.y -= 0.2; }
      t.dust = t.dust.filter((p) => p.a > 0);
    }
    for (const e of eagles) e.a += e.speed;
    for (const b of birds) {
      b.x += b.vx * 0.3 * R; b.y += b.vy * 0.3 * R;
      if (b.x > W + 30) { b.x = -30; b.y = 40 + r() * (H - 120); }
    }
    for (const s of smoke) {
      if (tick % 6 === 0) s.puffs.push({ y: 0, a: 0.8, dx: 0 });
      for (const p of s.puffs) { p.y -= 0.5; p.a -= 0.035; p.dx += 0.12; }
      s.puffs = s.puffs.filter((p) => p.a > 0);
    }
  };

  const moveWalker = (w: Walker, tx: number, ty: number, speed = w.speed) => {
    const d = Math.hypot(tx - w.x, ty - w.y);
    if (d < 0.5) return;
    const v = Math.min(d, speed * 0.35);
    const nx = w.x + ((tx - w.x) / d) * v, ny = w.y + ((ty - w.y) / d) * v;
    if (inMask(w.mask, nx, ny) || !w.mask) { w.x = nx; w.y = ny; } else { w.tx = w.x; w.ty = w.y; }
    w.flip = tx < w.x;
    if (tick % 3 === 0) w.frame = 1 - w.frame;
  };

  const spr = (name: string, x: number, y: number, frame = 0, flip = false, alpha = 1) => {
    const im = img[name];
    if (!im || !im.width) return;
    const frames = name.startsWith("av-") ? 1 : 2;
    const fw = im.width / frames;
    const dx = Math.round(x - fw / 2), dy = Math.round(y - im.height);
    ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(dx + fw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(im, frame * fw, 0, fw, im.height, 0, 0, fw, im.height);
      ctx.restore();
    } else {
      ctx.drawImage(im, frame * fw, 0, fw, im.height, dx, dy, fw, im.height);
    }
    ctx.globalAlpha = 1;
  };

  const carPos = (c: (typeof cars)[number]) => {
    let j = 1;
    while (j < c.len.length - 1 && c.len[j] < c.d) j++;
    const a = c.road[j - 1], b = c.road[j];
    const seg = c.len[j] - c.len[j - 1] || 1;
    const f = (c.d - c.len[j - 1]) / seg;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, flip: (b.x - a.x) * c.dir < 0 };
  };

  let lastKey = "";
  const draw = () => {
    const v = input.getView();
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.round(canvas.clientWidth * dpr), ch = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.x, dpr * v.y);
    ctx.imageSmoothingEnabled = false;
    // solo lo que se ve (con margen)
    const vx0 = -v.x / v.s - 40, vy0 = -v.y / v.s - 40;
    const vx1 = vx0 + canvas.clientWidth / v.s + 80, vy1 = vy0 + canvas.clientHeight / v.s + 80;
    const seen = (x: number, y: number) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    if (v.s >= cerca.DETAIL_S) {
      drawNear(v, seen);
      return;
    }
    // de atrás hacia delante (por la y) para que se tapen bien
    const list: { y: number; fn: () => void }[] = [];
    for (const f of flocks) {
      if (!seen(f.cx, f.cy)) continue;
      for (const s of f.sheep) {
        const x = f.cx + s.dx, y = f.cy + s.dy;
        list.push({ y, fn: () => spr(s.s, x, y, s.f, s.flip) });
      }
      for (const w of [f.shepherd, f.dog]) list.push({ y: w.y, fn: () => spr(w.sprite, w.x, w.y, w.frame, w.flip) });
    }
    for (const w of walkers) {
      if (!seen(w.x, w.y)) continue;
      list.push({ y: w.y, fn: () => spr(w.sprite, w.x, w.y, w.avatar ? 0 : w.frame, w.flip) });
    }
    for (const c of cars) {
      const p = carPos(c);
      if (!seen(p.x, p.y)) continue;
      list.push({ y: p.y, fn: () => spr(c.sprite, p.x, p.y + 1, 0, p.flip) });
    }
    for (const t of tractors) {
      const x = t.x0 + (t.x1 - t.x0) * t.t, y = t.y0 + (t.y1 - t.y0) * t.t;
      list.push({ y, fn: () => {
        for (const p of t.dust) { ctx.fillStyle = `rgba(205,180,135,${p.a * 0.7})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
        spr("tractor", x, y, Math.floor(tick / 2) % 2, t.dir < 0);
      } });
    }
    list.sort((a, b) => a.y - b.y);
    for (const it of list) it.fn();
    // humo de las chimeneas
    for (const s of smoke) for (const p of s.puffs) {
      ctx.fillStyle = `rgba(240,238,232,${p.a})`;
      ctx.fillRect(Math.round(s.x + Math.sin(p.dx) * 2), Math.round(s.y + p.y), 2, 2);
    }
    // abejas alrededor de las fincas con colmenas
    ctx.fillStyle = "#F2C94C";
    input.bees.forEach((b, i) => {
      for (let k = 0; k < 3; k++) {
        const a = tick * 0.35 + k * 2.1 + i;
        ctx.fillRect(Math.round(b.x + Math.cos(a) * 5), Math.round(b.y - 6 + Math.sin(a * 1.3) * 3), 1, 1);
      }
    });
    // pájaros y águilas por encima de todo
    for (const b of birds) for (let k = 0; k < b.n; k++) {
      spr("pajaro", b.x - k * 7 - (k % 2) * 3, b.y + (k % 3) * 4 - k, Math.floor(tick / 3 + k) % 2);
    }
    for (const e of eagles) {
      const x = e.cx + Math.cos(e.a) * e.rad, y = e.cy + Math.sin(e.a) * e.rad * 0.5;
      ctx.fillStyle = "rgba(30,40,20,0.18)";
      ctx.fillRect(Math.round(x - 2), Math.round(y + 40), 5, 1);
      spr("aguila", x, y, Math.floor(tick / 4) % 2, Math.sin(e.a) > 0);
    }
  };

  // ---------- de cerca: terreno pintado aquí y vida con los sprites grandes ----------
  const drawNear = (v: { s: number; x: number; y: number }, seen: (x: number, y: number) => boolean) => {
    lastVis = cerca.drawGround(ctx, v, canvas.clientWidth, canvas.clientHeight);
    const list: { y: number; fn: (c: CanvasRenderingContext2D) => void }[] = [];
    cerca.lifeSprites(lastVis, list);
    for (const w of walkers) {
      if (!w.avatar || !seen(w.x, w.y)) continue;
      list.push({ y: w.y, fn: () => {
        const im = img[w.sprite];
        if (!im || !im.width) return;
        const k = 3 / cerca.D; // los avatares, más grandes para que no se pierdan
        const dw = im.width * k, dh = im.height * k;
        ctx.drawImage(im, w.x - dw / 2, w.y - dh, dw, dh);
      } });
    }
    list.sort((a, b) => a.y - b.y);
    for (const it of list) it.fn(ctx);
    for (const e of eagles) {
      const x = e.cx + Math.cos(e.a) * e.rad, y = e.cy + Math.sin(e.a) * e.rad * 0.5;
      if (!seen(x, y)) continue;
      cerca.drawSprite(ctx, "aguila", x, y, Math.sin(e.a) > 0);
    }
    for (const b of birds) for (let k = 0; k < b.n; k++) {
      const x = b.x - k * 2, y = b.y + (k % 3) * 1.2 - k * 0.3;
      if (seen(x, y)) cerca.drawSprite(ctx, `pajaro${Math.floor(tick / 3 + k) % 2}`, x, y);
    }
  };

  let last = 0;
  let ready = false;
  const loop = () => {
    raf = requestAnimationFrame((now) => {
      if (stopped) return;
      let dirty = false;
      if (running && ready && now - last > 80 && !document.hidden) {
        last = now;
        step();
        dirty = true;
      }
      const v = input.getView();
      if (ready && v.s >= cerca.DETAIL_S && cerca.pump(v, canvas.clientWidth, canvas.clientHeight)) dirty = true;
      const key = `${v.s}|${v.x}|${v.y}|${canvas.clientWidth}|${canvas.clientHeight}`;
      if (key !== lastKey) { lastKey = key; dirty = true; }
      if (dirty && ready) draw();
      loop();
    });
  };

  setup();
  loop();

  return {
    stop: () => { stopped = true; cancelAnimationFrame(raf); },
    setRunning: (on) => {
      running = on && input.animate;
    },
    hitAvatar: (x, y, rad) => {
      let best: Walker | null = null, bd = rad;
      for (const w of walkers) {
        if (!w.avatar) continue;
        const d = Math.hypot(w.x - x, w.y - 6 - y);
        if (d < bd) { bd = d; best = w; }
      }
      return best?.avatar ?? null;
    },
    avatarPos: (id) => {
      const w = walkers.find((x) => x.avatar?.id === id);
      return w ? { x: w.x, y: w.y - 12 } : null;
    },
  };
}
