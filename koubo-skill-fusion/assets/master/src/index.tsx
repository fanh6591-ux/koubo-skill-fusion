import React from "react";
import { AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, interpolate, registerRoot, staticFile, useCurrentFrame } from "remotion";
import spec from "./spec.json";
import capData from "./captions.json";

// 口播多 skill 融合 · 主合成模板（3:4，1080×1440）
// Everything specific to one video lives in src/spec.json (+ src/captions.json in capwise mode).
//   input.mode "raw": normalized raw footage + ASR captions; full frame retained until visual review
//   input.mode "capwise": face = camera.mp4 (HD), board base = display.mp4 (clean screen), captions = real text
//   input.mode "burned" : face / captions / board base are cropped live from one finished video (src.mp4)
// Board cards: video (any skill shot), quote, shot, photo, stat, chips, list, stamp, doubts.

type Chapter = { at: number; title: string; sub: string; bg: string; acc: string };
type Item = string | { at: number; text: string };
type Card = {
  at: number; until: number; type: string; title?: string; big?: string; note?: string; items?: Item[];
  file?: string; offset?: number; w?: number; h?: number; cropBottom?: number;          // video
  org?: string; date?: string; zh?: string; en?: string; url?: string; acc?: string;      // quote
  src?: string; ratio?: number; label?: string; credit?: string; pos?: "top" | "bottom"; corner?: string; // shot / photo
};
type Rect = [number, number, number, number];
type Input =
  | { mode: "capwise" | "raw"; camera: { w: number; h: number; rect: Rect; fit?: "contain" | "cover" }; display: { w: number; h: number } | null }
  | { mode: "burned"; src: { file: string; w: number; h: number }; faceRect: Rect; captionRect: Rect; boardRect: Rect };
const SP = spec as unknown as {
  series: string; topic: string; source_note?: string; keywords?: string[]; input: Input;
  chapters: Chapter[]; cards: Card[]; ending: { at: number; title?: string; chips: string[]; sources?: string; camera_hold?: number }; duration: number;
};
const CAPS = ((capData as unknown as { captions?: { start: number; end: number; text: string }[] }).captions) ?? [];
const IN = SP.input;

const FPS = 30, W = 1080, H = 1440, DUR = SP.duration;
const FONT = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
const INK = "#1f1d1a", MUTE = "#8a8377";
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const outC = (x: number) => 1 - Math.pow(1 - x, 3);
const ease = (t: number, a: number, d: number) => outC(clamp((t - a) / d));
const BOARD = { x: 40, y: 172, w: 1000, h: 900 };
const S = (s: number) => Math.round(s * FPS);

