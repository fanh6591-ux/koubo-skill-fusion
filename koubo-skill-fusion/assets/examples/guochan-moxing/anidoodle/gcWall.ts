import { Gfx, PENCIL, type Ctx, type Env, type P } from "./core";
import type { Film } from "./film";
import { circ, jig, outBack, outCubic, piece, prog, rect, setFrame, tag, type Pose } from "./papercraft-kit";

// 《不要嫌弃国产模型》0:18.46–0:33.89 · 纸艺定格（kid-papercraft 结构 + anidoodle 引擎，原创）。
// 口播：智能体 → 你端写的代码 → 回到用户那端去用 → 最终回到国产模型 → 和国产的壳 →
//       不用国产就没法测试 → 所以哪怕是制作，也得用国内的模型。
// 一句一物：开发桌 + 智能体卡 → 代码包 → 合规纸墙 + 客户机房 → 机房里插"国产模型""国产壳" →
// 国产版代码包穿墙进机房（打勾）→ 海外版代码包撞墙弹回，盖章"测不了" → 底部结论条。

const FPS = 30, DUR = 463, W = 1080, H = 1440;
const RED = "#c8443a", INK = "#2b2620", GREEN = "#4f8a5b", BLUE = "#3d5a80";
const T = { desk: 0.2, agent: 0.5, pack: 1.7, wall: 3.0, room: 3.5, model: 5.2, passA: 5.6, shell: 7.4, packB: 9.3, hitB: 10.5, stampB: 10.9, end: 13.9 };

const drop = (t: number, at: number, from = 140) => { const p = prog(t, at, 0.45); return { on: t >= at, dy: -(1 - outBack(p)) * from, lift: 0.3 + (1 - p) * 1.2 }; };
const at = (p: Pose, j: Pose): Pose => ({ ...p, x: p.x + j.x, y: p.y + j.y, r: (p.r ?? 0) + (j.r ?? 0) });
const text = (g: Gfx, s: string, x: number, y: number, size: number, color = INK, rot = 0, weight = 800) => {
  const c = g.cur; c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = color; c.font = `${weight} ${size}px "PingFang SC","Hiragino Sans GB",sans-serif`;
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s, 0, 2); c.restore();
};

const backdrop = (g: Gfx) => {
  const c = g.cur; c.fillStyle = "#efe3cc"; c.fillRect(0, 0, W, H);
  piece(g, { shape: rect(-40, 0, W + 80, 560), color: "#cfe0e2", seed: 2011, torn: 7, lift: 0.05 }, { x: 0, y: -20 });
  piece(g, { shape: rect(-40, 0, W + 80, 520), color: "#d8b987", seed: 2012, torn: 6, lift: 0.1 }, { x: 0, y: 1040 });
};

// a code parcel: a paper box with </> and a label strip
const parcel = (g: Gfx, x: number, y: number, label: string, color: string, seed: number, lift = 0.4, r = 0) => {
  piece(g, { shape: rect(-70, -55, 140, 110), color: "#c99a5b", seed, lift }, { x, y, r });
  piece(g, { shape: rect(-12, -55, 24, 110), color: "#a87c43", seed: seed + 1, lift: 0, fibre: 0 }, { x, y, r });
  text(g, "</>", x, y - 8, 40, INK, r, 900);
  tag(g, label, x, y + 82, r, seed + 2, { size: 26, color });
};

