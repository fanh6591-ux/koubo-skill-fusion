import React from "react";
import { AbsoluteFill, Composition, Img, registerRoot, staticFile, useCurrentFrame } from "remotion";

// B · 0:13.55–0:28.0 · "麦肯锡的报告……非计划停机降低 20%……降低非常多的成本"
// Original shot written for this script, following shot-card craft rules (wide hold → lock-on →
// wind-up → log-space crash with one overshoot → staggered readout). The page is the real report
// screenshot from the talk; the readout says honestly that the screenshot reads 20%–40%.

const FPS = 30, DUR = 434, W = 1080, H = 1440;
const PAGE = { w: 690, h: 300 };
const TGT = { x: 300, y: 41, w: 360, h: 17 };            // the McKinsey line, page px
const TC = { x: TGT.x + TGT.w / 2, y: TGT.y + TGT.h / 2 };
const ORANGE = "#ff8a3d", INK = "#f5efe6";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (f: number, a: number, d: number) => clamp((f - a) / d);
const smooth = (x: number) => x * x * (3 - 2 * x);
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const inC = (x: number) => x * x * x;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const S = (s: number) => s * FPS;

const LOCK = S(2.4), WIND = S(6.4), PUSH = S(7.0), HIT = PUSH + 6, PEAK = 3.25, REST = 3.0;

const cam = (f: number) => {
  const z0 = mix(1.38, 1.46, smooth(ramp(f, 0, WIND))) * mix(1, 0.95, smooth(ramp(f, WIND, PUSH - WIND)));
  const tilt0 = mix(12, 9, smooth(ramp(f, 0, WIND)));
  const wide = { x: W / 2 + (TC.x - PAGE.w / 2) * z0, y: 600 + (TC.y - PAGE.h / 2) * z0 };
  if (f < PUSH) return { z: z0, sx: wide.x, sy: wide.y, tilt: tilt0 };
  if (f < HIT) {
    const p = inC(ramp(f, PUSH, HIT - PUSH));
    return { z: Math.exp(mix(Math.log(z0), Math.log(PEAK), p)), sx: mix(wide.x, W / 2, p), sy: mix(wide.y, 470, p), tilt: tilt0 * (1 - p) };
  }
  const t = f - HIT;
  const z = (REST + (PEAK - REST) * Math.exp(-t / 2.4) * Math.cos((Math.PI * t) / 5)) * (1 + 0.02 * smooth(ramp(f, S(10), S(4))));
  return { z, sx: W / 2, sy: 470, tilt: 0 };
};

const Rise: React.FC<{ text: string; at: number; each?: number; style: React.CSSProperties }> = ({ text, at, each = 3, style }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ ...style, display: "flex", overflow: "hidden" }}>
      {[...text].map((ch, i) => {
        const p = outC(ramp(f, at + i * each, 9));
        return <span key={i} style={{ display: "inline-block", transform: `translateY(${(1 - p) * 110}%)`, opacity: p, whiteSpace: "pre" }}>{ch}</span>;
      })}
    </div>
  );
};

const Shot: React.FC = () => {
  const f = useCurrentFrame();
  const c = cam(f);
  const lock = smooth(ramp(f, LOCK, S(0.6)));
  const breath = smooth(ramp(f, WIND, S(0.4))) * (1 - ramp(f, PUSH, 4));
  const pad = mix(70, 6, lock) + 10 * breath;
  const after = ramp(f, HIT, S(0.5));
  const flash = f >= HIT ? Math.exp(-(f - HIT) / 4) : 0;
  const tx = c.sx - TC.x * c.z, ty = c.sy - TC.y * c.z;
  const arm = 22 / c.z, sw = 3 / c.z;
  const corners: [number, number, number, number][] = [[-1, -1, 1, 1], [1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]];
  // spotlight hole around the target, in screen space
  const hx = c.sx - (TGT.w / 2 + 10) * c.z, hy = c.sy - (TGT.h / 2 + 8) * c.z, hw = (TGT.w + 20) * c.z, hh = (TGT.h + 16) * c.z;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 45% at 50% 38%, #3a2416 0%, #160d08 60%, #0b0705 100%)", fontFamily: '"PingFang SC",sans-serif', overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, perspective: 1400 }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: PAGE.w, height: PAGE.h, transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${c.z}) rotateX(${c.tilt}deg)`, boxShadow: `0 ${18 / c.z}px ${50 / c.z}px rgba(0,0,0,.55)`, borderRadius: 6 / c.z, overflow: "visible" }}>
          <Img src={staticFile("report-crop.png")} style={{ width: PAGE.w, height: PAGE.h, borderRadius: 6 / c.z, display: "block" }} />
          {corners.map(([sx, sy, dx, dy], i) => {
            const x = TC.x + sx * (TGT.w / 2 + pad), y = TC.y + sy * (TGT.h / 2 + pad);
            return (
              <svg key={i} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: lock }} width={1} height={1}>
                <path d={`M${x + dx * arm} ${y} L${x} ${y} L${x} ${y + dy * arm}`} stroke={ORANGE} strokeWidth={sw} fill="none" strokeLinecap="round" />
              </svg>
            );
          })}
        </div>
      </div>
      {after > 0 && <div style={{ position: "absolute", left: hx, top: hy, width: hw, height: hh, borderRadius: 10, boxShadow: `0 0 0 3000px rgba(11,7,5,${0.93 * after}), 0 0 40px rgba(255,138,61,${0.35 * after})` }} />}
      {flash > 0.01 && <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 60% 30% at 50% 33%, rgba(255,170,90,${0.35 * flash}), rgba(255,138,61,0) 70%)` }} />}
      <div style={{ position: "absolute", left: 90, top: 640, width: 900, color: INK }}>
        <div style={{ fontSize: 30, letterSpacing: 6, color: ORANGE, opacity: ramp(f, S(7.6), 8), display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ width: 12, height: 12, borderRadius: 6, background: ORANGE, boxShadow: `0 0 14px ${ORANGE}` }} />麦肯锡 · 预测性维护
        </div>
        <Rise text="−20%" at={S(8.1)} each={4} style={{ fontSize: 250, fontWeight: 800, letterSpacing: -10, lineHeight: 1.05, marginTop: 10 }} />
        <div style={{ height: 3, width: 760, background: "rgba(245,239,230,.25)", transform: `scaleX(${outC(ramp(f, S(8.8), 14))})`, transformOrigin: "0 50%", marginTop: 18 }} />
        <Rise text="非计划停机" at={S(9.0)} each={2} style={{ fontSize: 64, fontWeight: 700, marginTop: 26 }} />
        <div style={{ marginTop: 34, fontSize: 56, fontWeight: 700, opacity: ramp(f, S(10.6), 10), transform: `translateY(${(1 - outC(ramp(f, S(10.6), 12))) * 20}px)` }}>
          停机 <span style={{ color: ORANGE }}>↓</span>　→　成本 <span style={{ color: ORANGE }}>↓↓</span>
        </div>
        <div style={{ marginTop: 26, fontSize: 30, color: "rgba(245,239,230,.6)", opacity: ramp(f, S(11.6), 10) }}>截图原文：减少非计划停机 20%–40%</div>
      </div>
    </AbsoluteFill>
  );
};

registerRoot(() => <Composition id="Shot" component={Shot} width={W} height={H} fps={FPS} durationInFrames={DUR} />);
