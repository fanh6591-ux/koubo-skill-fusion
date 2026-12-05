import { Scene, Line, Circle, Arrow, Text, Color, VGroup, Rectangle } from '@redwilly/anima';

// s12 · 2:04.86–2:33.42 · Codex 挖了 Claude 的人 → 连着跑一个小时会不会降智 → Anthropic 明着不让用 →
// Codex 更坏：买了还给你更弱的模型 → 除非账号特别干净。
// 原创教学动画（RedWilly/Anima）。这是作者的个人观察：曲线只画"体感"，没有刻度和数字，全程角标写明。
// 画布 6 x 8 单位（x ±3，y ±4），y < -2.95 留给字幕。每个动作钉在口播秒数上。
// 2:15.28–2:20 主合成会在展板上方盖 Anthropic 官方公告截图，所以那几秒这里只在下半部出标签。

const FONT = process.env.ANIMA_FONT ?? '/Library/Fonts/Arial Unicode.ttf';
const BG = Color.fromHex('#10131c'), GRID = Color.fromHex('#2a3247'), WHITE = Color.fromHex('#e8ecf5');
const RED = Color.fromHex('#ff5c5c'), YEL = Color.fromHex('#ffd34d'), MUTE = Color.fromHex('#8a93a8'), BLUE = Color.fromHex('#7aa2f7');
const label = (s: string, x: number, y: number, size: number, color: Color) => new Text(s, FONT, { fontSize: size, color }).fill(color, 1).pos(x, y);
const box = (w: number, h: number, x: number, y: number, c: Color) => new Rectangle(w, h).stroke(c, 3).pos(x, y);

// axes area
const AX0 = -2.4, AX1 = 2.6, AY0 = -1.5, AY1 = 1.15;
const curveY = (u: number) => AY1 - 0.35 - (u < 0.35 ? 0.05 * u : 0.05 * 0.35 + 2.2 * Math.pow(u - 0.35, 1.4)); // flat, then sags

export class Drift extends Scene {
  constructor() {
    super({ width: 1080, height: 1440, frameRate: 30, backgroundColor: BG });
    let T = 0;
    const at = (t: number) => { if (t > T + 1e-3) { this.wait(t - T); T = t; } };
    const play = (d: number, ...a: any[]) => { this.play(...a); T += d; };

    const title = label('它是不是会"降智"？', 0, 3.35, 0.44, WHITE);
    const note = label('个人体验 · 非测量数据', 1.55, 2.85, 0.2, MUTE);
    play(1.0, title.write(1.0), note.fadeIn(0.8));

    // Codex 挖了 Claude 的人: two badges, people move across
    at(1.5);
    const bC = box(1.7, 0.6, -1.6, 2.25, BLUE), tC = label('Claude', -1.6, 2.25, 0.3, BLUE);
    const bX = box(1.7, 0.6, 1.6, 2.25, WHITE), tX = label('Codex', 1.6, 2.25, 0.3, WHITE);
    play(0.8, bC.draw(0.8), tC.fadeIn(0.6), bX.draw(0.8), tX.fadeIn(0.6));
    const hop = new Arrow(-0.65, 2.25, 0.65, 2.25).stroke(YEL, 4);
    const hire = label('挖人', 0, 2.6, 0.24, YEL);
    play(0.9, hop.draw(0.9), hire.fadeIn(0.6));

    // axes: 连续运行时间 → / 体感能力 ↑
    at(4.3);
    const xAxis = new Arrow(AX0, AY0, AX1, AY0).stroke(MUTE, 3), yAxis = new Arrow(AX0, AY0, AX0, AY1 + 0.2).stroke(MUTE, 3);
    const xl = label('连续运行时间', 1.4, AY0 - 0.32, 0.24, MUTE), yl = label('体感能力', AX0 + 0.62, AY1 + 0.25, 0.24, MUTE);
    play(1.0, xAxis.draw(1.0), yAxis.draw(1.0), xl.fadeIn(0.8), yl.fadeIn(0.8));
    for (const y of [-0.8, 0, 0.8]) this.add(new Line(AX0 + 0.05, y, AX1 - 0.2, y).stroke(GRID, 1));

    // 连着跑一个小时: draw the curve in two parts — fine at first, then it sags
    at(6.9);
    const N = 30, first = new VGroup(), second = new VGroup();
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N;
      const seg = new Line(AX0 + 0.1 + (AX1 - AX0 - 0.5) * u0, curveY(u0), AX0 + 0.1 + (AX1 - AX0 - 0.5) * u1, curveY(u1)).stroke(u0 < 0.35 ? BLUE : RED, 6);
      (u0 < 0.35 ? first : second).add(seg);
    }
    const hour = label('跑一个小时', 0.9, AY0 + 0.3, 0.24, WHITE);
    play(0.9, first.draw(0.9));
    play(1.6, second.draw(1.6), hour.fadeIn(0.8));
    at(9.0);
    const ask = label('降智？', 1.75, -0.55, 0.4, RED);
    play(0.6, ask.fadeIn(0.5));

    // 10.42–15.2: the Anthropic screenshot covers the upper board in the master; tag at the bottom only
    at(10.4);
    const tagA = label('Anthropic：明着不让用', 0, -2.3, 0.3, WHITE);
    play(0.8, tagA.write(0.8));

    // Codex 更坏
    at(15.3);
    const bad = label('Codex 更坏？', 0, -2.3, 0.34, RED);
    play(0.8, tagA.fadeOut(0.5), bad.write(0.8));
    at(17.7);
    const tagX1 = label('不让你用', -1.95, -2.75, 0.26, WHITE);
    play(0.6, tagX1.fadeIn(0.5));
    at(21.1);
    const tagX2 = label('买了，还给你更弱的模型', 0.8, -2.75, 0.26, YEL);
    play(0.8, tagX2.fadeIn(0.6));

    // 除非账号特别干净
    at(24.5);
    const clean = label('（除非账号特别"干净"）', -0.9, -0.9, 0.24, MUTE);
    play(0.8, clean.fadeIn(0.8));
    at(28.56);
  }
}
