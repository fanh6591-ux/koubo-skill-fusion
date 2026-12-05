// s13 · 2:33.42–2:43.55 · "日常使用可以用海外工具，但真正的技术押注点，也要往国产的模型上"
// 原创 Anatomy 等轴测仪器：一台精密天平。左盘放"海外工具"（日常使用），右盘放"国产模型"（技术押注）。
// 说到"押注点"时右盘加砝码，"往国产的模型上"时横梁向右沉下去（阻尼摆动）。
// 录视频用 window.__draw(t) 解析式 + scripts/step_capture.mjs 逐帧截图。
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const KIT = process.env.ANATOMY_KIT ?? `${process.env.KSF_HOME ?? process.env.HOME + "/.koubo-skill-fusion"}/engines/anatomy`;
const k = await import(KIT + "/kit/iso-kit.mjs");
const { kitScript } = await import(KIT + "/scripts/inline-kit.mjs");
const HERE = dirname(fileURLToPath(import.meta.url));
const WIDTH = 540, HEIGHT = 470;

const PLATE = { x: -150, y: -55, w: 300, d: 110, r: 10 }, PLATE_H = 12;
const POST_H = 120, PIVOT_Z = 128, ARM = 112, PAN_R = 36, PAN_Z = 52, DROP = 30;

const P = k.fitProjection([...k.boxCorners(PLATE, -PLATE_H, 0), [-ARM - PAN_R, 0, PIVOT_Z + 30], [ARM + PAN_R, 0, PIVOT_Z + 30], [ARM + PAN_R, 0, 10], [-ARM - PAN_R, 0, 10]], WIDTH, HEIGHT, { pad: 30, azimuth: 82 });
const at = (pt) => k.iso(pt, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);

function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H, PLATE_H, P)}"/>`];
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 6), 0, P), { tone: "lo" }));
  const ticks = k.topTicks(-120, 120, 5, 5, PLATE.y + PLATE.d - 14, 0, [2, 4], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(S(k.cylinder(0, 0, 18, 0, 8, P, 40), { tone: "mid" }));
  out.push(S(k.cylinder(0, 0, 6, 8, POST_H - 8, P, 24), { tone: "hi", crease: "lo" }));
  out.push(S(k.cylinder(0, 0, 10, POST_H, 6, P, 32), { tone: "mid" }));
  return out.join("");
}
// a pan + its load, drawn at rest height 0 (moved with translateAlong)
function pan(side, loads) {
  const x = side * ARM, out = [];
  out.push(S(k.cylinder(x, 0, PAN_R, PAN_Z, 5, P, 56, 0.6), { tone: "hi", crease: "lo" }));
  out.push(L(k.ring(x, 0, PAN_R - 4, PAN_Z + 5, P, 48), { tone: "lo" }));
  loads.forEach(([w, h, lit, part], i) => {
    out.push(`<g data-part="${part}">${S(k.slabOf({ x: x - w / 2, y: -w / 2 + (i - (loads.length - 1) / 2) * 0, w, d: w, r: 2 }, PAN_Z + 5 + i * 0, h, P, 3, 0.6), { tone: lit ? "hi" : "mid", lit })}</g>`);
  });
  return out.join("");
}

const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "一台天平：左盘是日常使用的海外工具，右盘是技术押注的国产模型；押注加上去后横梁向右沉。",
  body: [
    base(),
    `<path data-part="beam" class="iso-line" data-tone="mid" d="" style="stroke-width:5"/>`,
    `<path data-part="strings" class="iso-line" data-tone="lo" d="" style="stroke-width:1"/>`,
    `<g data-part="panL">${pan(-1, [[30, 16, false, "loadL"]])}</g>`,
    `<g data-part="panR">${pan(1, [[34, 14, true, "loadR1"]])}<g data-part="loadR2">${S(k.slabOf({ x: ARM - 14, y: -14, w: 28, d: 28, r: 2 }, PAN_Z + 19, 14, P, 3, 0.6), { tone: "hi", lit: true })}</g></g>`,
    `<circle data-part="pivot" r="4" class="iso-dot"/>`,
    `<text data-part="tL" font-size="15" font-weight="800" text-anchor="middle" fill="currentColor"></text>`,
    `<text data-part="tR" font-size="15" font-weight="800" text-anchor="middle" fill="currentColor"></text>`,
  ],
});

