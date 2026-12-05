import React from "react";
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from "remotion";

// G · 1:40.57–1:51.87 · 技术层面的 why not
// Original minimal line-art stickman scene (white ground, black line figure, one red accent),
// following the stickman-video-director B1 grammar: one fixed character design, concrete actions
// on every phrase, no idle standing, no words on screen except a small title and two tags.

const FPS = 30, DUR = 339, W = 1080, H = 1440;
const INK = "#151515", RED = "#d63b2f", YEL = "#f7c948";
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (f: number, a: number, d: number) => clamp((f - a) / d);
const outB = (x: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const S = (s: number) => Math.round(s * FPS);

// one stick figure; pose angles in degrees
type Pose = { walk?: number; armL?: number; armR?: number; lean?: number };
const Stick: React.FC<{ x: number; y: number; s?: number; pose: Pose; bulb?: number; color?: string }> = ({ x, y, s = 1, pose, bulb = 0, color = INK }) => {
  const w = pose.walk ?? 0, lean = pose.lean ?? 0;
  const legA = Math.sin(w) * 28, legB = -legA;
  const leg = (a: number) => { const r = (a * Math.PI) / 180; return `M0 -110 L${Math.sin(r) * 110} 0`; };
  const arm = (a: number, side: number) => { const r = (a * Math.PI) / 180; return `M0 -215 L${side * Math.sin(r) * 95} ${-215 + Math.cos(r) * 95}`; };
  const aR = pose.armR ?? 20, handR = { x: Math.sin((aR * Math.PI) / 180) * 95, y: -215 + Math.cos((aR * Math.PI) / 180) * 95 };
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${lean})`} stroke={color} strokeWidth={9} strokeLinecap="round" fill="none">
      <path d={leg(legA)} /><path d={leg(legB)} />
      <path d="M0 -110 L0 -240" />
      <path d={arm(pose.armL ?? 20, -1)} /><path d={arm(aR, 1)} />
      <circle cx={0} cy={-285} r={42} fill="#fff" />
      <circle cx={14} cy={-292} r={4} fill={color} stroke="none" /><circle cx={-8} cy={-292} r={4} fill={color} stroke="none" />
      {bulb > 0 && (
        <g transform={`translate(${handR.x} ${handR.y - 70}) scale(${bulb})`}>
          <circle r={58} fill={YEL} opacity={0.35} stroke="none" />
          <circle r={34} fill={YEL} strokeWidth={7} />
          <path d="M-14 34 L-14 54 L14 54 L14 34" fill="#ddd" strokeWidth={7} />
        </g>
      )}
    </g>
  );
};

const Algo: React.FC<{ f: number }> = ({ f }) => {
  const e = outB(ramp(f, S(3.4), 12));
  const spin = f > S(3.4) ? ((f - S(3.4)) * 0.6) % 360 : 0;
  return (
    <g transform={`translate(800 1000) scale(${e})`} stroke={INK} strokeWidth={9} strokeLinejoin="round" fill="none">
      <rect x={-130} y={-200} width={260} height={200} rx={24} fill="#fff" />
      <g transform={`translate(0 -100) rotate(${spin})`}>
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={-12} y={-62} width={24} height={22} fill={INK} stroke="none" transform={`rotate(${i * 45})`} />)}
        <circle r={44} fill="#fff" /><circle r={14} />
      </g>
      <path d="M-90 0 L-90 40 M90 0 L90 40" />
      <text x={0} y={95} fontSize={46} fontWeight={700} fill={INK} stroke="none" textAnchor="middle" fontFamily="PingFang SC">算法</text>
    </g>
  );
};

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  // hero walks in 0–2.2s, then stands and points at the algorithm box
  const walkP = outC(ramp(f, 0, S(2.2)));
  const hx = 120 + walkP * 230, walking = f < S(2.2);
  const point = ramp(f, S(3.8), 8);
  const heroPose: Pose = { walk: walking ? f * 0.35 : 0, armL: 20, armR: f < S(3.8) ? 160 : 160 - point * 75, lean: walking ? 3 : 0 };
  const bulb = outB(ramp(f, S(0.9), 10));
  const crowd = [0, 1, 2].map((i) => outB(ramp(f, S(6.4) + i * 7, 10)));
  const coin = outB(ramp(f, S(8.6), 10)), coinY = 640 + (1 - outC(ramp(f, S(8.6), 12))) * -300;
  const qs = ramp(f, S(9.6), 6), qScale = 1 + (1 - outC(qs)) * 1.2;
  return (
    <AbsoluteFill style={{ background: "#fff", fontFamily: '"PingFang SC",sans-serif' }}>
      <div style={{ position: "absolute", left: 80, top: 90, fontSize: 40, color: "#777", letterSpacing: 4, opacity: ramp(f, 0, 8) }}>第一层</div>
      <div style={{ position: "absolute", left: 80, top: 145, fontSize: 96, fontWeight: 800, color: INK, opacity: ramp(f, 3, 8) }}>技术 why not</div>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <path d="M60 1060 L1020 1060" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        {/* the crowd: everyone already had the same idea */}
        {crowd.map((p, i) => p > 0 && <g key={i} opacity={Math.min(1, p)}><Stick x={110 + i * 120 - 60} y={1060} s={0.62 * p} pose={{ armR: 160, armL: 15 }} bulb={1} color="#9a9a9a" /></g>)}
        <Stick x={hx} y={1060} pose={heroPose} bulb={bulb} />
        <Algo f={f} />
        {f > S(4.2) && <text x={hx + 120} y={640} fontSize={120} fontWeight={900} fill={INK} textAnchor="middle" opacity={ramp(f, S(4.2), 6)}>?</text>}
        {coin > 0 && (
          <g transform={`translate(800 ${coinY}) scale(${coin})`}>
            <circle r={62} fill={YEL} stroke={INK} strokeWidth={8} />
            <text y={24} fontSize={70} fontWeight={900} textAnchor="middle" fill={INK}>¥</text>
          </g>
        )}
        {qs > 0 && (
          <g transform={`translate(800 860) rotate(-10) scale(${qScale})`} opacity={0.92 * Math.min(1, qs * 2)}>
            <circle r={150} fill="none" stroke={RED} strokeWidth={12} />
            <text y={70} fontSize={210} fontWeight={900} textAnchor="middle" fill={RED}>?</text>
          </g>
        )}
      </svg>
      <div style={{ position: "absolute", left: 80, top: 330, fontSize: 52, fontWeight: 700, color: INK, opacity: ramp(f, S(6.6), 8) }}>大家都不是傻子</div>
      <div style={{ position: "absolute", left: 80, top: 400, fontSize: 52, fontWeight: 700, color: RED, opacity: ramp(f, S(9.0), 8) }}>真赚钱，为什么算法不做？</div>
    </AbsoluteFill>
  );
};

registerRoot(() => <Composition id="Scene" component={Scene} width={W} height={H} fps={FPS} durationInFrames={DUR} />);
