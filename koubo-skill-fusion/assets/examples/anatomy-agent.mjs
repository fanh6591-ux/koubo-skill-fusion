// M · 4:12.07–4:26.48 · "所以说 AI agent 在这里才成立……价值非常可量化"
// Original Anatomy figure: the agent as an instrument. Three tape reels (sensor streams) feed one
// tape across a base plate; a reader carriage with a lit lens rides two rails over the tape; when
// it passes the red mark (an anomaly) the dial needle swings and the readout turns into a value.
// The value figures are illustrative and the caption says so.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const KIT = process.env.ANATOMY_KIT ?? `${process.env.KSF_HOME ?? process.env.HOME + "/.koubo-skill-fusion"}/engines/anatomy`;
const k = await import(KIT + "/kit/iso-kit.mjs");
const { kitScript } = await import(KIT + "/scripts/inline-kit.mjs");

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 540, HEIGHT = 450;

const PLATE = { x: -150, y: -78, w: 300, d: 156, r: 8 }, PLATE_H = 12, FOOT_H = 5;
const REELS = [-46, 0, 46];
const TAPE = { x: -96, y: -7, w: 176, d: 14, r: 1 };
const MARK_X = 44;
const RAIL_FROM = -100, RAIL_TO = 70;
const CAR = { x: -18, y: -26, w: 36, d: 52, r: 3 }, CAR_Z = 3, CAR_TOP = 10;
const DIAL = [116, 34], DIAL_R = 24, DIAL_Z = 46, DIAL_H = 9, DIAL_TOP = DIAL_Z + DIAL_H;
const START = -78, STOP = MARK_X;

const P = k.fitProjection([...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [DIAL[0] + DIAL_R, DIAL[1], DIAL_TOP + 2], [-118, -70, 34]], WIDTH, HEIGHT, { pad: 26, azimuth: 40 });
const at = (pt) => k.iso(pt, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (pts, style) => k.dotsSvg(pts, style);

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of k.corners(PLATE, 22)) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // ruler strip along the front edge: time along the tape
  const strip = { x: -96, y: PLATE.y + PLATE.d - 16, w: 176, d: 7, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  return out.join("");
}

function reels() {
  const out = [];
  for (const y of REELS) {
    out.push(S(k.cylinder(-118, y, 19, 0, 4, P, 40), { tone: "mid" }));
    out.push(S(k.cylinder(-118, y, 15, 4, 14, P, 40), { tone: "hi", crease: "lo" }));
    out.push(L(k.ring(-118, y, 9, 18, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(-118, y, 19, 18, 3, P, 40), { tone: "mid" }));
    out.push(S(k.cylinder(-118, y, 3, 21, 3, P, 16), { tone: "mid" }));
    // each stream runs into the merger block as a thin lead
    out.push(L(k.lineOnTop([-100, y], [-96, y * 0.15], 1, P), { tone: "lo" }));
  }
  out.push(S(k.slabOf({ x: -104, y: -14, w: 10, d: 28, r: 2 }, 0, 6, P, 3, 0.5), { tone: "mid" }));
  return out.join("");
}

function tape() {
  const out = [S(k.slabOf(TAPE, 0, 0.8, P, 2), { tone: "hi", crease: "none" })];
  // the trace printed on the tape: ticks of the signal, one red mark
  for (let x = TAPE.x + 6; x < TAPE.x + TAPE.w - 4; x += 6) {
    const h = 2 + ((x * 7) % 5);
    out.push(L(k.lineOnTop([x, -h / 2], [x, h / 2], 0.8, P), { tone: "faint" }));
  }
  out.push(S(k.slabOf({ x: MARK_X - 4, y: -6, w: 8, d: 12, r: 1 }, 0.8, 0.4, P, 2), { tone: "hi", lit: true }));
  return out.join("");
}

function rails() {
  const out = [];
  for (const y of [-24, 19]) {
    out.push(S(k.slabOf({ x: RAIL_FROM, y, w: RAIL_TO - RAIL_FROM, d: 5, r: 1 }, 0, 3, P, 3, 0.4), { tone: "mid" }));
    out.push(D([RAIL_FROM + 6, RAIL_TO - 6].map((x) => at([x, y + 2.5, 3])), { size: 0.4 }));
  }
  for (const x of [RAIL_FROM - 5, RAIL_TO]) out.push(S(k.slabOf({ x, y: -27, w: 5, d: 54, r: 1.2 }, 0, 7, P, 3, 0.5), { tone: "mid" }));
  return out.join("");
}

function carriage() {
  const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(CAR, 3), CAR_Z, 0.1, P)}" style="filter:blur(4px)"/>`];
  out.push(S(k.slabOf(CAR, CAR_Z, CAR_TOP - CAR_Z, P, 5, 0.6), { tone: "mid" }));
  out.push(S(k.slabOf({ x: -10, y: -14, w: 20, d: 28, r: 2 }, CAR_TOP, 8, P, 3, 0.5), { tone: "mid" }));
  out.push(S(k.cylinder(0, 0, 8, CAR_TOP + 8, 10, P, 32), { tone: "hi", lit: true }));        // the lens: what the agent reads with
  out.push(L(k.ring(0, 0, 5, CAR_TOP + 18, P, 24), { tone: "lo" }));
  out.push(D([-12, 12].map((x) => at([x, CAR.y + CAR.d - 3, CAR_TOP])), { size: 0.4, tone: "lo" }));
  return out.join("");
}

