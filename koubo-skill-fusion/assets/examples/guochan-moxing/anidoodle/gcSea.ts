import { Gfx, PENCIL, rng, type Ctx, type Env } from "./core";
import type { Film } from "./film";
import { outBack, outCubic, prog, setFrame } from "./papercraft-kit";

// 《不要嫌弃国产模型》1:46.03–2:04.86 · 木刻版画风（anidoodle 引擎，原创代码画）。
// 口播：未来很有可能用不上 Claude Code → 也用不上 Codex → 这问题一定会发生 → 形成一个大洋 →
//       大洋两岸相持 → 暂时没听过 Codex 封号。
// 画面：两岸之间先有两座木桥（Claude Code / Codex），说到哪座哪座断；然后海面变宽、两岸各自
// 亮灯并刻上"国产生态 / 海外生态"；最后一枚小问号"封号？"浮在海上。黑墨 + 米白纸 + 一点朱红。

const FPS = 30, DUR = 565, W = 1080, H = 1440;
const INK = "#1c1a17", PAPER = "#f1ead9", RED = "#b8392f", GOLD = "#e0a83a";
const T = { title: 0.2, b1: 5.2, b2: 6.75, widen: 10.2, widenEnd: 12.4, labels: 12.5, lights: 13.0, ban: 14.6 };
const SEA_TOP = 760, SEA_BOT = 1240;

