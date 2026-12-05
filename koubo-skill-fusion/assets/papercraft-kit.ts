// Paper-craft drawing kit for the anidoodle engine: torn/cut pieces with a white core, fibres,
// soft lifted shadows, word tags, on-twos jiggle and hand-placed drops. Copy into src/canvas-core/
// (new_project.sh does). Extracted from the 预测性维护 paper stop-motion insert (examples/fold-papercraft.ts).
import { Gfx, fractal, rng, type P } from "./core";
import { blob, bounds, clipped, fillShape, mix, resample } from "./gallery";

const CORE = "#fbf6ea", SHADOW = "#3a2a18", INK = "#2b2620";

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
export const drop = (t: number, at: number, from = 140) => { const p = prog(t, at, 0.45); return { on: t >= at, dy: -(1 - outBack(p)) * from, lift: 0.3 + (1 - p) * 1.2 }; };
export const at = (p: Pose, j: Pose): Pose => ({ ...p, x: p.x + j.x, y: p.y + j.y, r: (p.r ?? 0) + (j.r ?? 0) });