function dial() {
  const out = [];
  const [x, y] = DIAL;
  out.push(S(k.cylinder(x, y, 5, 0, 4, P, 24), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 3, 4, DIAL_Z - 4, P, 20), { tone: "mid", crease: "none" }));
  out.push(S(k.cylinder(x, y, DIAL_R, DIAL_Z, DIAL_H, P, 64, 0.8), { tone: "hi", crease: "lo" }));
  out.push(L(k.knurl(x, y, DIAL_R, DIAL_TOP - 3, DIAL_TOP, 72, P, 0.3), { tone: "lo" }));
  out.push(L(k.ring(x, y, DIAL_R - 2.4, DIAL_TOP, P, 64), { tone: "lo" }));
  const ticks = k.radialTicks(x, y, DIAL_R - 3.2, 40, 5, DIAL_TOP, [1.3, 2.8], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(L(k.ring(x, y, 1.6, DIAL_TOP, P, 16), { tone: "mid" }));
  // a cable from the carriage's rail end up to the dial post
  out.push(L(k.lineOnTop([RAIL_TO + 3, 0], [x - 5, y], 1, P), { tone: "lo" }));
  return out.join("");
}

const needleAt = (v) => {
  const a = (-0.42 + v * 0.84) * Math.PI;
  const [x, y] = DIAL;
  return k.lineOnTop([x - Math.sin(a) * 3.4, y + Math.cos(a) * 3.4], [x + Math.sin(a) * (DIAL_R - 5), y - Math.cos(a) * (DIAL_R - 5)], DIAL_TOP + 0.2, P);
};

const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "An instrument standing for an AI agent: three tape reels feed one tape of sensor data; a reader carriage with a lens rides two rails over it; when the lens passes the red mark the dial needle swings.",
  body: [
    plate(), reels(), tape(), rails(),
    `<g data-part="carriage" transform="${k.translateAlong(P, [START, 0, 0])}">${carriage()}</g>`,
    dial(),
    `<path data-part="needle" class="iso-line" data-tone="lit" data-free="start" d="${needleAt(0.08)}" style="stroke-width:1.2"/>`,
  ],
});

const live = `
const P = ${JSON.stringify(P)};
const DIAL = ${JSON.stringify(DIAL)}, DIAL_R = ${DIAL_R}, DIAL_TOP = ${DIAL_TOP};
const START = ${START}, STOP = ${STOP};
const svg = document.querySelector(".iso-stage svg");
const car = svg.querySelector('[data-part="carriage"]');
const needle = svg.querySelector('[data-part="needle"]');
const readout = document.querySelector("[data-readout]");
const needleAt = ${needleAt.toString().replace("k.lineOnTop", "lineOnTop")};
function draw(t) {
  // 0-6 s scan toward the mark; it stops on the mark at 6 s; the needle swings as a damped spring
  const s = Math.min(1, t / 6), x = START + (STOP - START) * (1 - Math.pow(1 - s, 2));
  car.setAttribute("transform", translateAlong(P, [x, 0, 0]));
  const v = t > 6 ? 0.9 - 0.82 * Math.exp(-(t - 6) * 3.2) * Math.cos((t - 6) * 9) : 0.08 + 0.04 * Math.sin(t * 9);
  needle.setAttribute("d", needleAt(v));
  const text = t < 6 ? "扫描中 " + Math.round(s * 100) + "%" : t < 9 ? "发现异常 · 3 号轴承" : "避免停机约 6 小时 · 约省 24 万（示意）";
  if (readout.textContent !== text) readout.textContent = text;
}
window.__draw = draw;
if (!window.__STEP) { const t0 = performance.now(); const loop = (now) => { draw((now - t0) / 1000); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
`;

const body = k.plateHtml({
  fig: "图 2",
  title: "把 AI agent 做成一台仪器",
  hint: "三路数据进，一个读数出",
  readout: "扫描中 0%",
  keys: [
    { mark: "lit", label: "镜头和红色标记：它读什么、找到了什么" },
    { mark: "raised", label: "三盘磁带：振动、温度、电流三路数据流" },
  ],
  caption: "把预测性维护做成一台机器：agent 读完每一路数据，停在真正要紧的那个标记上，再把它变成一个能核对的数字。图中的小时数和金额是示意，不来自真实工厂。",
  body: `<div class="iso-stage" tabindex="0" aria-label="Agent instrument">${svg}</div>`,
});

writeFileSync(join(HERE, theme === "light" ? "agent-light.html" : "agent.html"), k.pageHtml({ title: "把 AI agent 做成一台仪器", theme, body, script: kitScript() + live }));
console.log("wrote", theme);
