import { Gfx, PENCIL, fractal, rng, type Ctx, type Env, type P } from "./core";
import type { Film } from "./film";
import { blob, bounds, clipped, fillShape, mix, resample } from "./gallery";

// 停产的代价 · paper stop-motion insert for 0:28–0:50 of the 预测性维护 talk.
// Original subject drawn for this script: a paper factory, belt, press, clock, coins, calendar,
// truck and a paper plane, each appearing on the spoken phrase it illustrates. Medium: coloured
// papers on a table, torn or scissor-cut, white core on torn edges, fibres and uneven dye, every
// piece lifted a little with a soft shadow. Animated "on twos" with a slight per-pose jiggle,
// the way hand-moved paper looks; torn outlines never change shape between frames.

const FPS = 30, DURATION = 660, W = 1080, H = 1440;
const CORE = "#fbf6ea", SHADOW = "#3a2a18", INK = "#2b2620", RED = "#c8443a";

// ---------------------------------------------------------------- timing (seconds from 0:28)
const T = {
  factory: 0.0, belt: 1.0, machine: 1.3, tagMaker: 0.8, run: 1.6, stop: 3.5,
  clock: 5.0, coins: 7.0, calendar: 10.0, truck: 12.0, stamp: 13.2,
  plane: 14.2, boxHop: 18.2, takeoff: 19.0,
};

// ---------------------------------------------------------------- small math
export type Pose = { x: number; y: number; r?: number; s?: number; sx?: number; sy?: number };
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const prog = (t: number, a: number, d: number) => clamp01((t - a) / d);
export const outBack = (x: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const outCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const circ = (cx: number, cy: number, r: number, n = 40): P[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r] as P);
export const place = (s: P[], p: Pose): P[] => {
  const c = Math.cos(p.r ?? 0), si = Math.sin(p.r ?? 0), sx = (p.s ?? 1) * (p.sx ?? 1), sy = (p.s ?? 1) * (p.sy ?? 1);
  return s.map(([x, y]) => { const a = x * sx, b = y * sy; return [p.x + a * c - b * si, p.y + a * si + b * c] as P; });
};

