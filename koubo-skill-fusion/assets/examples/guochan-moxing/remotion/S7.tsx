import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

// s7 · 0:49.97–1:12.31 · "国产模型思维能力确实要差……Opus 一两句话搞定，DeepSeek 可能要三十句，这是真实的体验"
// talkcraft 视觉语言（浅底、大字、单一强调色、新元素只在语义拍边界进场），原创对比卡。
// 这是作者个人体验，不是评测：不画柱状图，不配跑分，角标写明。

export const S7_DUR = 670;
const FPS = 30, W = 1080;
const INK = "#1b1b1f", ACC = "#e2553a", MUTE = "#8a8a93", BG = "#f6f3ee";
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (f: number, a: number, d: number) => clamp((f - a) / d);
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const S = (s: number) => Math.round(s * FPS);

const Chip: React.FC<{ text: string; at: number; f: number; strong?: boolean }> = ({ text, at, f, strong }) => {
  const p = outC(ramp(f, at, 10));
  return <div style={{ opacity: p, transform: `translateY(${(1 - p) * 30}px)`, padding: "18px 30px", borderRadius: 18, background: strong ? INK : "#fff", color: strong ? "#fff" : INK, fontSize: 44, fontWeight: 800, boxShadow: "0 6px 18px rgba(0,0,0,.08)" }}>{text}</div>;
};

// a column of chat bubbles; count shown grows with time; the stack scrolls upward when it overflows
const Column: React.FC<{ f: number; x: number; title: string; sub: string; at: number; total: number; dur: number; done: number }> = ({ f, x, title, sub, at, total, dur, done }) => {
  const shown = f < at ? 0 : Math.min(total, 1 + Math.floor(((f - at) / dur) * total));
  const BH = 40, GAP = 10, VIEW = 470;
  const stackH = shown * (BH + GAP);
  const scroll = Math.max(0, stackH - VIEW);
  const ok = ramp(f, done, 8);
  return (
    <div style={{ position: "absolute", left: x, top: 340, width: 440, opacity: ramp(f, at - 12, 10) }}>
      <div style={{ fontSize: 50, fontWeight: 900, color: INK }}>{title}</div>
      <div style={{ fontSize: 28, color: MUTE, marginTop: 4 }}>{sub}</div>
      <div style={{ position: "relative", height: VIEW, marginTop: 24, overflow: "hidden", borderRadius: 20, background: "#fff", boxShadow: "0 8px 24px rgba(0,0,0,.06)" }}>
        <div style={{ position: "absolute", left: 20, right: 20, top: 16 - scroll }}>
          {Array.from({ length: shown }, (_, i) => (
            <div key={i} style={{ height: BH, marginBottom: GAP, display: "flex", justifyContent: i % 2 ? "flex-start" : "flex-end" }}>
              <div style={{ width: i % 2 ? 260 : 300, borderRadius: 16, background: i % 2 ? "#ececf0" : "#dfe9f7" }} />
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 22, display: "flex", alignItems: "baseline", gap: 14 }}>
        <span style={{ fontSize: 96, fontWeight: 900, color: ok > 0 ? ACC : INK, fontVariantNumeric: "tabular-nums" }}>{shown}</span>
        <span style={{ fontSize: 40, fontWeight: 700, color: INK }}>句</span>
        <span style={{ fontSize: 44, fontWeight: 900, color: "#3c9a5f", opacity: ok, marginLeft: 10 }}>✓ 搞定</span>
      </div>
    </div>
  );
};

export const S7: React.FC = () => {
  const f = useCurrentFrame();
  const phase2 = ramp(f, S(11.0), 12);
  return (
    <AbsoluteFill style={{ background: BG, fontFamily: '"PingFang SC",sans-serif', overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 80, top: 80, fontSize: 36, color: MUTE, letterSpacing: 4, opacity: ramp(f, 0, 8) }}>差距要认清</div>
      <div style={{ position: "absolute", left: 80, top: 130, fontSize: 86, fontWeight: 900, color: INK, opacity: ramp(f, 6, 10) }}>思维能力：确实有差距</div>
      <div style={{ position: "absolute", left: 82, top: 250, fontSize: 40, fontWeight: 800, color: ACC, opacity: ramp(f, S(3.6), 8) }}>这是事实</div>
      {/* phase 1: one AI writes the product */}
      <div style={{ position: "absolute", left: 80, top: 420, width: 920, opacity: 1 - phase2 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Chip text="一个 AI" at={S(5.2)} f={f} />
          <span style={{ fontSize: 50, color: MUTE, opacity: ramp(f, S(6.0), 8) }}>→</span>
          <Chip text="写出产品" at={S(6.3)} f={f} />
          <span style={{ fontSize: 50, color: MUTE, opacity: ramp(f, S(7.3), 8) }}>→</span>
          <Chip text="交给客户" at={S(7.6)} f={f} />
        </div>
        <div style={{ marginTop: 90, fontSize: 64, fontWeight: 900, color: INK, opacity: ramp(f, S(9.0), 10) }}>
          很依赖<span style={{ position: "relative" }}><span style={{ position: "absolute", left: 0, right: 0, bottom: 4, height: 22, background: "#f7c948", transform: `scaleX(${outC(ramp(f, S(9.4), 14))})`, transformOrigin: "0 50%", zIndex: 0 }} /><span style={{ position: "relative" }}>原生大模型</span></span>的思考能力
        </div>
      </div>
      {/* phase 2: chat bubbles, 2 vs 30 */}
      <Column f={f} x={70} title="Claude Opus" sub="思考能力很强" at={S(15.4)} total={2} dur={S(0.8)} done={S(16.6)} />
      <Column f={f} x={570} title="DeepSeek" sub="同样的需求" at={S(17.6)} total={30} dur={S(2.6)} done={S(20.3)} />
      <div style={{ position: "absolute", right: 70, top: 252, padding: "10px 22px", borderRadius: 12, background: INK, color: "#fff", fontSize: 30, fontWeight: 700, opacity: ramp(f, S(20.5), 10) }}>
        Isaac 的真实使用体验 · 非评测
      </div>
    </AbsoluteFill>
  );
};
