import { Scene, Line, Circle, Arrow, Text, Color, VGroup } from '@redwilly/anima';

// K · 3:12.77–3:55.78 · 人读不了 → 算法要在趋势线里找差异 → 花大成本找到一个关联性 → 泛化性为 0
// Original teaching animation for this passage. Frame is 6 x 8 units (x ±3, y ±4); y < -2.95 is
// left clear for captions. Every action is placed on the second its words are spoken.

const FONT = process.env.ANIMA_FONT ?? '/Library/Fonts/Arial Unicode.ttf';
const BG = Color.fromHex('#0f1420'), GRID = Color.fromHex('#253049'), WHITE = Color.fromHex('#e8ecf5');
const C = ['#4ECDC4', '#7aa2f7', '#9ece6a', '#bb9af7', '#e0af68', '#7dcfff'].map((h) => Color.fromHex(h));
const RED = Color.fromHex('#ff5c5c'), YEL = Color.fromHex('#ffd34d'), MUTE = Color.fromHex('#8a93a8');
const ROWS = [1.75, 1.15, 0.55, -0.05, -0.65, -1.25];
const X0 = -2.7, X1 = 2.7, N = 40;

// a deterministic sensor trace; `shape` changes the whole family (a different machine)
const trace = (k: number, y0: number, shape: number, color: Color) => {
  const g = new VGroup();
  let prev: [number, number] | null = null;
  for (let i = 0; i <= N; i++) {
    const x = X0 + ((X1 - X0) * i) / N;
    const y = y0 + Math.sin(i * (0.9 + shape * 0.55) + k * 1.3) * 0.09 + Math.sin(i * 0.31 * (1 + shape) + k) * 0.06 + (shape > 0 ? Math.sin(i * 0.15 + k * 2) * 0.1 : 0);
    if (prev) g.add(new Line(prev[0], prev[1], x, y).stroke(color, 3));
    prev = [x, y];
  }
  return g;
};
const label = (s: string, x: number, y: number, size: number, color: Color) => new Text(s, FONT, { fontSize: size, color }).pos(x, y);

export class Trend extends Scene {
  constructor() {
    super({ width: 1080, height: 1440, frameRate: 30, backgroundColor: BG });
    let T = 0;
    const at = (t: number) => { if (t > T + 1e-3) { this.wait(t - T); T = t; } };
    const play = (d: number, ...a: any[]) => { this.play(...a); T += d; };

    for (const y of ROWS) this.add(new Line(X0, y, X1, y).stroke(GRID, 1));
    const title = label('人读不了，算法能读吗？', 0, 3.35, 0.42, WHITE);
    const lines = ROWS.map((y, k) => trace(k, y, 0, C[k]));
    play(1.6, title.write(1.6), ...lines.map((l) => l.draw(1.6)));

    at(1.8); const eye = label('人眼  ✗', -1.8, 2.55, 0.34, RED); play(0.5, eye.fadeIn(0.5));

    // the algorithm's magnifier scans along the traces, then down the rows
    at(3.4);
    const lens = new Circle(0.36).stroke(YEL, 4).pos(X0 + 0.1, ROWS[0]);
    const handle = new Line(X0 + 0.36, ROWS[0] - 0.36, X0 + 0.7, ROWS[0] - 0.7).stroke(YEL, 5);
    const mag = new VGroup(); mag.add(lens); mag.add(handle);
    play(0.5, mag.fadeIn(0.5));
    play(2.6, mag.moveTo(2.2, ROWS[0], 2.6));
    at(7.0);
    const hard = label('在趋势线里找差异：很难', 0, -1.95, 0.34, WHITE);
    play(1.2, hard.write(1.2), mag.moveTo(-2.0, ROWS[2], 1.2));
    play(2.4, mag.moveTo(2.0, ROWS[3], 2.4));
    play(2.4, mag.moveTo(-1.0, ROWS[5], 2.4));

    // cost piles up: people, money, time
    at(15.0);
    const cost = label('人力 · 物力 · 很高的成本', 0, -2.5, 0.3, MUTE);
    play(0.8, cost.fadeIn(0.8), hard.fadeOut(0.6));
    const coins = [0, 1, 2, 3, 4].map((i) => new Circle(0.17).fill(YEL, 0.85).stroke(Color.fromHex('#b8860b'), 2).pos(-2.55, -1.85 + i * 0.2));
    for (const c of coins) play(0.45, c.fadeIn(0.3));

    // after all that: one correlation, between trace 2 and trace 5
    at(19.6);
    const link = new Arrow(1.4, ROWS[1] - 0.08, 1.4, ROWS[4] + 0.12).stroke(YEL, 5);
    const found = label('找到一个关联性', 1.0, 2.55, 0.34, YEL);
    play(1.4, link.draw(1.4), found.write(1.2), mag.fadeOut(0.6));

    // a different machine: different traces, the same rule fails
    at(26.0);
    play(1.0, ...lines.map((l) => l.fadeOut(1.0)), eye.fadeOut(0.6));
    const other = ROWS.map((y, k) => trace(k + 7, y, 1, C[(k + 2) % 6]));
    const swap = label('换一台机器', -1.8, 2.55, 0.34, WHITE);
    play(1.4, ...other.map((l) => l.draw(1.4)), swap.fadeIn(0.8));
    at(28.6);
    const fail = new Arrow(1.4, ROWS[1] - 0.08, 1.4, ROWS[4] + 0.12).stroke(RED, 5);
    const cross = label('✗', 1.85, 0.3, 0.9, RED);
    play(0.8, link.fadeOut(0.5), fail.draw(0.6), cross.fadeIn(0.6));
    const zero = label('泛化性 = 0', 0, -1.95, 0.5, RED);
    play(1.0, zero.write(1.0), found.fadeOut(0.5));

    // all that cost, one finding, and it does not solve the problem
    at(34.2);
    const tail = label('好不容易找到一个，也解决不了问题', 0.15, -2.5, 0.27, WHITE);
    play(1.6, cost.fadeOut(0.5), tail.write(1.6));
    at(43.0);
  }
}