// ---------------------------------------------------------------- paper
const normals = (s: P[]): P[] => s.map((_, i) => { const a = s[(i - 1 + s.length) % s.length], b = s[(i + 1) % s.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
const perim = (s: P[]) => s.reduce((a, p, i) => a + Math.hypot(p[0] - s[(i + 1) % s.length][0], p[1] - s[(i + 1) % s.length][1]), 0);
// outline in LOCAL coordinates, so a torn edge keeps its shape wherever the piece moves
const edge = (s: P[], amp: number, seed: number, grow: number): P[] => {
  const n = Math.max(20, Math.round(perim(s) / 3)), r = resample([...s, s[0]], n).slice(0, -1), nr = normals(r), q = rng(seed);
  return r.map(([x, y], i) => { const d = amp > 0 ? (fractal(seed, x, y, 0.08, 0.08, 3) - 0.5) * amp * 2 + (q() - 0.5) * amp * 0.5 + grow : (q() - 0.5) * 0.6; return [x + nr[i][0] * d, y + nr[i][1] * d] as P; });
};
const cache = new Map<string, { face: P[]; core: P[] | null }>();
export type Piece = { shape: P[]; color: string; seed: number; torn?: number; lift?: number; fibre?: number; alpha?: number };
export const piece = (g: Gfx, pc: Piece, pose: Pose) => {
  const key = `${pc.seed}:${pc.torn ?? 0}:${pc.shape.length}:${pc.shape[0]}`;
  let o = cache.get(key);
  if (!o) { o = { face: edge(pc.shape, pc.torn ?? 0, pc.seed, 0), core: pc.torn ? edge(pc.shape, pc.torn, pc.seed, 1.8) : null }; cache.set(key, o); }
  const face = place(o.face, pose), lift = pc.lift ?? 0.3, a = pc.alpha ?? 1;
  // soft shadow: two offset passes, further and fainter the higher the piece is held
  fillShape(g, face.map(([x, y]) => [x + 3 + lift * 14, y + 5 + lift * 20] as P), SHADOW, 0.1 * a);
  fillShape(g, face.map(([x, y]) => [x + 1.5 + lift * 6, y + 2.5 + lift * 9] as P), SHADOW, 0.16 * a);
  if (o.core) fillShape(g, place(o.core, pose), CORE, a);
  fillShape(g, face, pc.color, a);
  if ((pc.fibre ?? 1) > 0 && a > 0.5) fibres(g, face, pc.color, pc.seed);
};
const fibres = (g: Gfx, s: P[], color: string, seed: number) => {
  const b = bounds(s), r = rng(seed * 7 + 3), c = g.cur, area = (b.x1 - b.x0) * (b.y1 - b.y0);
  clipped(g, s, () => {
    for (let i = 0; i < 3; i++) fillShape(g, blob(b.x0 + r() * (b.x1 - b.x0), b.y0 + r() * (b.y1 - b.y0), 20 + r() * 60, 14 + r() * 40, seed + i, 0.4, 12, r() * 3), r() < 0.5 ? mix(color, "#ffffff", 0.16) : mix(color, "#000000", 0.1), 0.3);
    c.lineCap = "round"; c.lineWidth = 0.8;
    const n = Math.min(70, Math.round(area / 1400));
    for (let i = 0; i < n; i++) { const x = b.x0 + r() * (b.x1 - b.x0), y = b.y0 + r() * (b.y1 - b.y0), an = r() * Math.PI, l = 3 + r() * 7; c.strokeStyle = r() < 0.6 ? mix(color, "#fff8e8", 0.45) : mix(color, "#1a0e06", 0.3); c.globalAlpha = 0.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); c.stroke(); }
    c.globalAlpha = 1;
  });
};
// a scissor-cut card with a word on it
export const tag = (g: Gfx, text: string, x: number, y: number, rot: number, seed: number, o: { color?: string; ink?: string; size?: number; a?: number } = {}) => {
  const size = o.size ?? 44, w = text.length * size + 40, h = size + 30;
  piece(g, { shape: rect(-w / 2, -h / 2, w, h), color: o.color ?? "#fffaf0", seed, lift: 0.35, alpha: o.a }, { x, y, r: rot });
  const c = g.cur; c.save(); c.globalAlpha = o.a ?? 1; c.translate(x, y); c.rotate(rot); c.fillStyle = o.ink ?? INK; c.font = `700 ${size}px "PingFang SC","Hiragino Sans GB",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 0, 2); c.restore();
};

// ---------------------------------------------------------------- stop-motion helpers
let FRAME = 0;
export const setFrame = (f: number) => { FRAME = f; };
export const jig = (seed: number, amt = 1): Pose => { const r = rng(seed * 977 + Math.floor(FRAME / 2)); return { x: (r() - 0.5) * 1.6 * amt, y: (r() - 0.5) * 1.6 * amt, r: (r() - 0.5) * 0.006 * amt }; };
// a piece "put down by hand": comes in from above, held high (big shadow), lands with a small bounce
const drop = (t: number, at: number, from = 140) => { const p = prog(t, at, 0.45); return { on: t >= at, dy: -(1 - outBack(p)) * from, lift: 0.3 + (1 - p) * 1.2 }; };
const at = (p: Pose, j: Pose): Pose => ({ ...p, x: p.x + j.x, y: p.y + j.y, r: (p.r ?? 0) + (j.r ?? 0) });

// ---------------------------------------------------------------- the set
const backdrop = (g: Gfx) => {
  const c = g.cur; c.fillStyle = "#efe3cc"; c.fillRect(0, 0, W, H);
  piece(g, { shape: rect(-40, 0, W + 80, 560), color: "#cfe0e2", seed: 11, torn: 7, lift: 0.05 }, { x: 0, y: -20 });           // pale sky paper, torn along its bottom
  piece(g, { shape: rect(-40, 0, W + 80, 520), color: "#d8b987", seed: 12, torn: 6, lift: 0.1 }, { x: 0, y: 980 });            // tan table paper
  piece(g, { shape: rect(-40, 0, W + 80, 300), color: "#c9a370", seed: 13, torn: 8, lift: 0.1 }, { x: 0, y: 1200 });
};

const FACTORY = { x: 70, y: 700 };
const factory = (g: Gfx, t: number, running: boolean) => {
  const parts: [number, () => void][] = [
    [T.factory, () => {}],
  ];
  void parts;
  const d0 = drop(t, T.factory), d1 = drop(t, T.factory + 0.25), d2 = drop(t, T.factory + 0.5), d3 = drop(t, T.factory + 0.7);
  const j = jig(21);
  if (d2.on) { // chimney behind the roof
    piece(g, { shape: rect(0, 0, 50, 170), color: "#b0574a", seed: 24, lift: d2.lift }, at({ x: FACTORY.x + 210, y: FACTORY.y - 130 + d2.dy }, j));
    piece(g, { shape: rect(-6, 0, 62, 18), color: "#8e4136", seed: 25, lift: d2.lift }, at({ x: FACTORY.x + 210, y: FACTORY.y - 136 + d2.dy }, j));
  }
  if (d0.on) piece(g, { shape: rect(0, 0, 300, 240), color: "#8fa9a3", seed: 22, lift: d0.lift }, at({ x: FACTORY.x, y: FACTORY.y + 20 + d0.dy }, j));
  if (d1.on) { // saw-tooth roof
    const roof: P[] = [[0, 60], [0, 30], [70, 0], [100, 30], [170, 0], [200, 30], [270, 0], [300, 30], [300, 60]];
    piece(g, { shape: roof, color: "#5f7e78", seed: 23, torn: 0, lift: d1.lift }, at({ x: FACTORY.x, y: FACTORY.y - 30 + d1.dy }, j));
  }
  if (d3.on) {
    for (let i = 0; i < 3; i++) piece(g, { shape: rect(0, 0, 54, 54), color: "#f6e7b8", seed: 30 + i, lift: d3.lift, fibre: 0 }, at({ x: FACTORY.x + 30 + i * 90, y: FACTORY.y + 60 + d3.dy }, jig(31 + i)));
    piece(g, { shape: rect(0, 0, 90, 110), color: "#3f4a52", seed: 34, lift: d3.lift }, at({ x: FACTORY.x + 200, y: FACTORY.y + 150 + d3.dy }, j)); // door the boxes come out of
  }
  // paper smoke: puffs rise while the line runs; when it stops, the last puffs drift off and none follow
  if (t > T.run) {
    const end = running ? t : T.stop;
    for (let k = 0; k < 6; k++) {
      const born = Math.floor((end - T.run) / 0.5) * 0.5 - k * 0.5 + T.run;
      if (born < T.run) continue;
      const age = t - born; if (age > 2.6) continue;
      const a = Math.max(0, 1 - age / 2.6);
      piece(g, { shape: circ(0, 0, 22 + age * 10, 18), color: "#fbf6ea", seed: 40 + Math.round(born * 2) % 7, torn: 4, lift: 0.6, fibre: 0, alpha: a }, { x: FACTORY.x + 235 + age * 30, y: FACTORY.y - 160 - age * 70 });
    }
  }
};

const BELT_Y = 905;
const belt = (g: Gfx, t: number, running: boolean) => {
  const d = drop(t, T.belt, 80); if (!d.on) return;
  const j = jig(51);
  piece(g, { shape: rect(0, 0, 680, 34), color: "#474d55", seed: 52, lift: d.lift }, at({ x: 370, y: BELT_Y + d.dy }, j));
  const spin = (running ? t - T.run : T.stop - T.run) * 4 * (t > T.run ? 1 : 0);
  for (let i = 0; i < 10; i++) {
    const cx = 400 + i * 70, cy = BELT_Y + 52 + d.dy;
    piece(g, { shape: circ(0, 0, 18, 24), color: "#9aa0a7", seed: 53 + i, lift: d.lift * 0.6, fibre: 0 }, at({ x: cx, y: cy }, jig(60 + i)));
    piece(g, { shape: [[-3, -16], [3, -16], [3, 0], [-3, 0]], color: "#474d55", seed: 70 + i, lift: 0, fibre: 0 }, { x: cx, y: cy, r: Math.floor(spin * 4) / 4 }); // a notch shows the roller turning
  }
};

const MACH = { x: 610, y: 745 };
const machine = (g: Gfx, t: number, running: boolean) => {
  const d = drop(t, T.machine, 120); if (!d.on) return;
  // the jolt: a short decaying shake when the line stops
  const js = t > T.stop && t < T.stop + 0.5 ? Math.sin((t - T.stop) * 60) * 9 * (1 - (t - T.stop) / 0.5) : 0;
  const j = jig(81), base = at({ x: MACH.x + js, y: MACH.y + d.dy }, j);
  piece(g, { shape: rect(0, 0, 170, 150), color: "#e3a64a", seed: 82, lift: d.lift }, base);
  const press = running && t > T.run ? Math.abs(Math.sin((t - T.run) * Math.PI * 2.2)) * 40 : 0;
  piece(g, { shape: rect(0, 0, 26, 70), color: "#7c8188", seed: 83, lift: d.lift * 0.7 }, { x: base.x + 72, y: base.y + 130 + press - 40, r: base.r });
  piece(g, { shape: rect(0, 0, 70, 16), color: "#5a5f66", seed: 84, lift: d.lift * 0.7 }, { x: base.x + 50, y: base.y + 170 + press - 40, r: base.r });
  piece(g, { shape: rect(0, 0, 110, 40), color: "#f6e7b8", seed: 85, lift: d.lift * 0.5, fibre: 0 }, { x: base.x + 30, y: base.y + 26, r: base.r });
  // the warning triangle flips up from flat when the line stops
  if (t > T.stop) {
    const f = outBack(prog(t, T.stop, 0.35));
    piece(g, { shape: [[0, -70], [62, 40], [-62, 40]], color: RED, seed: 86, lift: 0.5 }, { x: base.x + 85, y: base.y - 40, sy: Math.max(0.02, f) });
    if (f > 0.7) { const c = g.cur; c.save(); c.fillStyle = "#fff8ec"; c.font = `900 64px "PingFang SC",sans-serif`; c.textAlign = "center"; c.fillText("!", base.x + 85, base.y + 18); c.restore(); }
  }
};

// boxes come out of the factory door, ride the belt and freeze where they are when it stops
const N_BOX = 5;
const boxX = (i: number, t: number) => { const run = Math.max(0, Math.min(t, T.stop) - T.run); return 300 + run * 150 - i * 150; };
const boxes = (g: Gfx, t: number) => {
  if (t < T.run) return;
  for (let i = 0; i < N_BOX; i++) {
    let x = boxX(i, t), y = BELT_Y - 62; if (x < 300 || x > 560) { if (!(x < 300)) x = Math.min(x, 540); else continue; }
    if (i === 0 && t > T.boxHop) continue; // that one has flown off with the plane
    piece(g, { shape: rect(0, 0, 76, 62), color: "#c58f55", seed: 100 + i, lift: 0.3 }, at({ x, y }, jig(110 + i)));
    piece(g, { shape: rect(0, 0, 16, 62), color: "#ead6aa", seed: 120 + i, lift: 0.1, fibre: 0 }, at({ x: x + 30, y }, jig(110 + i)));
  }
};

const CLOCK = { x: 830, y: 300 };
const clock = (g: Gfx, t: number) => {
  const d = drop(t, T.clock, 160); if (!d.on) return;
  const p = at({ x: CLOCK.x, y: CLOCK.y + d.dy }, jig(131));
  piece(g, { shape: circ(0, 0, 150, 60), color: "#2f4858", seed: 132, lift: d.lift }, p);
  piece(g, { shape: circ(0, 0, 128, 60), color: "#fbf3e2", seed: 133, torn: 5, lift: 0.1 }, p);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; piece(g, { shape: rect(-4, -16, 8, 22), color: "#2f4858", seed: 140 + k, lift: 0, fibre: 0 }, { x: p.x + Math.sin(a) * 104, y: p.y - Math.cos(a) * 104, r: a }); }
  // waiting: the minute hand races round, the hour hand creeps; stepped like moved paper
  const w = Math.max(0, t - T.clock - 0.3), stepT = Math.floor(w * 12) / 12;
  const mn = stepT * Math.PI * 2 * 1.6, hr = stepT * Math.PI * 2 * 0.13;
  piece(g, { shape: rect(-6, -96, 12, 104), color: "#2f4858", seed: 152, lift: 0.2, fibre: 0 }, { x: p.x, y: p.y, r: mn });
  piece(g, { shape: rect(-9, -62, 18, 70), color: RED, seed: 153, lift: 0.25, fibre: 0 }, { x: p.x, y: p.y, r: hr + 0.6 });
  piece(g, { shape: circ(0, 0, 12, 16), color: "#2f4858", seed: 154, lift: 0.3, fibre: 0 }, p);
};

const PILE = { x: 200, y: 1330 };
const COIN_AT = (i: number) => (i < 8 ? T.coins + i * 0.34 : T.takeoff + 0.6 + (i - 8) * 0.55);
const coinSpot = (i: number): [number, number] => { const row = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3][i] ?? 3, col = [0, 1, 2, 3, 0, 1, 2, 0, 1, 0, 1][i] ?? 0, n = [4, 3, 2, 2][row]; return [PILE.x + (col - (n - 1) / 2) * 74, PILE.y - row * 56]; };
const coin = (g: Gfx, x: number, y: number, seed: number, lift: number, r = 0) => {
  piece(g, { shape: circ(0, 0, 36, 32), color: "#e3b247", seed, lift, fibre: 0 }, { x, y, r });
  piece(g, { shape: circ(0, 0, 25, 28), color: "#cf9a2d", seed: seed + 1, lift: 0, fibre: 0 }, { x, y, r });
  const c = g.cur; c.save(); c.translate(x, y); c.rotate(r); c.fillStyle = "#fff3d0"; c.font = `800 34px "PingFang SC",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("¥", 0, 2); c.restore();
};
const coins = (g: Gfx, t: number) => {
  for (let i = 0; i < 11; i++) {
    const t0 = COIN_AT(i); if (t < t0) continue;
    const [x, y] = coinSpot(i), p = outCubic(prog(t, t0, 0.3)), fall = (1 - p) * 520;
    coin(g, x + jig(160 + i).x, y - fall, 170 + i * 3, 0.25 + (1 - p) * 1.4, (1 - p) * 2);
  }
  if (t > T.coins + 0.9) tag(g, "成本", PILE.x + 210, PILE.y - 30, -0.06, 191, { size: 46 });
};

const CAL = { x: 245, y: 300 };
const calendar = (g: Gfx, t: number) => {
  const d = drop(t, T.calendar, 160); if (!d.on) return;
  const p = at({ x: CAL.x, y: CAL.y + d.dy, r: -0.04 }, jig(201));
  piece(g, { shape: rect(-150, -150, 300, 310), color: "#fffaf0", seed: 202, lift: d.lift }, p);
  piece(g, { shape: rect(-150, -150, 300, 70), color: RED, seed: 203, lift: 0.05 }, p);
  const c = g.cur; c.save(); c.translate(p.x, p.y); c.rotate(p.r ?? 0);
  c.fillStyle = "#fff6ea"; c.font = `800 40px "PingFang SC",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("排期", 0, -114);
  // a grid of days, and red crosses landing on them one after another
  const stamped = Math.max(0, Math.floor((t - T.calendar - 0.5) / 0.22));
  for (let k = 0; k < 15; k++) {
    const cx = -110 + (k % 5) * 55, cy = -40 + Math.floor(k / 5) * 66;
    c.fillStyle = "#e6dccb"; c.fillRect(cx - 20, cy - 22, 40, 44);
    c.fillStyle = "#6b6257"; c.font = `600 20px "PingFang SC",sans-serif`; c.fillText(String(k + 8), cx, cy);
    if (k >= 5 && k - 5 < stamped && k - 5 < 8) { c.strokeStyle = RED; c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(cx - 17, cy - 19); c.lineTo(cx + 17, cy + 19); c.moveTo(cx + 17, cy - 19); c.lineTo(cx - 17, cy + 19); c.stroke(); }
  }
  c.restore();
};

const TRUCK = { x: 600, y: 1150 };
const truck = (g: Gfx, t: number) => {
  if (t < T.truck) return;
  const p = outCubic(prog(t, T.truck, 0.8)), x = TRUCK.x + (1 - p) * 600, j = jig(221), y = TRUCK.y + (p < 1 ? Math.sin(t * 40) * 3 : 0);
  const P0 = at({ x, y }, j);
  piece(g, { shape: rect(0, 0, 230, 120), color: "#b9c0c4", seed: 222, lift: 0.3 }, P0);                        // empty bed
  piece(g, { shape: [[0, 120], [0, 40], [40, 0], [120, 0], [120, 120]], color: "#3e6e8e", seed: 223, lift: 0.3 }, { ...P0, x: P0.x + 230 });
  piece(g, { shape: rect(0, 0, 60, 46), color: "#d6ecf2", seed: 224, lift: 0.1, fibre: 0 }, { ...P0, x: P0.x + 270, y: P0.y + 18 });
  for (const wx of [50, 180, 300]) { piece(g, { shape: circ(0, 0, 32, 28), color: "#2c2f33", seed: 225 + wx, lift: 0.2, fibre: 0 }, { x: P0.x + wx, y: P0.y + 126 }); piece(g, { shape: circ(0, 0, 12, 18), color: "#9aa0a7", seed: 226 + wx, lift: 0, fibre: 0 }, { x: P0.x + wx, y: P0.y + 126 }); }
  if (t > T.truck + 0.6) tag(g, "交付", P0.x + 115, P0.y + 58, 0.03, 231, { size: 40 });
  if (t > T.stamp) { // red stamp lands on the bed, big then settles
    const s = 1 + (1 - outCubic(prog(t, T.stamp, 0.25))) * 1.2, a = prog(t, T.stamp, 0.12);
    const cx = P0.x + 175, cy = P0.y - 30, c = g.cur;
    c.save(); c.globalAlpha = 0.92 * a; c.translate(cx, cy); c.rotate(-0.18); c.scale(s, s);
    c.strokeStyle = RED; c.lineWidth = 6; c.strokeRect(-82, -38, 164, 76);
    c.fillStyle = RED; c.font = `900 52px "PingFang SC",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("延误", 0, 3); c.restore();
  }
};

// a paper plane folded together facet by facet, then a box hops in and it takes off
const PLANE = { x: 900, y: 610 };
const plane = (g: Gfx, t: number) => {
  if (t < T.plane) return;
  const fly = prog(t, T.takeoff, 2.4), e = fly * fly;
  const px = PLANE.x + e * 380, py = PLANE.y - e * 820 - Math.sin(fly * Math.PI) * 50, rot = -0.08 - e * 0.5;
  const facets: [P[], string][] = [
    [[[-150, 10], [120, 0], [-40, 60]], "#f4f1ea"],   // lower wing
    [[[-150, 10], [120, 0], [-60, -70]], "#ffffff"],  // upper wing
    [[[-150, 10], [120, 0], [-20, 24]], "#d9e6ec"],   // keel
  ];
  facets.forEach(([s, col], i) => {
    const f = outBack(prog(t, T.plane + 0.4 + i * 1.0, 0.5));
    if (f <= 0) return;
    piece(g, { shape: s, color: col, seed: 241 + i, lift: 0.4 + e * 1.5, fibre: 0 }, { x: px, y: py, r: rot, sy: Math.max(0.03, f) });
  });
  if (t > T.plane + 1.2 && fly === 0) tag(g, "空运", PLANE.x - 10, PLANE.y + 110, 0.05, 251, { size: 44, color: "#dfeff4" });
  // the last box hops off the belt into the plane
  if (t > T.boxHop) {
    const h = outCubic(prog(t, T.boxHop, 0.6)), sx = boxX(0, t), bx = sx + (PLANE.x - 40 - sx) * h, by = BELT_Y - 62 + (PLANE.y - 70 - (BELT_Y - 62)) * h - Math.sin(h * Math.PI) * 180;
    const fx = fly > 0 ? px - 40 : bx, fy = fly > 0 ? py - 70 : by;
    piece(g, { shape: rect(0, 0, 76, 62), color: "#c58f55", seed: 100, lift: 0.5 }, { x: fx, y: fy, r: fly > 0 ? rot : 0 });
  }
};

// coins shaken loose from the plane as it climbs: the extra cost of flying it
const airCost = (g: Gfx, t: number) => {
  if (t < T.takeoff + 0.4) return;
  for (let k = 0; k < 5; k++) {
    const t0 = T.takeoff + 0.4 + k * 0.38; if (t < t0) continue;
    const fly0 = prog(t0, T.takeoff, 2.4), e0 = fly0 * fly0, x0 = PLANE.x + e0 * 380 - 20, y0 = PLANE.y - e0 * 820;
    const a = t - t0, y = y0 + 900 * a * a, x = x0 - a * 60;
    if (y > H + 60) continue;
    coin(g, x, y, 300 + k * 3, 0.9, a * 5);
  }
};

// ---------------------------------------------------------------- frame
const draw = (ctx: Ctx, frame: number, env: Env) => {
  FRAME = frame;
  const g = new Gfx(ctx, env, 0, PENCIL);
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  const t = (Math.floor(frame / 2) * 2) / FPS;       // on twos
  const running = t >= T.run && t < T.stop;
  backdrop(g);
  calendar(g, t);
  clock(g, t);
  factory(g, t, running);
  boxes(g, t);
  belt(g, t, running);
  machine(g, t, running);
  if (t > T.tagMaker && t < T.stop) tag(g, "制造业", FACTORY.x + 150, FACTORY.y + 330, -0.04, 261, { size: 42 });
  if (t > T.stop + 0.2) tag(g, "停产", MACH.x + 85, MACH.y - 165, 0.06, 262, { color: RED, ink: "#fff6ea", size: 48 });
  truck(g, t);
  coins(g, t);
  plane(g, t);
  airCost(g, t);
  g.paper("paper", 0.22);
};

export const fold: Film = {
  meta: { title: "停产的代价 · paper stop-motion", W, H, fps: FPS, bpm: 60, durationFrames: DURATION },
  assets: { images: {} },
  shots: [{ id: "one", start: 0, end: DURATION, draw }],
};
