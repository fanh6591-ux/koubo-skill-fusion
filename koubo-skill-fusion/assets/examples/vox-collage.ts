import { Gfx, PENCIL, rng, type Ctx, type Env, type P } from "./core";
import type { Film } from "./film";
import { circ, jig, outBack, outCubic, piece, prog, rect, setFrame, tag } from "./papercraft-kit";

// 开场 · Vox-style paper collage for 0:00–0:13.55 of the 预测性维护 talk.
// Original for this script: a ransom-note series title, a torn red slab for 预测性维护, three
// rubber stamps on 哒哒哒, a cut-out gear for 工业场景, giant newsprint-halftone ROI with a torn
// arrow, and three pinned tags for 成本 / 优先级 / 确定性. Newsprint ground, black/red/mustard,
// stop-motion on twos. The bottom 190 px stay clear for captions added at assembly.

const FPS = 30, DUR = 407, W = 1080, H = 1440;
const RED = "#c8443a", BLACK = "#1d1b19", PAPER = "#efe8da", MUSTARD = "#e3b247";

const T = { strip: 0.3, title: 0.6, slab: 2.0, slabChars: 2.3, stamps: [4.9, 5.25, 5.6], gear: 6.7, roi: 8.0, arrow: 8.9, high: 9.4, tags: [10.0, 10.9, 12.0] };

const halftoneFill = (env: Env, ctx: Ctx, color: string, cell = 11) => {
  const key = `vox:ht:${color}:${cell}:${env.scale}`;
  let t = env.cache.get(key) as { canvas: unknown } | undefined;
  if (!t) {
    const s = Math.round(cell * env.scale), L = env.canvas(s, s), c = L.ctx;
    c.fillStyle = color; c.beginPath(); c.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2); c.fill();
    t = { canvas: L.canvas }; env.cache.set(key, t);
  }
  return ctx.createPattern(t.canvas as CanvasImageSource, "repeat")!;
};

const newsprint = (g: Gfx, env: Env) => {
  const c = g.cur; c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  // faint columns of "newspaper" grey lines, torn sheets layered
  piece(g, { shape: rect(0, 0, 560, 820), color: "#e4dccb", seed: 901, torn: 7, lift: 0.08 }, { x: 560, y: 380, r: 0.03 });
  piece(g, { shape: rect(0, 0, 520, 640), color: "#e9e2d3", seed: 902, torn: 6, lift: 0.08 }, { x: -40, y: 620, r: -0.04 });
  const r = rng(903); c.fillStyle = "#c9bfac";
  for (let col = 0; col < 3; col++) for (let i = 0; i < 26; i++) { const w = 120 + r() * 40; c.globalAlpha = 0.5; c.fillRect(600 + col * 160, 430 + i * 26, w, 5); }
  c.globalAlpha = 1;
  void env;
};

// one character on its own scrap of paper, ransom-note style
const SCRAPS = [[BLACK, "#f6f1e6"], ["#f6f1e6", BLACK], [RED, "#fff6ea"], [MUSTARD, BLACK], ["#ffffff", RED]];
const FONTS = [`900 {s}px "Songti SC",serif`, `800 {s}px "PingFang SC",sans-serif`, `700 {s}px "Kaiti SC",serif`, `900 {s}px "PingFang SC",sans-serif`];
const scrapChar = (g: Gfx, ch: string, x: number, y: number, size: number, seed: number, p: number) => {
  if (p <= 0) return;
  const r = rng(seed), [bg, fg] = SCRAPS[Math.floor(r() * SCRAPS.length)], font = FONTS[Math.floor(r() * FONTS.length)].replace("{s}", String(Math.round(size * (0.85 + r() * 0.3))));
  const w = size * (ch.match(/[A-Za-z]/) ? 0.75 : 1.05), h = size * 1.15, rot = (r() - 0.5) * 0.22, e = outBack(p), j = jig(seed);
  piece(g, { shape: rect(-w / 2, -h / 2, w, h), color: bg, seed, torn: 2.5, lift: 0.25 + (1 - p) * 1.2, fibre: 0 }, { x: x + j.x, y: y + j.y - (1 - e) * 60, r: rot, s: 0.6 + 0.4 * e });
  const c = g.cur; c.save(); c.translate(x + j.x, y + j.y - (1 - e) * 60); c.rotate(rot); c.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e);
  c.fillStyle = fg; c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, 0, size * 0.04); c.restore();
};

