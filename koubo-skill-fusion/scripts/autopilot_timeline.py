"""Pure timeline helpers. All source times refer to analysis/source.mp4 (30 fps)."""
import math

FPS = 30


def number(value):
    if isinstance(value, bool) or not isinstance(value, (float, int)) or not math.isfinite(value):
        raise ValueError(f"Expected finite timestamp/number, got {value!r}")
    return float(value)


def validate_transcript(data, duration):
    segments = data.get("segments")
    if not isinstance(segments, list) or not segments:
        raise ValueError("No recognized speech; do not fabricate a transcript")
    previous = 0.0
    for seg in segments:
        start, end = number(seg["start"]), number(seg["end"])
        if not 0 <= start < end <= duration + 0.05 or start < previous - 0.05:
            raise ValueError("Invalid or overlapping ASR segment timestamps")
        previous = end
        if not isinstance(seg.get("text"), str) or not seg["text"].strip():
            raise ValueError("Empty ASR text")
        last_word = start
        for word in seg.get("words", []):
            a, b = number(word["start"]), number(word["end"])
            if not start - 0.05 <= a <= b <= end + 0.05 or a < last_word - 0.05:
                raise ValueError("Invalid word timestamps")
            if not isinstance(word.get("text"), str):
                raise ValueError("Word text must be a string")
            last_word = b


def make_timeline(plan, transcript, silences, frame_count):
    """Validate deletions, then return a monotonic, frame-aligned keep map."""
    duration = frame_count / FPS
    if abs(number(plan["source_duration"]) - duration) > 1 / FPS + 0.001:
        raise ValueError("Plan duration does not match this source")
    validate_transcript(transcript, duration)
    units = [w for seg in transcript["segments"] for w in (seg.get("words") or [seg])]
    cuts, audit = [], []
    for cut in plan.get("cuts", []):
        a, b = number(cut["start"]), number(cut["end"])
        if not 0 <= a < b <= duration:
            raise ValueError("Cut is out of range")
        # Round inward: never delete more material than the reviewed plan requested.
        first, last = math.ceil(a * FPS - 1e-7), math.floor(b * FPS + 1e-7)
        a, b = first / FPS, last / FPS
        if last - first < 3:
            raise ValueError("Cut must contain at least three complete frames")
        kind = cut.get("kind")
        if kind not in ("silence", "retake", "filler"):
            raise ValueError("Cut kind must be silence, retake, or filler")
        if not isinstance(cut.get("reason"), str) or not cut["reason"].strip():
            raise ValueError("Every cut requires an explicit reason")
        confidence = number(cut.get("confidence", 0))
        if not 0.95 <= confidence <= 1:
            raise ValueError("Keep uncertain material (cut confidence must be >= 0.95)")
        if kind == "silence":
            if not any(a >= s["start"] + 0.1 - 1e-6 and b <= s["end"] - 0.1 + 1e-6
                       for s in silences):
                raise ValueError("Silence cut needs measured silence and 100 ms edge handles")
            if any(w["start"] < b and w["end"] > a for w in units):
                raise ValueError("Silence cut overlaps recognized speech")
        else:
            if not isinstance(cut.get("evidence"), str) or not cut["evidence"].strip():
                raise ValueError("Retake/filler deletion needs listened-to evidence")
            if any(w["start"] + 0.001 < t < w["end"] - 0.001 for w in units for t in (a, b)):
                raise ValueError("Cut boundary splits a spoken word/segment")
        cuts.append((first, last))
        audit.append({**cut, "start": a, "end": b})
    cuts.sort()
    if any(left[1] > right[0] for left, right in zip(cuts, cuts[1:])):
        raise ValueError("Overlapping cuts")
    keep, cursor, output = [], 0, 0
    for first, last in cuts + [(frame_count, frame_count)]:
        if first > cursor:
            keep.append({"source_start_frame": cursor, "source_end_frame": first,
                         "source_start": cursor / FPS, "source_end": first / FPS,
                         "output_start": output / FPS, "output_end": (output + first - cursor) / FPS})
            output += first - cursor
        cursor = last
    if output < FPS:
        raise ValueError("Plan leaves less than one second of video")
    return {"fps": FPS, "source_duration": duration, "duration": output / FPS,
            "duration_frames": output, "keep": keep, "cuts": sorted(audit, key=lambda c: c["start"])}


def remap_captions(transcript, timeline, max_chars=18, max_seconds=3.5):
    captions = []
    for span in timeline["keep"]:
        offset = span["output_start"] - span["source_start"]
        for seg in transcript["segments"]:
            words = []
            for word in seg.get("words") or [seg]:
                a = max(word["start"], span["source_start"])
                b = min(word["end"], span["source_end"])
                if b > a:
                    words.append({**word, "start": round(a + offset, 6), "end": round(b + offset, 6)})
            chunk = []
            for word in words:
                if chunk and (len("".join(w["text"] for w in chunk)) + len(word["text"]) > max_chars
                              or word["end"] - chunk[0]["start"] > max_seconds
                              or word["start"] - chunk[-1]["end"] > 0.6):
                    captions.append(_caption(chunk)); chunk = []
                chunk.append(word)
            if chunk:
                captions.append(_caption(chunk))
    return {"duration": timeline["duration"], "captions": captions}


def _caption(words):
    return {"start": words[0]["start"], "end": words[-1]["end"],
            "text": "".join(w["text"] for w in words).strip(), "words": words}


def srt_text(captions):
    def stamp(seconds):
        ms = max(0, round(seconds * 1000))
        hours, ms = divmod(ms, 3600000)
        minutes, ms = divmod(ms, 60000)
        seconds, ms = divmod(ms, 1000)
        return f"{hours:02}:{minutes:02}:{seconds:02},{ms:03}"
    return "\n".join(f"{i}\n{stamp(c['start'])} --> {stamp(c['end'])}\n{c['text']}\n"
                     for i, c in enumerate(captions, 1))
