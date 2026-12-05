#!/usr/bin/env python3
"""Raw video -> analysis; agent-authored cuts -> retimed Remotion assets.

Semantic analysis and shot selection are performed by the host agent, not by
keyword rules in this script. See references/autopilot.md for the full workflow.
"""
import os
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys

from autopilot_timeline import FPS, make_timeline, remap_captions, srt_text, validate_transcript


def run(args, capture=False):
    return subprocess.run([str(a) for a in args], check=True, text=True,
                          stdout=subprocess.PIPE if capture else None,
                          stderr=subprocess.PIPE if capture else None)


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def write(path, value):
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def digest(path):
    sha = hashlib.sha256()
    with open(path, "rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(block)
    return sha.hexdigest()


def probe(path, count=False):
    args = ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json"]
    if count:
        args += ["-count_frames"]
    return json.loads(run(args + [path], capture=True).stdout)


def ffmpeg(*args):
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y", *args])


def silence_intervals(stderr, duration):
    spans, start = [], None
    for match in re.finditer(r"silence_(start|end):\s*(-?[\d.]+)", stderr):
        kind, value = match.group(1), max(0, float(match.group(2)))
        if kind == "start":
            start = value
        elif start is not None:
            spans.append({"start": start, "end": min(value, duration)})
            start = None
    if start is not None and start < duration:
        spans.append({"start": start, "end": duration})
    return spans


def analyze(args):
    source, out = args.video.resolve(), args.out.resolve()
    if not source.is_file():
        raise ValueError(f"Video does not exist: {source}")
    # A new analysis directory avoids stale ASR/frames from a different upload.
    if out.exists() and any(out.iterdir()):
        raise ValueError("Analysis directory is not empty; choose a new --out")
    meta = probe(source)
    video = next((s for s in meta["streams"] if s["codec_type"] == "video"), None)
    if video is None or not any(s["codec_type"] == "audio" for s in meta["streams"]):
        raise ValueError("Input needs both a video and an audible speech track")
    if any(s.get("color_transfer") in ("smpte2084", "arib-std-b67") for s in meta["streams"]):
        raise ValueError("HDR detected: tonemap to SDR before analysis (see autopilot.md)")
    out.mkdir(parents=True, exist_ok=True)
    write(out / "original-probe.json", meta)
    # ffmpeg applies display rotation. Use normalized dimensions afterwards.
    normalized = out / "source.mp4"
    ffmpeg("-i", source, "-map", "0:v:0", "-map", "0:a:0", "-vf",
           "setpts=PTS-STARTPTS,fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1",
           "-af", "aresample=48000:async=1:first_pts=0,apad", "-shortest",
           "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p",
           "-threads", "2", "-c:a", "aac", "-b:a", "192k", normalized)
    normalized_meta = probe(normalized, count=True)
    v = next(s for s in normalized_meta["streams"] if s["codec_type"] == "video")
    frames = int(v["nb_read_frames"])
    duration = frames / FPS
    ffmpeg("-i", normalized, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", out / "speech.wav")
    # Extract modest-resolution visual evidence for the host multimodal agent.
    (out / "frames").mkdir(exist_ok=True)
    times = sorted(set([0.0, max(0, duration - 0.2)] +
                       [round(i * duration / min(24, max(1, math.ceil(duration / 10))), 3)
                        for i in range(min(24, max(1, math.ceil(duration / 10))))]))
    for i, t in enumerate(times):
        ffmpeg("-ss", t, "-i", normalized, "-frames:v", "1", "-vf", "scale=640:-2",
               out / "frames" / f"{i:03d}-{t:.3f}s.jpg")
    silence = run(["ffmpeg", "-hide_banner", "-nostdin", "-i", normalized, "-vn", "-af",
                   "silencedetect=noise=-35dB:d=0.7", "-f", "null", "-"], capture=True)
    write(out / "silences.json", silence_intervals(silence.stderr, duration))
    # Complete manifest is written only after all required analysis succeeds.
    if args.transcript:
        transcript = read(args.transcript)
        transcript["provider"] = "provided-json"
    else:
        try:
            from faster_whisper import WhisperModel
        except ImportError as exc:
            raise ValueError("Install ASR: bash scripts/install_asr.sh; use its Python interpreter") from exc
        print(f"Transcribing with {args.model}; first run may download the model", flush=True)
        model = WhisperModel(args.model, device=args.device,
                             compute_type="int8" if args.device == "cpu" else "float16",
                             cpu_threads=2,
                             download_root=str(Path(os.environ.get("KSF_HOME", str(Path.home()/".koubo-skill-fusion")))/"models/whisper"))
        segments, info = model.transcribe(str(out / "speech.wav"),
                                          language=None if args.language == "auto" else args.language,
                                          word_timestamps=True, vad_filter=True,
                                          condition_on_previous_text=False, beam_size=5)
        transcript = {"provider": "faster-whisper", "model": args.model, "language": info.language,
                      "language_probability": info.language_probability, "segments": []}
        for s in segments:
            if s.end <= s.start or not s.text.strip():
                continue
            transcript["segments"].append({"start": s.start, "end": s.end, "text": s.text.strip(),
                "avg_logprob": s.avg_logprob, "no_speech_prob": s.no_speech_prob,
                "words": [{"start": w.start, "end": w.end, "text": w.word, "probability": w.probability}
                          for w in (s.words or [])]})
    validate_transcript(transcript, duration)
    write(out / "transcript.json", transcript)
    (out / "transcript.md").write_text("# 口播转写（原片秒数，需核听专有名词与数字）\n\n" +
        "\n".join(f"- [{s['start']:.3f}–{s['end']:.3f}] {s['text']}" for s in transcript["segments"]), encoding="utf-8")
    write(out / "manifest.json", {"source": str(source), "sha256": digest(source),
          "normalized_sha256": digest(normalized), "duration": duration, "frames": frames,
          "fps": FPS, "width": v["width"], "height": v["height"], "frame_times": times})
    write(out / "edit-plan.template.json", {"source_duration": duration, "cuts": []})
    print(f"Analysis ready: {out}. Host agent must now inspect/listen, then author edit-plan.json.")


def apply(args):
    analysis, master = args.analysis.resolve(), args.master.resolve()
    manifest = read(analysis / "manifest.json")
    transcript = read(analysis / "transcript.json")
    timeline = make_timeline(read(args.plan), transcript, read(analysis / "silences.json"), manifest["frames"])
    if args.validate_only:
        print(json.dumps(timeline, ensure_ascii=False, indent=2)); return
    if master.exists() and any(master.iterdir()):
        raise ValueError("Master directory must be new; choose a new --master to preserve previous work")
    source = analysis / "source.mp4"
    if digest(source) != manifest["normalized_sha256"]:
        raise ValueError("Normalized source changed; re-analyze it")
    pub, src = master / "public", master / "src"
    pub.mkdir(parents=True, exist_ok=True); src.mkdir(parents=True, exist_ok=True)
    camera = pub / "camera.mp4"
    if not timeline["cuts"]:
        shutil.copy2(source, camera)
    else:
        filters, inputs = [], []
        for i, span in enumerate(timeline["keep"]):
            filters += [f"[0:v]trim=start_frame={span['source_start_frame']}:end_frame={span['source_end_frame']},setpts=PTS-STARTPTS[v{i}]",
                        f"[0:a]atrim=start={span['source_start']:.9f}:end={span['source_end']:.9f},asetpts=PTS-STARTPTS[a{i}]"]
            inputs += [f"[v{i}][a{i}]"]
        filters.append("".join(inputs) + f"concat=n={len(inputs)}:v=1:a=1[v][a]")
        graph = master / "trim-filter.txt"
        graph.write_text(";\n".join(filters), encoding="utf-8")
        ffmpeg("-i", source, "-filter_complex_script", graph, "-map", "[v]", "-map", "[a]",
               "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p",
               "-threads", "2", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", camera)
    rendered = probe(camera, count=True)
    actual = int(next(s for s in rendered["streams"] if s["codec_type"] == "video")["nb_read_frames"])
    if actual != timeline["duration_frames"]:
        raise ValueError(f"Trimmed frame count mismatch: {actual} vs {timeline['duration_frames']}")
    ffmpeg("-i", camera, "-vn", "-c:a", "copy", pub / "audio.m4a")
    captions = remap_captions(transcript, timeline)
    write(src / "captions.json", captions)
    (master / "captions.srt").write_text(srt_text(captions["captions"]), encoding="utf-8")
    write(master / "timeline-map.json", timeline)
    skill = Path(__file__).resolve().parent.parent
    shutil.copy2(skill / "assets/master/src/index.tsx", src / "index.tsx")
    # A valid, minimal scaffold. The host agent must replace its content with the
    # actual semantic storyboard and use only OUTPUT-time anchors thereafter.
    width, height = manifest["width"], manifest["height"]
    write(src / "spec.json", {"series": "口播解读", "topic": args.title,
          "keywords": [], "duration": timeline["duration"],
          "input": {"mode": "raw", "camera": {"w": width, "h": height,
                    "rect": [0, 0, width, height], "fit": "contain"}, "display": None},
          "chapters": [{"at": 0, "title": args.title, "sub": "", "bg": "#f4efe6", "acc": "#c8443a"}],
          "cards": [], "ending": {"at": timeline["duration"], "chips": []}})
    print(f"Edited assets ready: {master}. Write the storyboard in OUTPUT seconds, then render.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    a = commands.add_parser("analyze")
    a.add_argument("video", type=Path); a.add_argument("--out", type=Path, required=True)
    a.add_argument("--model", default="small"); a.add_argument("--language", default="zh")
    a.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    a.add_argument("--transcript", type=Path, help="Optional timed JSON for integration/testing; never required from the user")
    a.set_defaults(func=analyze)
    a = commands.add_parser("apply")
    a.add_argument("analysis", type=Path); a.add_argument("plan", type=Path)
    a.add_argument("--master", type=Path, required=True); a.add_argument("--title", default="自动口播")
    a.add_argument("--validate-only", action="store_true"); a.set_defaults(func=apply)
    args = parser.parse_args()
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            parser.error(f"Missing {tool}; install FFmpeg first")
    try:
        args.func(args)
    except (ValueError, KeyError, FileNotFoundError, subprocess.CalledProcessError) as exc:
        detail = (exc.stderr or "")[-2000:] if isinstance(exc, subprocess.CalledProcessError) else ""
        parser.exit(1, f"ERROR: {exc}\n{detail}\n")


if __name__ == "__main__":
    main()
