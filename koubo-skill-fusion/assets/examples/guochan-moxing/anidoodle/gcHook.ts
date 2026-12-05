import { Gfx, PENCIL, rng, type Ctx, type Env, type P } from "./core";
import type { Film } from "./film";
import { circ, jig, outBack, outCubic, piece, prog, rect, setFrame, tag } from "./papercraft-kit";

// 《不要嫌弃国产模型》开场 0:00–0:10.74 · Vox 式纸拼贴（原创，代码画）。
// 口播：身边好多人嫌弃 WorkBuddy → 嫌弃是错的 → 我在做 FDE → 很多人叫我用海外模型 → 有没有想过？
// 画面：系列名剪字条 → 一张"国产"剪报（腾讯 WorkBuddy）被盖三枚"嫌弃"章 → 红叉划掉嫌弃、
// 红纸标题"别急着嫌弃国产" → FDE 工牌 → 三张"用海外模型！"纸条从右侧塞进来 → 大问号。
// 报纸底、黑/红/芥末黄，一拍二定格。底部 190 px 留给字幕。

const FPS = 30, DUR = 322, W = 1080, H = 1440;
const RED = "#c8443a", BLACK = "#1d1b19", PAPER = "#efe8da", MUSTARD = "#e3b247", BLUE = "#3d5a80";
const T = { strip: 0.2, title: 0.35, clip: 0.62, stamps: [1.2, 1.6, 2.0], cross: 2.9, slab: 3.4, fde: 5.1, notes: [6.8, 7.5, 8.2], ask: 8.95 };

const newsprint = (g: Gfx) => {
  const c = g.cur; c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  piece(g, { shape: rect(0, 0, 620, 760), color: "#e4dccb", seed: 1901, torn: 7, lift: 0.08 }, { x: 500, y: 520, r: 0.03 });
  piece(g, { shape: rect(0, 0, 520, 600), color: "#e9e2d3", seed: 1902, torn: 6, lift: 0.08 }, { x: -60, y: 700, r: -0.04 });
  const r = rng(1903); c.fillStyle = "#c9bfac";
  for (let col = 0; col < 3; col++) for (let i = 0; i < 24; i++) { c.globalAlpha = 0.45; c.fillRect(560 + col * 160, 580 + i * 26, 120 + r() * 40, 5); }
  c.globalAlpha = 1;
};

const SCRAPS = [[BLACK, "#f6f1e6"], ["#f6f1e6", BLACK], [RED, "#fff6ea"], [MUSTARD, BLACK], ["#ffffff", RED]];
const FONTS = [`900 {s}px "Songti SC",serif`, `800 {s}px "PingFang SC",sans-serif`, `700 {s}px "Kaiti SC",serif`, `900 {s}px "PingFang SC",sans-serif`];
const scrapChar = (g: Gfx, ch: string, x: number, y: number, size: number, seed: number, p: number) => {
  if (p <= 0) return;
  const r = rng(seed), [bg, fg] = SCRAPS[Math.floor(r() * SCRAPS.length)], font = FONTS[Math.floor(r() * FONTS.length)].replace("{s}", String(Math.round(size * (0.85 + r() * 0.3))));
  const w = size * (/[A-Za-z ]/.test(ch) ? 0.75 : 1.05), h = size * 1.15, rot = (r() - 0.5) * 0.22, e = outBack(p), j = jig(seed);
  piece(g, { shape: rect(-w / 2, -h / 2, w, h), color: bg, seed, torn: 2.5, lift: 0.25 + (1 - p) * 1.2, fibre: 0 }, { x: x + j.x, y: y + j.y - (1 - e) * 60, r: rot, s: 0.6 + 0.4 * e });
  const c = g.cur; c.save(); c.translate(x + j.x, y + j.y - (1 - e) * 60); c.rotate(rot); c.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e);
  c.fillStyle = fg; c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, 0, size * 0.04); c.restore();
};