const live = `
const P = ${JSON.stringify(P)};
const ARM = ${ARM}, PIVOT_Z = ${PIVOT_Z}, PAN_R = ${PAN_R}, PAN_Z = ${PAN_Z}, DROP = ${DROP};
const svg = document.querySelector(".iso-stage svg");
const q = (n) => svg.querySelector('[data-part="' + n + '"]');
const beam = q("beam"), strings = q("strings"), panL = q("panL"), panR = q("panR"), pivot = q("pivot"), tL = q("tL"), tR = q("tR");
const loadL = q("loadL"), loadR1 = q("loadR1"), loadR2 = q("loadR2");
const readout = document.querySelector("[data-readout]");
const P2 = (x, y, z) => iso([x, y, z], P);
const drop = (t, a) => t < a ? -1 : Math.max(0, 1 - (t - a) / 0.35);
function draw(t) {
  // tilt: 0 until 8.1 s, then a damped swing to the right-down side
  const tilt = t < 8.1 ? 0 : 1 - Math.exp(-(t - 8.1) * 2.6) * Math.cos((t - 8.1) * 6);
  const zL = PIVOT_Z + tilt * DROP * 0.9, zR = PIVOT_Z - tilt * DROP * 0.9;
  const a = P2(-ARM, 0, zL), b = P2(ARM, 0, zR), c = P2(0, 0, PIVOT_Z);
  beam.setAttribute("d", "M" + a[0] + " " + a[1] + " L" + b[0] + " " + b[1]);
  pivot.setAttribute("cx", c[0]); pivot.setAttribute("cy", c[1]);
  const dzL = zL - PIVOT_Z, dzR = zR - PIVOT_Z;
  panL.setAttribute("transform", translateAlong(P, [0, 0, dzL]));
  panR.setAttribute("transform", translateAlong(P, [0, 0, dzR]));
  let d = "";
  for (const [side, z] of [[-1, zL], [1, zR]]) for (let i = 0; i < 3; i++) {
    const ang = i * 2.094 + 0.5, top = P2(side * ARM, 0, z), rim = P2(side * ARM + Math.cos(ang) * (PAN_R - 3), Math.sin(ang) * (PAN_R - 3), PAN_Z + 5 + (z - PIVOT_Z));
    d += "M" + top[0] + " " + top[1] + " L" + rim[0] + " " + rim[1] + " ";
  }
  strings.setAttribute("d", d);
  // loads drop in on their lines
  const show = (el, a) => { const p = drop(t, a); el.style.opacity = p < 0 ? 0 : 1; el.setAttribute("transform", "translate(0 " + (p < 0 ? 0 : -60 * p * p) + ")"); };
  show(loadL, 1.0); show(loadR1, 6.0); show(loadR2, 7.4);
  const lp = P2(-ARM, 0, PAN_Z - 22 + dzL), rp = P2(ARM, 0, PAN_Z - 22 + dzR);
  tL.setAttribute("x", lp[0]); tL.setAttribute("y", lp[1]); tR.setAttribute("x", rp[0]); tR.setAttribute("y", rp[1]);
  tL.textContent = t > 1.2 ? "海外工具" : ""; tR.textContent = t > 6.2 ? "国产模型" : "";
  const text = t < 3.1 ? "日常使用 · 称一称" : t < 6.0 ? "日常使用：海外工具可以用" : t < 8.1 ? "技术押注：放到哪一边？" : "技术押注 → 国产模型";
  if (readout.textContent !== text) readout.textContent = text;
}
window.__draw = draw;
if (!window.__STEP) { const t0 = performance.now(); const loop = (now) => { draw(((now - t0) / 1000) % 10.2); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
`;

const body = k.plateHtml({
  fig: "建议",
  title: "日常用什么，押注押什么",
  hint: "两件事分开称",
  readout: "日常使用 · 称一称",
  keys: [
    { mark: "raised", label: "左盘：日常使用，海外工具可以用" },
    { mark: "lit", label: "右盘：技术押注，往国产模型上放" },
  ],
  caption: "作者的建议，不是测算。",
  body: `<div class="iso-stage" tabindex="0" aria-label="天平">${svg}</div>`,
});
writeFileSync(join(HERE, "balance.html"), k.pageHtml({ title: "日常用什么，押注押什么", theme: "light", body, script: kitScript() + live }));
console.log("wrote balance.html");
