import React from "react";
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from "remotion";

// N · 4:26.48–4:52.94 · why you
// Original card in the talkcraft visual language: light ground, large type, one accent, a very slow
// camera push, new elements only on semantic beats. All four checks stay "?" because the talk says
// the answer has to be dug into, not that it is yes.

const FPS = 30, DUR = 794, W = 1080, H = 1440;
const INK = "#1d1d1f", MUTE = "#86868b", ACC = "#0066cc", RED = "#d23b2f";
const S = (s: number) => Math.round(s * FPS);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (f: number, a: number, d: number) => clamp((f - a) / d);
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const outB = (x: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const In: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties; dy?: number }> = ({ at, children, style, dy = 18 }) => {
  const f = useCurrentFrame(), p = outC(ramp(f, at, 12));
  return <div style={{ ...style, opacity: p, transform: `translateY(${(1 - p) * dy}px)` }}>{children}</div>;
};

const ROWS: [string, number][] = [["资源", 14.5], ["身边的技术", 15.6], ["够不够做", 19.6], ["能不能成为你的利润品", 22.4]];

const Card: React.FC = () => {
  const f = useCurrentFrame();
  const push = 1 + 0.035 * (f / DUR);
  const neq = outC(ramp(f, S(8.4), 14));
  const chip = outB(ramp(f, S(12.5), 12));
  const stamp = ramp(f, S(25.4), 6), sScale = 1 + (1 - outC(stamp)) * 1.3;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg,#fbfbfd 0%,#f1f2f6 100%)", fontFamily: '"PingFang SC","SF Pro Display",sans-serif', color: INK }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "50% 40%" }}>
        <In at={S(0.4)} style={{ position: "absolute", left: 90, top: 120, fontSize: 34, color: MUTE, letterSpacing: 6 }}>第二个问题</In>
        <In at={S(0.6)} style={{ position: "absolute", left: 84, top: 170, fontSize: 168, fontWeight: 800, letterSpacing: -4 }}>Why <span style={{ color: ACC }}>you</span>？</In>
        <In at={S(5.6)} style={{ position: "absolute", left: 90, top: 400, fontSize: 60, fontWeight: 700 }}>你能做吗？</In>
        <div style={{ position: "absolute", left: 90, top: 500, fontSize: 46, fontWeight: 600, color: MUTE, opacity: neq }}>
          大家觉得好做 <span style={{ color: RED, fontWeight: 800, display: "inline-block", transform: `scale(${0.6 + 0.4 * neq})` }}>≠</span> 你好做
        </div>
        <div style={{ position: "absolute", left: 90, top: 590, fontSize: 36, fontWeight: 700, color: "#fff", background: ACC, borderRadius: 40, padding: "8px 26px", transform: `scale(${chip})`, transformOrigin: "0 50%", opacity: Math.min(1, chip) }}>定制化</div>
        <div style={{ position: "absolute", left: 90, top: 680, width: 900 }}>
          {ROWS.map(([t, at], i) => {
            const p = outC(ramp(f, S(at), 12));
            return (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: 26, height: 112, borderBottom: "2px solid rgba(29,29,31,.08)", opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
                <div style={{ width: 62, height: 62, borderRadius: 16, border: `4px solid ${ACC}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 800, color: ACC }}>?</div>
                <div style={{ fontSize: 54, fontWeight: 700 }}>{t}</div>
                <div style={{ marginLeft: "auto", fontSize: 30, color: MUTE }}>{["你可能够", "也许够", "要算", "要算"][i]}</div>
              </div>
            );
          })}
        </div>
      </div>
      {stamp > 0 && (
        <div style={{ position: "absolute", left: 610, top: 1140, transform: `rotate(-8deg) scale(${sScale})`, opacity: 0.92 * Math.min(1, stamp * 2), border: `8px solid ${RED}`, borderRadius: 18, padding: "6px 30px", color: RED, fontSize: 72, fontWeight: 900 }}>要深究</div>
      )}
    </AbsoluteFill>
  );
};

registerRoot(() => <Composition id="Card" component={Card} width={W} height={H} fps={FPS} durationInFrames={DUR} />);