const stamp = (g: Gfx, text: string, x: number, y: number, r0: number, t: number, at: number, size = 120) => {
  if (t < at) return;
  const p = prog(t, at, 0.18), s = 1 + (1 - outCubic(p)) * 0.9, c = g.cur;
  c.save(); c.globalAlpha = 0.9 * Math.min(1, p * 3); c.translate(x, y); c.rotate(r0); c.scale(s, s);
  c.strokeStyle = RED; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, size / 2, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 3; c.beginPath(); c.arc(0, 0, size / 2 - 12, 0, Math.PI * 2); c.stroke();
  c.fillStyle = RED; c.font = `900 ${size * 0.5}px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 0, 4); c.restore();
};

const gearShape = (teeth: number, r1: number, r2: number): P[] => {
  const pts: P[] = [];
  for (let i = 0; i < teeth * 4; i++) { const a = (i / (teeth * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r2 : r1; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  return pts;
};

const draw = (ctx: Ctx, frame: number, env: Env) => {
  setFrame(frame);
  const g = new Gfx(ctx, env, 0, PENCIL);
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  const t = (Math.floor(frame / 2) * 2) / FPS;
  newsprint(g, env);

  // series strip: torn black paper, then the title letter by letter
  if (t >= T.strip) {
    const e = outCubic(prog(t, T.strip, 0.35));
    piece(g, { shape: rect(0, 0, 1000, 150), color: BLACK, seed: 910, torn: 6, lift: 0.3 }, { x: 40 - (1 - e) * 1100, y: 90, r: -0.015 });
  }
  const title = "一天拆解一个AI落地场景";
  [...title].forEach((ch, i) => scrapChar(g, ch, 100 + i * 80 + (ch === "A" ? 8 : ch === "I" ? -10 : 0), 165, 68, 920 + i, prog(t, T.title + i * 0.12, 0.25)));

  // 预测性维护: a torn red slab slams down, white cut letters punched onto it
  if (t >= T.slab) {
    const d = outBack(prog(t, T.slab, 0.3));
    piece(g, { shape: rect(0, 0, 960, 250), color: RED, seed: 940, torn: 9, lift: 0.4 + (1 - d) }, { x: 60, y: 300 - (1 - d) * 300, r: 0.02 });
    [..."预测性维护"].forEach((ch, i) => {
      const p = prog(t, T.slabChars + i * 0.22, 0.2); if (p <= 0) return;
      const s = 1 + (1 - outCubic(p)) * 0.6, c = g.cur, x = 165 + i * 188, y = 430;
      piece(g, { shape: rect(-80, -84, 160, 168), color: "#fff6ea", seed: 950 + i, torn: 3, lift: 0.3, fibre: 0 }, { x, y, r: (i % 2 ? 0.04 : -0.05), s });
      c.save(); c.translate(x, y); c.rotate(i % 2 ? 0.04 : -0.05); c.scale(s, s); c.fillStyle = RED; c.font = `900 130px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, 0, 6); c.restore();
    });
  }

  // 哒哒哒: three stamps on the beat
  T.stamps.forEach((at, i) => stamp(g, "哒", 250 + i * 290, 660, (i - 1) * 0.15, t, at, 130));

  // 工业场景: a cut-out gear slides in from the left
  if (t >= T.gear) {
    const e = outCubic(prog(t, T.gear, 0.5)), spin = Math.floor((t - T.gear) * 6) * 0.08;
    const x = 240 - (1 - e) * 500, y = 900;
    piece(g, { shape: gearShape(10, 120, 150), color: "#5a6470", seed: 960, torn: 2, lift: 0.4 }, { x, y, r: spin });
    piece(g, { shape: circ(0, 0, 55, 30), color: PAPER, seed: 961, torn: 2, lift: 0.1, fibre: 0 }, { x, y, r: spin });
    if (t > T.gear + 0.6) tag(g, "工业场景", x, y + 175, -0.05, 962, { size: 46 });
  }

  // ROI: giant newsprint-halftone letters, then a torn red arrow up and 极高
  if (t >= T.roi) {
    const p = prog(t, T.roi, 0.22), s = 1 + (1 - outCubic(p)) * 0.5, c = g.cur;
    piece(g, { shape: rect(-270, -140, 540, 280), color: "#f8f4ea", seed: 970, torn: 6, lift: 0.4 }, { x: 620, y: 900, r: -0.03, s });
    c.save(); c.translate(620, 905); c.rotate(-0.03); c.scale(s, s); c.font = `900 220px "PingFang SC",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = halftoneFill(env, c, BLACK, 9); c.fillText("ROI", 0, 0); c.lineWidth = 4; c.strokeStyle = BLACK; c.strokeText("ROI", 0, 0); c.restore();
  }
  if (t >= T.arrow) {
    const e = outBack(prog(t, T.arrow, 0.35));
    const arrow: P[] = [[-40, 120], [-40, -20], [-90, -20], [0, -130], [90, -20], [40, -20], [40, 120]];
    piece(g, { shape: arrow, color: RED, seed: 980, torn: 4, lift: 0.5 }, { x: 975, y: 800 + (1 - e) * 120, r: 0.08, sy: Math.max(0.05, e) });
  }
  if (t >= T.high) tag(g, "极高", 965, 990, 0.06, 981, { color: MUSTARD, size: 56 });

  // 成本 / 优先级 / 确定性: pinned tags, each checked by a stamp
  ["成本", "优先级", "确定性"].forEach((w, i) => {
    const at = T.tags[i]; if (t < at) return;
    const d = outBack(prog(t, at, 0.3)), x = 190 + i * 350, y = 1215;
    tag(g, w, x, y - (1 - d) * 80, (i - 1) * 0.05, 990 + i, { size: 52 });
    piece(g, { shape: circ(0, 0, 12, 16), color: RED, seed: 995 + i, lift: 0.3, fibre: 0 }, { x, y: y - 50 - (1 - d) * 80 });
    stamp(g, "✓", x + 110, y - 20, 0.1, t, at + 0.4, 74);
  });

  g.paper("paper", 0.25);
};

export const vox: Film = {
  meta: { title: "开场 · Vox paper collage", W, H, fps: FPS, bpm: 60, durationFrames: DUR },
  assets: { images: {} },
  shots: [{ id: "one", start: 0, end: DUR, draw }],
};