const carvedText = (c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, fg = PAPER, bg = INK) => {
  c.save(); c.font = `900 ${size}px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle";
  const w = c.measureText(s).width + size * 0.8, h = size * 1.4;
  c.fillStyle = bg; c.fillRect(x - w / 2, y - h / 2, w, h); c.fillStyle = fg; c.fillText(s, x, y + 2); c.restore();
};

const draw = (ctx: Ctx, frame: number, env: Env) => {
  setFrame(frame);
  const g = new Gfx(ctx, env, 0, PENCIL);
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  const t = (Math.floor(frame / 2) * 2) / FPS, c = g.cur as unknown as CanvasRenderingContext2D;
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H);

  // carved sky: horizontal gouge lines, denser toward the horizon
  c.strokeStyle = INK; c.lineCap = "round";
  for (let i = 0; i < 26; i++) { const y = 300 + i * 17, a = 0.12 + i * 0.025; c.globalAlpha = Math.min(0.9, a); c.lineWidth = 1 + i * 0.12; const r = rng(3000 + i); c.beginPath(); c.moveTo(r() * 80, y); c.lineTo(W - r() * 80, y + (r() - 0.5) * 4); c.stroke(); }
  c.globalAlpha = 1;
  // sun-disc
  // carved clouds (no sun disc)
  c.strokeStyle = INK; c.lineWidth = 4;
  [[260, 420, 1], [800, 470, -1]].forEach(([x, y]) => { for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + k * 46, y, 34 - k * 4, Math.PI, 0); c.stroke(); } });

  // title
  if (t >= T.title) { const e = outBack(prog(t, T.title, 0.4)); c.save(); c.translate(540, 170); c.scale(e, e); carvedText(c, "未来：大洋两岸", 0, 0, 84); c.restore(); }
  if (t >= 1.9) { c.save(); c.globalAlpha = outCubic(prog(t, 1.9, 0.4)); c.fillStyle = INK; c.font = `700 40px "PingFang SC",sans-serif`; c.textAlign = "center"; c.fillText("像今天一样，海外工具可能用不上", 540, 290); c.restore(); }

  // shore positions: the gap widens from 240 px to 560 px
  const w = outCubic(prog(t, T.widen, T.widenEnd - T.widen)), Lx = 420 - 160 * w, Rx = 660 + 160 * w;

  // sea: wave rows, carved crests
  for (let row = 0; row < 14; row++) {
    const y = SEA_TOP + 30 + row * 34, amp = 6 + row * 0.6, ph = t * 2 + row;
    c.strokeStyle = INK; c.lineWidth = 2 + row * 0.25; c.beginPath();
    for (let x = 0; x <= W; x += 12) { const yy = y + Math.sin(x / 38 + ph) * amp; x === 0 ? c.moveTo(x, yy) : c.lineTo(x, yy); }
    c.stroke();
  }

  // landmasses: solid ink with carved paper strata
  const land = (side: -1 | 1) => {
    const edge = side < 0 ? Lx : Rx;
    c.fillStyle = INK; c.beginPath();
    if (side < 0) { c.moveTo(0, 640); c.lineTo(edge - 120, 650); c.lineTo(edge, 740); c.lineTo(edge - 40, SEA_BOT + 40); c.lineTo(0, SEA_BOT + 40); }
    else { c.moveTo(W, 640); c.lineTo(edge + 120, 650); c.lineTo(edge, 740); c.lineTo(edge + 40, SEA_BOT + 40); c.lineTo(W, SEA_BOT + 40); }
    c.closePath(); c.fill();
    c.strokeStyle = PAPER; c.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const y = 700 + i * 58, r = rng(3100 + i + (side > 0 ? 50 : 0));
      const x0 = side < 0 ? 20 : edge + 60, x1 = side < 0 ? edge - 60 : W - 20;
      c.beginPath(); c.moveTo(x0 + r() * 40, y); c.lineTo(x1 - r() * 40, y + (r() - 0.5) * 10); c.stroke();
    }
  };
  land(-1); land(1);

  // bridges: each snaps on its line
  const bridge = (y: number, label: string, at: number) => {
    const x0 = Lx - 20, x1 = Rx + 20, mid = (x0 + x1) / 2;
    const broke = t >= at, p = broke ? prog(t, at, 0.6) : 0;
    c.strokeStyle = INK; c.lineWidth = 5;
    const half = (from: number, to: number, dir: number) => {
      c.save(); c.translate(from, y); c.rotate(dir * 0.9 * outCubic(p));
      const len = to - from; c.fillStyle = "#7a5636"; c.fillRect(Math.min(0, len), -12, Math.abs(len), 24);
      for (let k = 0; k < Math.abs(len); k += 26) { c.beginPath(); c.moveTo(Math.sign(len) * k, -12); c.lineTo(Math.sign(len) * k, 12); c.stroke(); }
      c.restore();
    };
    if (!broke) { half(x0, x1, 0); }
    else { half(x0, mid - 6, 1); half(x1, mid + 6, -1); }
    // label on the far (overseas) side
    c.save(); c.font = `900 40px "PingFang SC",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
    const txt = broke ? `${label} · 用不上` : label; const lw = c.measureText(txt).width + 36; c.fillStyle = broke ? RED : PAPER; c.strokeStyle = INK; c.lineWidth = 4;
    c.fillRect(mid - lw / 2, y - 80, lw, 56); c.strokeRect(mid - lw / 2, y - 80, lw, 56); c.fillStyle = broke ? PAPER : INK; c.fillText(txt, mid, y - 51); c.restore();
  };
  if (t < T.widen + 0.2 || true) {
    if (t < T.widen) { bridge(820, "Claude Code", T.b1); bridge(980, "Codex", T.b2); }
  }

  // shore labels + lights
  if (t >= T.labels) {
    const e = outBack(prog(t, T.labels, 0.4));
    c.save(); c.translate(Lx / 2 + 10, 700); c.scale(e, e); carvedText(c, "国产生态", 0, 0, 56, INK, PAPER); c.restore();
    c.save(); c.translate((Rx + W) / 2 - 10, 700); c.scale(e, e); carvedText(c, "海外生态", 0, 0, 56, INK, PAPER); c.restore();
  }
  if (t >= T.lights) {
    for (let i = 0; i < 4; i++) {
      const on = t >= T.lights + i * 0.25; if (!on) continue;
      const fl = 0.75 + 0.25 * Math.sin(t * 6 + i);
      [[60 + i * 70, 640 - 30], [W - 60 - i * 70, 640 - 30]].forEach(([x, y]) => {
        c.fillStyle = INK; c.fillRect(x - 5, y, 10, 40); c.fillStyle = GOLD; c.globalAlpha = fl; c.beginPath(); c.arc(x, y - 6, 14, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      });
    }
    c.save(); c.globalAlpha = outCubic(prog(t, T.lights, 0.4)); carvedText(c, "两岸相持", 540, 860, 60, PAPER, RED); c.restore();
  }
  // a little floating "封号？" buoy
  if (t >= T.ban) {
    const e = outBack(prog(t, T.ban, 0.4)), bob = Math.sin(t * 3) * 8;
    c.save(); c.translate(540, 1060 + bob); c.scale(e, e); c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 5;
    c.beginPath(); c.ellipse(0, 0, 120, 50, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = INK; c.font = `900 44px "PingFang SC",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("封号？", 0, 2); c.restore();
  }
  g.paper("paper", 0.3);
};

export const gcSea: Film = {
  meta: { title: "大洋两岸", W, H, fps: FPS, bpm: 60, durationFrames: DUR },
  assets: { images: {} },
  shots: [{ id: "one", start: 0, end: DUR, draw }],
};