// a region of a video shown in a box; the inner window is exactly the region, so nothing outside it shows
const Crop: React.FC<{ src: string; vw: number; vh: number; rx: number; ry: number; rw: number; rh: number; w: number; h: number; fit?: "contain" | "cover"; startFrom?: number; style?: React.CSSProperties }> = ({ src, vw, vh, rx, ry, rw, rh, w, h, fit = "contain", startFrom = 0, style }) => {
  const k = fit === "contain" ? Math.min(w / rw, h / rh) : Math.max(w / rw, h / rh);
  const iw = Math.min(w, rw * k), ih = Math.min(h, rh * k), ix = (w - iw) / 2, iy = (h - ih) / 2;
  return (
    <div style={{ position: "absolute", width: w, height: h, overflow: "hidden", ...style }}>
      <div style={{ position: "absolute", left: ix, top: iy, width: iw, height: ih, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(src)} muted startFrom={startFrom} style={{ position: "absolute", left: (iw - rw * k) / 2 - rx * k, top: (ih - rh * k) / 2 - ry * k, width: vw * k, height: vh * k, maxWidth: "none" }} />
      </div>
    </div>
  );
};

const Highlight: React.FC<{ text: string }> = ({ text }) => {
  const keys = [...(SP.keywords ?? [])].filter((key) => key.length > 0).sort((a, b) => b.length - a.length);
  const parts: React.ReactNode[] = []; let i = 0, buf = "";
  while (i < text.length) {
    const k = keys.find((kw) => text.startsWith(kw, i));
    if (k) { if (buf) parts.push(buf); buf = ""; parts.push(<span key={i} style={{ color: "#ffd84d" }}>{k}</span>); i += k.length; }
    else { buf += text[i]; i++; }
  }
  if (buf) parts.push(buf);
  return <>{parts}</>;
};

const box: React.CSSProperties = { background: "#fff", borderRadius: 22, boxShadow: "0 18px 50px rgba(0,0,0,.2)", padding: "22px 28px" };
const CardView: React.FC<{ c: Card; t: number; acc: string }> = ({ c, t, acc }) => {
  const p = Math.min(ease(t, c.at, 0.35), 1 - ease(t, c.until - 0.1, 0.35));
  if (p <= 0.001) return null;
  const a = c.acc ?? acc;
  const slide = (pos: "top" | "bottom"): React.CSSProperties => ({ position: "absolute", left: 28, right: 28, [pos]: 28, opacity: p, transform: `translateY(${(1 - p) * (pos === "top" ? -40 : 40)}px)` });
  if (c.type === "quote") return (
    <div style={slide(c.pos ?? "top")}>
      <div style={{ ...box, padding: "26px 30px", borderLeft: `10px solid ${a}` }}>
        <div style={{ fontSize: 24, color: MUTE, letterSpacing: 2 }}>{c.org} · {c.date}</div>
        <div style={{ fontSize: 44, fontWeight: 800, color: INK, marginTop: 10, lineHeight: 1.3 }}>{c.zh}</div>
        {c.en && <div style={{ fontSize: 22, color: "#55504a", marginTop: 12, fontStyle: "italic", lineHeight: 1.4 }}>“{c.en}”</div>}
        {c.url && <div style={{ fontSize: 18, color: MUTE, marginTop: 10 }}>来源：{c.url}</div>}
      </div>
    </div>
  );
  if (c.type === "shot") return (
    <div style={slide(c.pos ?? "bottom")}>
      <div style={{ ...box, padding: 18, borderTop: `8px solid ${a}` }}>
        <Img src={staticFile(c.src!)} style={{ width: "100%", height: 880 * (c.ratio ?? 0.5), objectFit: "cover", borderRadius: 10, display: "block" }} />
        <div style={{ fontSize: 22, color: MUTE, marginTop: 12 }}>{c.label}</div>
      </div>
    </div>
  );
  if (c.type === "photo") {
    const corner = c.corner ?? "top-left", [v, hz] = corner.split("-");
    return (
      <div style={{ position: "absolute", [v]: 30, [hz]: 30, opacity: p, transform: `translateY(${(1 - p) * 50}px) scale(${0.9 + 0.1 * p})` }}>
        <div style={{ background: "#fff", padding: "14px 14px 16px", borderRadius: 14, boxShadow: "0 16px 40px rgba(0,0,0,.25)", transform: "rotate(-2deg)" }}>
          <Img src={staticFile(c.src!)} style={{ width: 352, height: 250, objectFit: "cover", borderRadius: 6, display: "block" }} />
          <div style={{ fontSize: 26, fontWeight: 800, color: INK, marginTop: 10 }}>{c.title}</div>
          <div style={{ fontSize: 17, color: MUTE, marginTop: 4 }}>{c.credit}</div>
        </div>
      </div>
    );
  }
  if (c.type === "stat") return (
    <div style={{ position: "absolute", right: 28, top: 28, ...box, borderTop: `8px solid ${a}`, opacity: p, transform: `scale(${0.85 + 0.15 * p})`, transformOrigin: "100% 0" }}>
      <div style={{ fontSize: 28, color: MUTE }}>{c.title}</div>
      <div style={{ fontSize: 150, fontWeight: 900, color: a, lineHeight: 1 }}>{c.big}</div>
      <div style={{ fontSize: 20, color: MUTE, marginTop: 6 }}>{c.note}</div>
    </div>
  );
  if (c.type === "chips") return (
    <div style={{ ...slide("bottom") }}>
      <div style={box}>
        <div style={{ fontSize: 26, color: MUTE, marginBottom: 12 }}>{c.title}</div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {(c.items as string[]).map((s, i) => <div key={i} style={{ fontSize: 40, fontWeight: 800, color: "#fff", background: a, borderRadius: 16, padding: "8px 22px", opacity: ease(t, c.at + i * 0.35, 0.3) }}>{s}</div>)}
        </div>
      </div>
    </div>
  );
  if (c.type === "list") return (
    <div style={{ position: "absolute", left: 28, bottom: 28, width: 520, ...box, borderLeft: `10px solid ${a}`, opacity: p, transform: `translateX(${(1 - p) * -40}px)` }}>
      <div style={{ fontSize: 28, color: MUTE, marginBottom: 8 }}>{c.title}</div>
      {(c.items as string[]).map((s, i) => <div key={i} style={{ fontSize: 46, fontWeight: 800, opacity: ease(t, c.at + i * 0.5, 0.3), textDecoration: "line-through", textDecorationColor: a, textDecorationThickness: 4 }}>{s}</div>)}
    </div>
  );
  if (c.type === "stamp") {
    const s = 1 + (1 - ease(t, c.at, 0.25)) * 0.8;
    const style: React.CSSProperties = c.pos === "top" ? { top: 50 } : { bottom: 60 };
    return <div style={{ position: "absolute", left: 0, right: 0, ...style, display: "flex", justifyContent: "center", opacity: p }}><div style={{ transform: `rotate(-5deg) scale(${s})`, border: `7px solid ${a}`, color: a, background: "rgba(255,255,255,.95)", fontSize: 58, fontWeight: 900, padding: "10px 30px", borderRadius: 16, boxShadow: "0 12px 30px rgba(0,0,0,.18)" }}>{c.title}</div></div>;
  }
  if (c.type === "doubts") {
    const items = c.items as { at: number; text: string }[];
    return (
      <div style={{ ...slide("bottom") }}>
        <div style={{ ...box, borderTop: `8px solid ${a}` }}>
          <div style={{ fontSize: 34, fontWeight: 900, color: a, marginBottom: 10 }}>{c.title}</div>
          {items.map((it, i) => {
            const q = ease(t, it.at, 0.35), live = t >= it.at && (i === items.length - 1 || t < items[i + 1].at);
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, padding: "10px 0", opacity: q, transform: `translateX(${(1 - q) * 30}px)` }}>
                <div style={{ width: 56, height: 56, borderRadius: 28, background: live ? a : "#e9e4dc", color: live ? "#fff" : MUTE, fontSize: 32, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
                <div style={{ fontSize: 40, fontWeight: live ? 800 : 600, color: live ? INK : "#6b655c" }}>{it.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
};

const Main: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  let ci = 0; SP.chapters.forEach((c, k) => { if (t >= c.at) ci = k; });
  const ch = SP.chapters[ci], prev = SP.chapters[Math.max(0, ci - 1)];
  const mix = ci === 0 ? 1 : ease(t, ch.at, 0.6);
  const end = ease(t, SP.ending.at, 0.8);
  const cc = (() => { const d = t - ch.at; if (d < 0 || d > 2.0) return null; return (1 - ease(t, ch.at, 0.32)) * BOARD.w - ease(t, ch.at + 1.55, 0.38) * BOARD.w; })();
  const videos = SP.cards.filter((c) => c.type === "video");
  const overlays = SP.cards.filter((c) => c.type !== "video");
  const hasArt = SP.cards.some((c) => c.type !== "stamp" && t >= c.at && t < c.until);
  const speakerOnBoard = IN.mode === "raw" && !hasArt && cc === null && end === 0;
  // face card: capwise grows to full frame at the end; burned grows to a centred card (its source is small)
  const full = IN.mode !== "burned";
  const fx = interpolate(end, [0, 1], [44, full ? 0 : 260]), fy = interpolate(end, [0, 1], [1100, full ? 0 : 260]);
  const fw = interpolate(end, [0, 1], [240, full ? W : 560]), fh = interpolate(end, [0, 1], [320, full ? H : 746]);
  const audio = IN.mode !== "burned" ? "audio.m4a" : IN.src.file;
  const cap = IN.mode !== "burned" ? CAPS.find((c) => t >= c.start && t < c.end + (IN.mode === "capwise" ? 0.15 : 0)) : null;  // capwise: bridge the tiny gaps between caption segments so the pill does not blink
  return (
    <AbsoluteFill style={{ background: ci === 0 ? ch.bg : `color-mix(in srgb, ${ch.bg} ${mix * 100}%, ${prev.bg})`, fontFamily: FONT, color: INK, overflow: "hidden" }}>
      <Audio src={staticFile(audio)} />
      <div style={{ position: "absolute", right: -10, bottom: -80, fontSize: 500, fontWeight: 900, color: "rgba(0,0,0,.045)", lineHeight: 1 }}>{String(ci + 1).padStart(2, "0")}</div>
      <div style={{ position: "absolute", left: 44, top: 34, fontSize: 24, color: MUTE, letterSpacing: 3 }}>{SP.series} · {SP.topic}</div>
      <div style={{ position: "absolute", left: 44, top: 74, fontSize: 44, fontWeight: 800, opacity: 1 - end }}><span style={{ color: ch.acc }}>第 {ci + 1} 章</span>　{ch.title}</div>
      <div style={{ position: "absolute", right: 44, top: 40, display: "flex", gap: 8, alignItems: "center", opacity: 1 - end }}>
        {SP.chapters.map((c, k) => {
          const next = SP.chapters[k + 1]?.at ?? DUR, done = k < ci ? 1 : k === ci ? clamp((t - c.at) / (next - c.at)) : 0;
          return <div key={k} style={{ width: 60, height: 8, borderRadius: 4, background: "rgba(0,0,0,.1)", overflow: "hidden" }}><div style={{ width: `${done * 100}%`, height: "100%", background: ch.acc }} /></div>;
        })}
        <div style={{ fontSize: 22, color: MUTE, marginLeft: 6 }}>{ci + 1} / {SP.chapters.length}</div>
      </div>

      <div style={{ position: "absolute", left: BOARD.x, top: BOARD.y, width: BOARD.w, height: BOARD.h, borderRadius: 30, overflow: "hidden", background: "#fff", boxShadow: "0 24px 60px rgba(40,30,20,.16)", opacity: full ? 1 : 1 - end }}>
        {/* base: the clean screen (capwise) or a clean region of the finished video (burned) */}
        {IN.mode !== "burned"
          ? (IN.display
            ? <Crop src="display.mp4" vw={IN.display.w} vh={IN.display.h} rx={0} ry={0} rw={IN.display.w} rh={IN.display.h} w={BOARD.w} h={BOARD.h} />
            : IN.mode === "raw" ? (speakerOnBoard
                ? <Crop src="camera.mp4" vw={IN.camera.w} vh={IN.camera.h} rx={IN.camera.rect[0]} ry={IN.camera.rect[1]} rw={IN.camera.rect[2]} rh={IN.camera.rect[3]} w={BOARD.w} h={BOARD.h} fit={IN.camera.fit ?? "contain"} />
                : <div style={{ position: "absolute", inset: 0, background: ch.bg }} />)
              : <>{/* camera-only project: a soft, tinted enlargement of the speaker as the board's ground */}
                <Crop src="camera.mp4" vw={IN.camera.w} vh={IN.camera.h} rx={0} ry={0} rw={IN.camera.w} rh={IN.camera.h} w={BOARD.w} h={BOARD.h} fit="cover" style={{ filter: "blur(30px) saturate(.9)", transform: "scale(1.1)" }} />
                <div style={{ position: "absolute", inset: 0, background: ch.bg, opacity: 0.55 }} />
              </>)
          : <>
              <Crop src={IN.src.file} vw={IN.src.w} vh={IN.src.h} rx={IN.boardRect[0]} ry={IN.boardRect[1]} rw={IN.boardRect[2]} rh={IN.boardRect[3]} w={BOARD.w} h={BOARD.h} fit="cover" style={{ filter: "blur(26px) brightness(.92)", transform: "scale(1.08)" }} />
              <Crop src={IN.src.file} vw={IN.src.w} vh={IN.src.h} rx={IN.boardRect[0]} ry={IN.boardRect[1]} rw={IN.boardRect[2]} rh={IN.boardRect[3]} w={BOARD.w} h={BOARD.h} />
            </>}
        {/* skill shots */}
        {videos.map((c, i) => <ShotLayer key={i} c={c} />)}
        {overlays.map((c, i) => <CardView key={i} c={c} t={t} acc={ch.acc} />)}
        {cc !== null && (
          <div style={{ position: "absolute", inset: 0, transform: `translateX(${cc}px)`, background: ch.bg, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 80px" }}>
            <div style={{ fontSize: 30, color: ch.acc, letterSpacing: 8, fontWeight: 700 }}>第 {ci + 1} 章 / 共 {SP.chapters.length} 章</div>
            <div style={{ fontSize: 210, fontWeight: 900, color: ch.acc, lineHeight: 1, marginTop: 8 }}>{String(ci + 1).padStart(2, "0")}</div>
            <div style={{ fontSize: 80, fontWeight: 900, marginTop: 18, lineHeight: 1.15 }}>{ch.title}</div>
            <div style={{ fontSize: 38, color: MUTE, marginTop: 18 }}>{ch.sub}</div>
          </div>
        )}
      </div>
      {SP.source_note && <div style={{ position: "absolute", left: 44, top: 1080, fontSize: 18, color: MUTE, opacity: 1 - end }}>{SP.source_note}</div>}

      {/* face, always on */}
      <div style={{ position: "absolute", left: fx, top: fy, width: fw, height: fh, opacity: speakerOnBoard ? 0 : 1, borderRadius: interpolate(end, [0, 1], [26, full ? 0 : 26]), overflow: "hidden", border: full && end > 0.98 ? "none" : "6px solid #fff", boxShadow: full && end > 0.98 ? "none" : `0 16px 40px rgba(0,0,0,.25), 0 0 0 3px ${ch.acc}` }}>
        {IN.mode !== "burned"
          ? <Crop src="camera.mp4" vw={IN.camera.w} vh={IN.camera.h} rx={IN.camera.rect[0]} ry={IN.camera.rect[1]} rw={IN.camera.rect[2]} rh={IN.camera.rect[3]} w={fw} h={fh} fit={IN.camera.fit ?? "cover"} />
          : <Crop src={IN.src.file} vw={IN.src.w} vh={IN.src.h} rx={IN.faceRect[0]} ry={IN.faceRect[1]} rw={IN.faceRect[2]} rh={IN.faceRect[3]} w={fw} h={fh} fit="cover" />}
        {IN.mode !== "burned" && SP.ending.camera_hold !== undefined && t >= SP.ending.camera_hold && (
          <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            <Img src={staticFile("camera_hold.jpg")} style={{ position: "absolute", height: fh, width: fh * IN.camera.w / IN.camera.h, left: fw / 2 - ((IN.camera.rect[0] + IN.camera.rect[2] / 2) * fh / IN.camera.h), top: 0, maxWidth: "none" }} />
          </div>
        )}
      </div>

      {/* captions: real text (capwise) or the video's own caption strip (burned) */}
      {cap && (
        <div style={{ position: "absolute", left: interpolate(end, [0, 1], [312, 60]), right: interpolate(end, [0, 1], [40, 60]), top: interpolate(end, [0, 1], [1160, 1210]), minHeight: 120, borderRadius: 22, background: "rgba(17,17,17,.92)", color: "#fff", fontSize: 44, fontWeight: 700, lineHeight: 1.35, padding: "18px 28px", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", boxShadow: "0 12px 30px rgba(0,0,0,.25)" }}>
          <div><Highlight text={cap.text} /></div>
        </div>
      )}
      {IN.mode === "burned" && (
        <div style={{ position: "absolute", left: 312, top: 1188, width: 728, height: 127, borderRadius: 22, overflow: "hidden", background: "#111", boxShadow: "0 12px 30px rgba(0,0,0,.2)" }}>
          <Crop src={IN.src.file} vw={IN.src.w} vh={IN.src.h} rx={IN.captionRect[0]} ry={IN.captionRect[1]} rw={IN.captionRect[2]} rh={IN.captionRect[3]} w={728} h={127} />
        </div>
      )}
      {end < 1 && ci < SP.chapters.length - 1 && <div style={{ position: "absolute", left: 316, top: 1338, fontSize: 22, color: MUTE, opacity: 1 - end }}>下一章 · {SP.chapters[ci + 1].title}</div>}

      {end > 0 && (
        <>
          <div style={{ position: "absolute", left: 0, right: 0, top: 80, textAlign: "center", opacity: end }}>
            <span style={{ fontSize: 50, fontWeight: 900, color: full ? "#fff" : INK, background: full ? "rgba(0,0,0,.55)" : "transparent", padding: "10px 26px", borderRadius: 16 }}>{SP.ending.title ?? SP.series}</span>
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: full ? 1060 : 1030, display: "flex", justifyContent: "center", gap: 18 }}>
            {SP.ending.chips.map((w, i) => {
              const q = ease(t, SP.ending.at + 0.5 + i * 0.35, 0.3);
              return <div key={w} style={{ fontSize: 52, fontWeight: 900, color: "#fff", background: ["#c8443a", "#2563eb", "#15803d"][i % 3], padding: "10px 26px", borderRadius: 18, transform: `translateY(${(1 - q) * 40}px)`, opacity: q }}>{w}</div>;
            })}
          </div>
          {SP.ending.sources && <div style={{ position: "absolute", left: 40, right: 40, top: 1370, textAlign: "center", fontSize: 22, color: full ? "#eee" : MUTE, opacity: ease(t, SP.ending.at + 2, 0.5) }}>{SP.ending.sources}</div>}
        </>
      )}
    </AbsoluteFill>
  );
};

// one skill shot on the board, playing from its own start (plus offset) during [at, until)
const ShotLayer: React.FC<{ c: Card }> = ({ c }) => {
  const vw = c.w ?? 1080, vh = c.h ?? 1440, rh = vh - (c.cropBottom ?? (vh === 1440 ? 190 : 0));
  const from = S(c.offset ?? 0);
  return (
    <Sequence from={S(c.at)} durationInFrames={Math.max(1, S(c.until) - S(c.at))} layout="none">
      <div style={{ position: "absolute", inset: 0 }}>
        <Crop src={c.file!} vw={vw} vh={vh} rx={0} ry={0} rw={vw} rh={rh} w={BOARD.w} h={BOARD.h} fit="cover" startFrom={from} style={{ filter: "blur(26px) saturate(1.1) brightness(1.04)", transform: "scale(1.08)" }} />
        <Crop src={c.file!} vw={vw} vh={vh} rx={0} ry={0} rw={vw} rh={rh} w={BOARD.w} h={BOARD.h} startFrom={from} />
      </div>
    </Sequence>
  );
};

registerRoot(() => <Composition id="Main" component={Main} width={W} height={H} fps={FPS} durationInFrames={Math.round(DUR * FPS)} />);