const draw = (ctx: Ctx, frame: number, env: Env) => {
  setFrame(frame);
  const g = new Gfx(ctx, env, 0, PENCIL);
  ctx.setTransform(env.scale, 0, 0, env.scale, 0, 0);
  const t = (Math.floor(frame / 2) * 2) / FPS;
  backdrop(g);

  // header tag
  tag(g, "代码最后跑在哪？", 540, 200, -0.02, 2020, { size: 60, color: "#fffaf0" });

  const c0 = g.cur; c0.save(); c0.translate(540 * (1 - 1.12), 60); c0.scale(1.12, 1.12);
  // developer desk + laptop
  const dd = drop(t, T.desk), jd = jig(2030);
  if (dd.on) {
    piece(g, { shape: rect(0, 0, 300, 26), color: "#7a5a3a", seed: 2031, lift: dd.lift }, at({ x: 40, y: 900 + dd.dy }, jd));
    piece(g, { shape: rect(0, 0, 22, 70), color: "#6a4c30", seed: 2032, lift: dd.lift }, at({ x: 70, y: 920 + dd.dy }, jd));
    piece(g, { shape: rect(0, 0, 22, 70), color: "#6a4c30", seed: 2033, lift: dd.lift }, at({ x: 290, y: 920 + dd.dy }, jd));
    piece(g, { shape: rect(0, 0, 150, 100), color: "#3f4a52", seed: 2034, lift: dd.lift }, at({ x: 200, y: 795 + dd.dy }, jd));
    piece(g, { shape: rect(0, 0, 130, 80), color: "#9fc3c9", seed: 2035, lift: 0, fibre: 0 }, at({ x: 210, y: 805 + dd.dy }, jd));
    text(g, "开发者", 190, 1000 + dd.dy, 34, INK);
  }
  // the agent card
  const da = drop(t, T.agent);
  if (da.on) {
    const x = 120, y = 760 + da.dy;
    piece(g, { shape: rect(-60, -70, 120, 140), color: BLUE, seed: 2040, lift: da.lift }, at({ x, y }, jig(2040)));
    piece(g, { shape: circ(-20, -25, 11, 14), color: "#fff6ea", seed: 2041, lift: 0, fibre: 0 }, { x, y });
    piece(g, { shape: circ(20, -25, 11, 14), color: "#fff6ea", seed: 2042, lift: 0, fibre: 0 }, { x, y });
    piece(g, { shape: rect(-28, 8, 56, 10), color: "#fff6ea", seed: 2043, lift: 0, fibre: 0 }, { x, y });
    text(g, "智能体", x, y + 46, 26, "#fff6ea");
  }

  // compliance wall (center) — torn grey paper bricks
  const dw = drop(t, T.wall, 200);
  const passing = t >= T.passA && t < T.passA + 1.6;
  if (dw.on) {
    const jw = jig(2050);
    for (let r = 0; r < 6; r++) for (let k = 0; k < 2; k++) {
      const y = 470 + r * 80 + dw.dy, x = 460 + k * 55 - (r % 2) * 27;
      // a gate opens in rows 3-4 while the 国产 parcel passes
      if (passing && (r === 4 || r === 5)) continue;
      piece(g, { shape: rect(0, 0, 54, 76), color: r % 2 ? "#9a9590" : "#aaa49d", seed: 2051 + r * 2 + k, torn: 2, lift: dw.lift * 0.6, fibre: 0 }, at({ x, y }, jw));
    }
    tag(g, "合规", 500, 420 + dw.dy, 0.04, 2070, { size: 46, color: "#fffaf0", ink: RED });
  }
  // client server room
  const dr = drop(t, T.room, 180);
  if (dr.on) {
    const jr = jig(2080), x = 640, y = 560 + dr.dy;
    piece(g, { shape: [[0, 80], [190, 0], [380, 80], [380, 400], [0, 400]], color: "#8fa9a3", seed: 2081, lift: dr.lift }, at({ x, y }, jr));
    piece(g, { shape: rect(0, 0, 300, 250), color: "#e9efe9", seed: 2082, lift: 0.1 }, at({ x: x + 40, y: y + 120 }, jr));
    text(g, "客户机房", x + 190, y + 60, 40, "#fffaf0");
  }
  // cards slotted inside: 国产模型 / 国产壳
  const dm = drop(t, T.model, 100);
  if (dm.on) tag(g, "国产模型", 830, 730 + dm.dy, -0.03, 2090, { size: 40, color: "#ffe8d6", ink: RED });
  const ds = drop(t, T.shell, 100);
  if (ds.on) tag(g, "国产壳", 830, 830 + ds.dy, 0.04, 2091, { size: 40, color: "#ffe8d6", ink: RED });

  // parcel A (国产模型版): desk → through the gate → into the room
  if (t >= T.pack) {
    const d = drop(t, T.pack, 120);
    if (t < T.passA) parcel(g, 280, 820 + d.dy - 120, "国产模型版", "#fff6ea", 2100, d.lift);
    else {
      const p = outCubic(prog(t, T.passA, 1.5)), x = 280 + (820 - 280) * p, y = 700 + Math.sin(p * Math.PI) * 120 * (p < 0.5 ? 0 : 0) + (p < 0.4 ? p * 2.5 * 140 : 140) ;
      if (p < 1) parcel(g, x, Math.min(840, y), "国产模型版", "#fff6ea", 2100, 0.5);
    }
  }
  if (t >= T.passA + 1.5) {
    const p = prog(t, T.passA + 1.5, 0.25), c = g.cur;
    c.save(); c.globalAlpha = p; c.strokeStyle = GREEN; c.lineWidth = 16; c.lineCap = "round";
    c.beginPath(); c.moveTo(930, 640); c.lineTo(960, 672); c.lineTo(1010, 610); c.stroke(); c.restore();
    if (t >= T.passA + 1.7) text(g, "能测、能上线", 830, 935, 32, GREEN);
  }

  // parcel B (海外模型版): comes up, hits the wall, falls back
  if (t >= T.packB) {
    const d = drop(t, T.packB, 120);
    let x = 280, y = 640 + d.dy, r = 0;
    if (t >= T.packB + 0.4 && t < T.hitB) { const p = prog(t, T.packB + 0.4, T.hitB - T.packB - 0.4); x = 280 + 100 * outCubic(p); }
    if (t >= T.hitB) { const p = prog(t, T.hitB, 0.5); x = 380 - 120 * outCubic(p); y = 640 + 60 * p; r = -0.25 * p; }
    parcel(g, x, y, "海外模型版", "#e8eef7", 2110, 0.4, r);
  }
  if (t >= T.hitB && t < T.hitB + 0.3) { // impact lines
    const c = g.cur; c.save(); c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = "round";
    [[-0.6, 40], [0, 50], [0.6, 40]].forEach(([a, l]) => { c.beginPath(); c.moveTo(445 - Math.cos(a) * 20, 640 + Math.sin(a) * 20); c.lineTo(445 - Math.cos(a) * (20 + l), 640 + Math.sin(a) * (20 + l)); c.stroke(); });
    c.restore();
  }
  if (t >= T.stampB) {
    const p = prog(t, T.stampB, 0.16), s = 1 + (1 - outCubic(p)) * 0.9, c = g.cur;
    c.save(); c.globalAlpha = 0.9 * Math.min(1, p * 3); c.translate(230, 500); c.rotate(-0.15); c.scale(s, s);
    c.strokeStyle = RED; c.lineWidth = 8; c.strokeRect(-130, -55, 260, 110); c.lineWidth = 3; c.strokeRect(-120, -45, 240, 90);
    c.fillStyle = RED; c.font = `900 66px "Songti SC",serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("测不了", 0, 4); c.restore();
  }

  c0.restore();
  // conclusion strip
  if (t >= T.end) {
    const d = outBack(prog(t, T.end, 0.35));
    piece(g, { shape: rect(-450, -70, 900, 140), color: RED, seed: 2120, torn: 8, lift: 0.4 + (1 - d) }, { x: 540, y: 370 - (1 - d) * 200, r: -0.01 });
    text(g, "哪怕是制作，也得用国内的模型", 540, 370 - (1 - d) * 200, 50, "#fff6ea", -0.01, 900);
  }
  g.paper("paper", 0.25);
};

export const gcWall: Film = {
  meta: { title: "合规这道墙", W, H, fps: FPS, bpm: 60, durationFrames: DUR },
  assets: { images: {} },
  shots: [{ id: "one", start: 0, end: DUR, draw }],
};