// rectangular rubber stamp with a word
const stampWord = (g: Gfx, text: string, x: number, y: number, r0: number, t: number, at: number, size = 70, color = RED) => {
  if (t < at) return;
  const p = prog(t, at, 0.16), s = 1 + (1 - outCubic(p)) * 0.9, c = g.cur, w = text.length * size + 50, h = size + 40;
  c.save(); c.globalAlpha = 0.88 * Math.min(1, p * 3); c.translate(x, y); c.rotate(r0); c.scale(s, s);
  c.strokeStyle = color; c.lineWidth = 8; c.strokeRect(-w / 2, -h / 2, w, h); c.lineWidth = 3; c.strokeRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20);
  c.fillStyle = color; c.font = `900 ${size}px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 0, 4); c.restore();
};

const draw = (ctx: Ctx, frame: number, env: Env) => {
  setFrame(frame);
  const g = new Gfx(ctx, env, 0, PENCIL);
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  const t = (Math.floor(frame / 2) * 2) / FPS, c = g.cur;
  newsprint(g);

  // series strip
  if (t >= T.strip) {
    const e = outCubic(prog(t, T.strip, 0.35));
    piece(g, { shape: rect(0, 0, 760, 140), color: BLACK, seed: 1910, torn: 6, lift: 0.3 }, { x: 160 - (1 - e) * 1100, y: 70, r: -0.015 });
  }
  const xs = [235, 300, 405, 497, 589, 681];
  [..."AI行业建议"].forEach((ch, i) => scrapChar(g, ch, xs[i], 140, 72, 1920 + i, prog(t, T.title + i * 0.08, 0.22)));

  // the "国产" newspaper clipping
  if (t >= T.clip) {
    const d = outBack(prog(t, T.clip, 0.35)), y = 470 - (1 - d) * 260, j = jig(1930);
    piece(g, { shape: rect(-330, -180, 660, 360), color: "#f8f4ea", seed: 1930, torn: 7, lift: 0.35 + (1 - d) }, { x: 540 + j.x, y: y + j.y, r: -0.025 });
    c.save(); c.translate(540 + j.x, y + j.y); c.rotate(-0.025);
    c.fillStyle = BLACK; c.font = `900 150px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("国产", 0, -40);
    c.fillStyle = "#6b645a"; for (let i = 0; i < 3; i++) c.fillRect(-270, 70 + i * 26, 540 - i * 90, 8);
    c.restore();
    tag(g, "腾讯 WorkBuddy", 540 + j.x, y + 205, 0.03, 1931, { color: MUSTARD, size: 40 });
  }
  // three 嫌弃 stamps
  const sp = [[300, 360, -0.2], [760, 330, 0.16], [540, 560, -0.08]];
  T.stamps.forEach((at, i) => stampWord(g, "嫌弃", sp[i][0], sp[i][1], sp[i][2], t, at, 64));

  // each 嫌弃 stamp struck through: 嫌弃是错的
  sp.forEach(([x, y, r], i) => {
    const p = prog(t, T.cross + i * 0.15, 0.2); if (p <= 0) return;
    c.save(); c.translate(x, y); c.rotate(r - 0.18); c.strokeStyle = BLACK; c.lineWidth = 16; c.lineCap = "round";
    c.beginPath(); c.moveTo(-120, 0); c.lineTo(-120 + 240 * p, 0); c.stroke(); c.restore();
  });
  // title slab
  if (t >= T.slab) {
    const d = outBack(prog(t, T.slab, 0.3));
    piece(g, { shape: rect(0, 0, 980, 200), color: RED, seed: 1940, torn: 9, lift: 0.4 + (1 - d) }, { x: 50, y: 720 - (1 - d) * 300, r: 0.015 });
    [..."别急着嫌弃国产"].forEach((ch, i) => {
      const p = prog(t, T.slab + 0.25 + i * 0.13, 0.18); if (p <= 0) return;
      const s = 1 + (1 - outCubic(p)) * 0.6, x = 120 + i * 140, y = 822, rot = i % 2 ? 0.04 : -0.05;
      piece(g, { shape: rect(-62, -70, 124, 140), color: "#fff6ea", seed: 1950 + i, torn: 3, lift: 0.3, fibre: 0 }, { x, y, r: rot, s });
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.fillStyle = RED; c.font = `900 104px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, 0, 6); c.restore();
    });
  }

  // FDE badge
  if (t >= T.fde) {
    const d = outBack(prog(t, T.fde, 0.35)), j = jig(1960), x = 200 + j.x, y = 1070 + j.y + (1 - d) * 300;
    piece(g, { shape: rect(-150, -110, 300, 220), color: BLUE, seed: 1960, torn: 0, lift: 0.4 }, { x, y, r: -0.06 });
    piece(g, { shape: circ(0, 0, 14, 16), color: PAPER, seed: 1961, lift: 0, fibre: 0 }, { x: x - 6, y: y - 85 });
    c.save(); c.translate(x, y); c.rotate(-0.06); c.fillStyle = "#fff6ea"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 92px "PingFang SC",sans-serif`; c.fillText("FDE", 0, -10); c.font = `700 30px "PingFang SC",sans-serif`; c.fillText("驻场落地工程师", 0, 62); c.restore();
  }
  // "use overseas models!" notes pushed in from the right
  const np = [[830, 1000, 0.1], [800, 1095, -0.07], [850, 1190, 0.05]];
  T.notes.forEach((at, i) => {
    if (t < at) return;
    const e = outCubic(prog(t, at, 0.3)), [x, y, r] = np[i];
    tag(g, "用海外模型！", x + (1 - e) * 700, y, r, 1970 + i, { size: 46, color: i === 1 ? "#ffffff" : "#fffaf0" });
  });
  // big question mark
  if (t >= T.ask) {
    const p = prog(t, T.ask, 0.25);
    scrapChar(g, "？", 480, 1070, 170, 1985, p);
    if (t > T.ask + 0.4) tag(g, "有没有想过", 470, 1220, -0.04, 1986, { color: MUSTARD, size: 38 });
  }
  g.paper("paper", 0.25);
};

export const gcHook: Film = {
  meta: { title: "开场 · 别急着嫌弃国产", W, H, fps: FPS, bpm: 60, durationFrames: DUR },
  assets: { images: {} },
  shots: [{ id: "one", start: 0, end: DUR, draw }],
};
