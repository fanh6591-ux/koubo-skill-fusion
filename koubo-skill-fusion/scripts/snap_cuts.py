"""Snap candidate cut points (seconds) to the nearest pause, so no cut lands inside a word.
    python3 -I snap_cuts.py <video> 14 28 50 85 ... [--db -32] [--min 0.18]
Prints each target, the pause it snapped to, and the cut (pause midpoint)."""
import re, subprocess, sys

args = sys.argv[1:]
db, mn = '-32', '0.18'
if '--db' in args: i = args.index('--db'); db = args[i + 1]; del args[i:i + 2]
if '--min' in args: i = args.index('--min'); mn = args[i + 1]; del args[i:i + 2]
video, targets = args[0], [float(x) for x in args[1:]]
err = subprocess.run(['ffmpeg', '-i', video, '-vn', '-af', f'silencedetect=n={db}dB:d={mn}', '-f', 'null', '-'],
                     capture_output=True, text=True).stderr
starts = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', err)]
ends = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', err)]
pauses = list(zip(starts, ends))
if not pauses: sys.exit('no pauses found; try --db -28 or --min 0.12')
for t in targets:
    s, e = min(pauses, key=lambda p: abs((p[0] + p[1]) / 2 - t))
    print(f'target {t:8.2f} -> pause {s:8.2f}-{e:8.2f}  cut {((s + e) / 2):8.2f}')
