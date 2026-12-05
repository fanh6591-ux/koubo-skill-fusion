import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";

// s3 · 0:12.85–0:18.46 · "任何一家合规的公司，不会让你用海外模型的，这是违规的"
// video-shotcraft 手法（全景 → 锁定框 → 预备回拉 → 对数急推 → 一次过冲 → 读数错峰），原创镜头。
// 页面是网信办官网《生成式人工智能服务管理暂行办法》第二十条的真实截图（原句已标黄）。
// 读数下方必须写适用范围：该办法管的是"向境内公众提供"的服务（第二条）。

export const S3_DUR = 169;
const FPS = 30, W = 1080;
const PAGE = { w: 900, h: 520 };
const TGT = { x: 111, y: 157, w: 678, h: 325 };
const TC = { x: TGT.x + TGT.w / 2, y: TGT.y + TGT.h / 2 };
const ORANGE = "#ff8a3d", INK = "#f5efe6";
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (f: number, a: number, d: number) => clamp((f - a) / d);
const smooth = (x: number) => x * x * (3 - 2 * x);
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const inC = (x: number) => x * x * x;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const S = (s: number) => s * FPS;
const LOCK = S(0.9), WIND = S(2.0), PUSH = S(2.45), HIT = PUSH + 6, PEAK = 1.62, REST = 1.48;

const cam = (f: number) => {
  const z0 = mix(1.0, 1.05, smooth(ramp(f, 0, WIND))) * mix(1, 0.96, smooth(ramp(f, WIND, PUSH - WIND)));
  const tilt0 = mix(10, 7, smooth(ramp(f, 0, WIND)));
  const wide = { x: W / 2 + (TC.x - PAGE.w / 2) * z0, y: 470 + (TC.y - PAGE.h / 2) * z0 };
  if (f < PUSH) return { z: z0, sx: wide.x, sy: wide.y, tilt: tilt0 };
  if (f < HIT) { const p = inC(ramp(f, PUSH, HIT - PUSH)); return { z: Math.exp(mix(Math.log(z0), Math.log(PEAK), p)), sx: mix(wide.x, W / 2, p), sy: mix(wide.y, 420, p), tilt: tilt0 * (1 - p) }; }
  const t = f - HIT;
  return { z: REST + (PEAK - REST) * Math.exp(-t / 2.4) * Math.cos((Math.PI * t) / 5), sx: W / 2, sy: 420, tilt: 0 };
};

const Rise: React.FC<{ text: string; at: number; each?: number; style: React.CSSProperties }> = ({ text, at, each = 2, style }) => {
  const f = useCurrentFrame();
  return <div style={{ ...style, display: "flex", overflow: "hidden" }}>{[...text].map((ch, i) => { const p = outC(ramp(f, at + i * each, 9)); return <span key={i} style={{ display: "inline-block", transform: `translateY(${(1 - p) * 110}%)`, opacity: p, whiteSpace: "pre" }}>{ch}</span>; })}</div>;
};

export const S3: React.FC = () => {
  const f = useCurrentFrame(), c = cam(f);
  const lock = smooth(ramp(f, LOCK, S(0.5)));
  const breath = smooth(ramp(f, WIND, S(0.3))) * (1 - ramp(f, PUSH, 4));
  const pad = mix(50, 8, lock) + 10 * breath;
  const after = ramp(f, HIT, S(0.4));
  const flash = f >= HIT ? Math.exp(-(f - HIT) / 4) : 0;
  const tx = c.sx - TC.x * c.z, ty = c.sy - TC.y * c.z, arm = 26 / c.z, sw = 4 / c.z;
  const corners: [number, number, number, number][] = [[-1, -1, 1, 1], [1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]];
  const hx = c.sx - (TGT.w / 2 + 12) * c.z, hy = c.sy - (TGT.h / 2 + 10) * c.z, hw = (TGT.w + 24) * c.z, hh = (TGT.h + 20) * c.z;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 70% 45% at 50% 32%, #2b2b33 0%, #121217 60%, #08080b 100%)", fontFamily: '"PingFang SC",sans-serif', overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 70, top: 60, color: ORANGE, fontSize: 30, letterSpacing: 4, opacity: ramp(f, 0, 8), display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ width: 12, height: 12, borderRadius: 6, background: ORANGE, boxShadow: `0 0 14px ${ORANGE}` }} />国家网信办等七部门 · 2023 年施行
      </div>
      <div style={{ position: "absolute", left: 70, top: 104, color: INK, fontSize: 42, fontWeight: 800, opacity: ramp(f, 4, 8) * (1 - after * 0.6) }}>《生成式人工智能服务管理暂行办法》</div>
      <div style={{ position: "absolute", inset: 0, perspective: 1400 }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: PAGE.w, height: PAGE.h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${c.z}) rotateX(${c.tilt}deg)`, boxShadow: `0 ${18 / c.z}px ${50 / c.z}px rgba(0,0,0,.55)`, borderRadius: 6 / c.z }}>
          <Img src={staticFile("cac-art20.png")} style={{ width: PAGE.w, height: PAGE.h, borderRadius: 6 / c.z, display: "block" }} />
          {corners.map(([sx, sy, dx, dy], i) => {
            const x = TC.x + sx * (TGT.w / 2 + pad), y = TC.y + sy * (TGT.h / 2 + pad);
            return <svg key={i} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: lock }} width={1} height={1}><path d={`M${x + dx * arm} ${y} L${x} ${y} L${x} ${y + dy * arm}`} stroke={ORANGE} strokeWidth={sw} fill="none" strokeLinecap="round" /></svg>;
          })}
        </div>
      </div>
      {after > 0 && <div style={{ position: "absolute", left: hx, top: hy, width: hw, height: hh, borderRadius: 12, boxShadow: `0 0 0 3000px rgba(8,8,11,${0.9 * after}), 0 0 40px rgba(255,138,61,${0.35 * after})` }} />}
      {flash > 0.01 && <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 60% 30% at 50% 30%, rgba(255,170,90,${0.3 * flash}), rgba(255,138,61,0) 70%)` }} />}
      <div style={{ position: "absolute", left: 80, top: 720, width: 920, color: INK }}>
        <div style={{ fontSize: 30, letterSpacing: 6, color: ORANGE, opacity: ramp(f, S(2.9), 8) }}>第二十条</div>
        <Rise text="境外服务不合规" at={S(3.0)} style={{ fontSize: 96, fontWeight: 800, marginTop: 8 }} />
        <div style={{ height: 3, width: 760, background: "rgba(245,239,230,.25)", transform: `scaleX(${outC(ramp(f, S(3.4), 12))})`, transformOrigin: "0 50%", marginTop: 14 }} />
        <Rise text="→ 通知有关机构，予以处置" at={S(3.5)} style={{ fontSize: 54, fontWeight: 700, marginTop: 22, color: ORANGE }} />
        <div style={{ marginTop: 30, fontSize: 27, lineHeight: 1.5, color: "rgba(245,239,230,.62)", opacity: ramp(f, S(4.2), 10) }}>
          注：本办法管"向境内公众提供"的生成式 AI 服务（第二条）；<br />企业内部是否能用海外模型，以各公司合规要求为准。
        </div>
      </div>
    </AbsoluteFill>
  );
};
