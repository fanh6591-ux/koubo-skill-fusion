#!/usr/bin/env python3
"""Validate edited-time storyboard bounds and required local assets before render."""
import argparse
import json
from pathlib import Path
import sys

from autopilot_timeline import number

CARD_TYPES = {"video", "quote", "shot", "photo", "stat", "chips", "list", "stamp", "doubts"}


def validate(master):
    spec = json.loads((master / "src/spec.json").read_text())
    captions = json.loads((master / "src/captions.json").read_text()).get("captions", [])
    duration = number(spec["duration"])
    if duration <= 0:
        raise ValueError("Invalid duration")
    for key in ("series", "topic"):
        if not isinstance(spec.get(key), str):
            raise ValueError(f"Missing {key}")
    if any(not isinstance(k, str) or not k for k in spec.get("keywords", [])):
        raise ValueError("Keywords must be nonempty strings")
    def file(name):
        if not isinstance(name, str):
            raise ValueError("Missing asset filename")
        path = master / "public" / name
        if not path.resolve().is_relative_to((master / "public").resolve()) or not path.is_file():
            raise ValueError(f"Missing or outside-public asset: {name}")
        if path.is_symlink():
            raise ValueError(f"Copy public assets instead of symlinking: {name}")
    inp = spec["input"]
    if inp["mode"] in ("raw", "capwise"):
        file("camera.mp4"); file("audio.m4a")
        cam = inp["camera"]
        x, y, w, h = map(number, cam["rect"])
        if not 0 <= x < cam["w"] or not 0 <= y < cam["h"] or w <= 0 or h <= 0 or x + w > cam["w"] or y + h > cam["h"]:
            raise ValueError("Camera crop is outside the decoded video")
        if inp.get("display"):
            file("display.mp4")
    elif inp["mode"] == "burned":
        file(inp["src"]["file"])
    else:
        raise ValueError("Unknown input mode")
    chapters = spec["chapters"]
    if not chapters or chapters[0]["at"] != 0:
        raise ValueError("First chapter must start at output second 0")
    previous = -1
    for ch in chapters:
        at = number(ch["at"])
        if not previous < at < duration:
            raise ValueError("Chapters must be ordered and inside output duration")
        for key in ("title", "sub", "bg", "acc"):
            if not isinstance(ch.get(key), str):
                raise ValueError(f"Chapter missing {key}")
        previous = at
    videos = []
    for card in spec["cards"]:
        a, b = number(card["at"]), number(card["until"])
        if not 0 <= a < b <= duration + 0.001:
            raise ValueError("Card uses invalid/output-exceeding timestamps")
        kind = card["type"]
        if kind not in CARD_TYPES:
            raise ValueError(f"Unsupported card type: {kind}; render custom effects as video cards")
        if kind == "video":
            file(card["file"]); videos.append((a, b))
            if number(card.get("offset", 0)) < 0:
                raise ValueError("Negative video offset")
        if kind in ("shot", "photo"):
            file(card["src"])
        if kind in ("chips", "list"):
            if not isinstance(card.get("items"), list) or not all(isinstance(it, str) for it in card["items"]):
                raise ValueError("chips/list items must be strings")
        if kind == "doubts":
            for it in card["items"]:
                if not a <= number(it["at"]) < b or not isinstance(it.get("text"), str):
                    raise ValueError("Doubts item lies outside its card")
    videos.sort()
    if any(a[1] > b[0] + 0.001 for a, b in zip(videos, videos[1:])):
        raise ValueError("Two main video effects overlap")
    ending = spec["ending"]
    if not 0 <= number(ending["at"]) <= duration or not isinstance(ending["chips"], list):
        raise ValueError("Invalid ending")
    if "camera_hold" in ending:
        file("camera_hold.jpg")
    previous = 0
    for cap in captions:
        a, b = number(cap["start"]), number(cap["end"])
        if not 0 <= a < b <= duration + 0.001 or a < previous - 0.05:
            raise ValueError("Caption timestamps out of order/output bounds")
        previous = b
    timeline = master / "timeline-map.json"
    if timeline.exists() and abs(json.loads(timeline.read_text())["duration"] - duration) > 0.001:
        raise ValueError("Spec duration differs from edited media duration")
    return f"PASS: {duration:.3f}s, {len(chapters)} chapters, {len(spec['cards'])} cards, {len(captions)} captions"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("master", type=Path)
    args = parser.parse_args()
    try:
        print(validate(args.master))
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.exit(f"FAIL: {exc}")
