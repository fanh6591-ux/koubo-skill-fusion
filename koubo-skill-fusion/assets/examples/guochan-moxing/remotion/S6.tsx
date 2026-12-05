import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

// s6 · 0:39.84–0:49.97 · "很多人痴迷于 Claude……给企业做看似很牛的东西……但在企业里落不了地"
// 火柴人（stickman-video-director B1 语法，原创）：白底黑线、一个固定角色、一个红色强调色、每句一个动作。
// 走进来捧着发光的 Claude 卡 → 用闪亮积木搭高塔，塔顶"很牛" → 抬着塔走向"企业"的门 → 门太矮卡住 → 红章"落不了地"。

export const S6_DUR = 304;
const FPS = 30, W = 1080, H = 1440;
const INK = "#151515", RED = "#d63b2f", YEL = "#f7c948", BLUE = "#6fa8dc";
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (f: number, a: number, d: number) => clamp((f - a) / d);
const outB = (x: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const S = (s: number) => Math.round(s * FPS);
const GROUND = 1120;

type Pose = { walk?: number; armL?: number; armR?: number; lean?: number };
const Stick: React.FC<{ x: number; y: number; pose: Pose }> = ({ x, y, pose }) => {
  const w = pose.walk ?? 0, legA = Math.sin(w) * 28;
  const leg = (a: number) => { const r = (a * Math.PI) / 180; return `M0 -110 L${Math.sin(r) * 110} 0`; };
  const arm = (a: number, side: number) => { const r = (a * Math.PI) / 180; return `M0 -215 L${side * Math.sin(r) * 95} ${-215 + Math.cos(r) * 95}`; };
  return (
    <g transform={`translate(${x} ${y}) rotate(${pose.lean ?? 0})`} stroke={INK} strokeWidth={9} strokeLinecap="round" fill="none">
      <path d={leg(legA)} /><path d={leg(-legA)} /><path d="M0 -110 L0 -240" />
      <path d={arm(pose.armL ?? 20, -1)} /><path d={arm(pose.armR ?? 20, 1)} />
      <circle cx={0} cy={-285} r={42} fill="#fff" />
      <circle cx={14} cy={-292} r={4} fill={INK} stroke="none" /><circle cx={-8} cy={-292} r={4} fill={INK} stroke="none" />
    </g>
  );
};

// the shiny tower: blocks appear one by one; drawn with its base at (0,0)
const Tower: React.FC<{ f: number; wobble: number }> = ({ f, wobble }) => {
  const n = 6;
  return (
    <g transform={`rotate(${wobble})`}>
      {Array.from({ length: n }, (_, i) => {
        const p = outB(ramp(f, S(1.6) + i * 9, 8)); if (p <= 0) return null;
        const w = 150 - i * 12, y = -(i + 1) * 70;
        return <g key={i} transform={`translate(0 ${y + (1 - p) * -120})`} opacity={Math.min(1, p)}>
          <rect x={-w / 2} y={0} width={w} height={66} rx={8} fill={i % 2 ? YEL : BLUE} stroke={INK} strokeWidth={7} />
          <path d={`M${-w / 2 + 14} 14 L${-w / 2 + 34} 14`} stroke="#fff" strokeWidth={6} strokeLinecap="round" />
        </g>;
      })}
      {f > S(3.5) && <g transform="translate(0 -480)" opacity={ramp(f, S(3.5), 6)}>
        <rect x={-80} y={-50} width={160} height={66} rx={10} fill="#fff" stroke={INK} strokeWidth={7} />
        <text y={2} fontSize={42} fontWeight={900} textAnchor="middle" fill={INK} stroke="none">很牛</text>
        {[0, 1, 2].map((k) => { const a = (f * 0.08 + k * 2.1); return <path key={k} d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4 Z" fill={YEL} stroke={INK} strokeWidth={3} transform={`translate(${Math.cos(a) * 120} ${-20 + Math.sin(a) * 40})`} />; })}
      </g>}
    </g>
  );
};

export const S6: React.FC = () => {
  const f = useCurrentFrame();
  // phase A: walk in with the Claude card (0–1.5), build tower next to him (1.6–3.6)
  const walkIn = outC(ramp(f, 0, S(1.3)));
  // phase B: carry the tower to the door (6.9–8.3)
  const carry = outC(ramp(f, S(6.9), S(1.4)));
  const hx = 160 + walkIn * 140 + carry * 330;
  const walking = f < S(1.3) || (f > S(6.9) && f < S(8.3));
  const towerX = hx + 170;
  const hit = f >= S(8.3);
  const wobble = hit ? Math.sin((f - S(8.3)) * 0.7) * 6 * Math.exp(-(f - S(8.3)) / 12) - 4 : 0;
  const cardOn = f < S(1.6);
  const pose: Pose = { walk: walking ? f * 0.35 : 0, armL: 20, armR: cardOn ? 120 : f > S(6.9) ? 95 : 150, lean: f > S(6.9) && !hit ? 4 : hit ? -6 : 0 };
  const stamp = ramp(f, S(8.6), 5), sScale = 1 + (1 - outC(stamp)) * 1.2;
  const q = ramp(f, S(5.3), 6);
  return (
    <AbsoluteFill style={{ background: "#fff", fontFamily: '"PingFang SC",sans-serif' }}>
      <div style={{ position: "absolute", left: 80, top: 80, fontSize: 40, color: "#777", letterSpacing: 4, opacity: ramp(f, 0, 8) }}>痴迷 Claude 的人</div>
      <div style={{ position: "absolute", left: 80, top: 135, fontSize: 84, fontWeight: 800, color: INK, opacity: ramp(f, 4, 8) }}>做得很牛，然后呢？</div>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <path d={`M60 ${GROUND} L1020 ${GROUND}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
        {/* the enterprise door: a low doorway on the right */}
        <g opacity={ramp(f, S(5.6), 8)}>
          <rect x={860} y={GROUND - 520} width={160} height={520} fill="#eee" stroke={INK} strokeWidth={8} />
          <rect x={860} y={GROUND - 520} width={160} height={70} fill={INK} />
          <text x={940} y={GROUND - 472} fontSize={40} fontWeight={900} textAnchor="middle" fill="#fff">企业</text>
          <rect x={880} y={GROUND - 430} width={120} height={430} fill="#fff" stroke={INK} strokeWidth={6} />
        </g>
        <g transform={`translate(${Math.min(towerX, 800)} ${GROUND - (f > S(6.9) ? 30 : 0)})`}><Tower f={f} wobble={wobble} /></g>
        <Stick x={Math.min(hx, 630)} y={GROUND} pose={pose} />
        {cardOn && <g transform={`translate(${hx + 90} ${GROUND - 330})`}>
          <circle r={70} fill={YEL} opacity={0.35} />
          <rect x={-70} y={-40} width={140} height={80} rx={10} fill="#fff" stroke={INK} strokeWidth={7} />
          <text y={14} fontSize={36} fontWeight={900} textAnchor="middle" fill={INK}>Claude</text>
        </g>}
        {cardOn && [0, 1].map((k) => <text key={k} x={hx - 40 + k * 60} y={GROUND - 420 - ((f + k * 15) % 40)} fontSize={44} fill={RED} opacity={0.8}>♥</text>)}
        {q > 0 && f < S(6.9) && <text x={hx} y={GROUND - 380} fontSize={110} fontWeight={900} fill={INK} textAnchor="middle" opacity={q}>?</text>}
        {hit && f < S(8.6) && [-1, 0, 1].map((k) => <path key={k} d={`M${830} ${GROUND - 460 + k * 30} L${800} ${GROUND - 470 + k * 40}`} stroke={INK} strokeWidth={6} strokeLinecap="round" />)}
        {stamp > 0 && (
          <g transform={`translate(470 470) rotate(-10) scale(${sScale})`} opacity={0.92 * Math.min(1, stamp * 2)}>
            <rect x={-230} y={-80} width={460} height={160} rx={12} fill="none" stroke={RED} strokeWidth={12} />
            <text y={34} fontSize={100} fontWeight={900} textAnchor="middle" fill={RED}>落不了地</text>
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};
