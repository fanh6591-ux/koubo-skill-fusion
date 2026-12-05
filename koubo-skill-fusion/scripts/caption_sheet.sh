#!/usr/bin/env bash
# Per-second burned-caption contact sheets, so the transcript can be read straight off the picture.
#   bash caption_sheet.sh <video> <out_dir> [crop=W:H:X:Y] [cols=4] [rows=16]
# Each sheet holds cols*rows seconds, row-major: second = sheet*cols*rows + row*cols + col.
# Default crop is the bottom-middle band where most talking-head captions sit; adjust it after
# looking at one frame (ffmpeg -ss 20 -i video -frames:v 1 probe.png).
set -euo pipefail
VIDEO="${1:?video}"; OUT="${2:?out_dir}"; CROP="${3:-}"; COLS="${4:-4}"; ROWS="${5:-16}"
mkdir -p "$OUT/cap"
if [ -z "$CROP" ]; then
  read -r W H < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=' ':p=0 "$VIDEO")
  CROP="${W}:$((H / 10)):0:$((H * 72 / 100))"
fi
ffmpeg -v error -y -i "$VIDEO" -vf "fps=1,crop=${CROP},scale=332:-2" "$OUT/cap/%04d.png"
N=$(ls "$OUT/cap" | wc -l | tr -d ' '); PER=$((COLS * ROWS)); S=0; i=0
while [ $S -lt "$N" ]; do
  ffmpeg -v error -y -framerate 1 -start_number $((S + 1)) -i "$OUT/cap/%04d.png" -frames:v 1 \
    -vf "tile=${COLS}x${ROWS}:padding=2:color=red" "$OUT/sheet${i}.png"
  echo "sheet${i}.png = seconds $S..$((S + PER - 1))"
  S=$((S + PER)); i=$((i + 1))
done
