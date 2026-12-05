"""Capwise project -> assets for the koubo-skill-fusion master template (input.mode = "capwise").

Reads a Capwise (.cap) project and the video Capwise exported, then writes into <out>/public:
  camera.mp4   the face track, retimed with the same trims + speeds Capwise used (HD, no burn-in)
  display.mp4  the screen track, retimed the same way (only when the project recorded a screen)
  audio.m4a    the exported film's audio (Capwise already enhanced the voice and applied the speed)
and into <out>/src:
  captions.json  Capwise's caption segments in output time (per-character timings), fixes applied
  spec.json      the storyboard with every phrase anchor resolved to seconds, plus the input block

Handles: several timeline segments (cuts), camera-only projects (Capwise's "Camera" recordings store the
camera feed as display.mp4 and have no screen), and a caption fix table in spec.src.json:
  "caption_fixes": {"沃克巴蒂": "WorkBuddy", "Claro": "Claude"}   (applied to on-screen captions only)

Anchors: a chapter or card can say {"phrase": "第三个"} instead of a time; it resolves to the character
where the phrase begins in the first caption (after the previous anchor) that contains it. Phrases are
matched against the fixed caption text.

usage: python3 capwise_prep.py <project.cap> <exported.mp4> <spec.src.json> <out_dir>
"""
import json, os, re, subprocess, sys

cap, exported, spec_src, out = sys.argv[1:5]
pub, src = os.path.join(out, 'public'), os.path.join(out, 'src')
os.makedirs(pub, exist_ok=True); os.makedirs(src, exist_ok=True)

cfg = json.load(open(os.path.join(cap, 'project-config.json')))
meta = json.load(open(os.path.join(cap, 'recording-meta.json')))
segs = cfg['timeline']['segments']
tracks = meta['segments'][0]
dur = sum((s['end'] - s['start']) / s['timescale'] for s in segs)
for s in segs: print(f"timeline: source {s['start']:.2f}-{s['end']:.2f} s at {s['timescale']}x")
print(f'output {dur:.2f} s')

# which file is the face, which is the screen
camera_kind = 'camera' if 'camera' in tracks else 'display'
screen_kind = 'display' if 'camera' in tracks and 'display' in tracks else None
print('face track:', camera_kind, '| screen track:', screen_kind or 'none (camera-only project)')
cfg_mtime = os.path.getmtime(os.path.join(cap, 'project-config.json'))

def retime(name, kind):
    path = os.path.join(cap, tracks[kind]['path'])
    lag = tracks[kind].get('start_time', 0.0)
    dst = os.path.join(pub, name)
    if os.path.exists(dst) and os.path.getmtime(dst) > cfg_mtime:
        print('keep', name); return
    parts = []
    for i, s in enumerate(segs):
        t0, t1, speed = s['start'], s['end'], s['timescale']
        part = os.path.join(pub, f'.{name}.part{i}.mp4')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0.0, t0 - lag):.4f}', '-t', f'{(t1 - t0):.4f}', '-i', path,
                        '-vf', f'setpts=(PTS-STARTPTS)/{speed},fps=30', '-an', '-c:v', 'libx264', '-crf', '19',
                        '-preset', 'fast', '-pix_fmt', 'yuv420p', '-t', f'{(t1 - t0) / speed:.4f}', part], check=True)
        parts.append(part)
    if len(parts) == 1:
        os.replace(parts[0], dst)
    else:
        lst = os.path.join(pub, f'.{name}.txt')
        open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', dst], check=True)
        for p in parts + [lst]: os.remove(p)
    print('wrote', name)

retime('camera.mp4', camera_kind)
if screen_kind: retime('display.mp4', screen_kind)
if not os.path.exists(os.path.join(pub, 'audio.m4a')) or os.path.getmtime(os.path.join(pub, 'audio.m4a')) < os.path.getmtime(exported):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', exported, '-vn', '-c:a', 'aac', '-b:a', '192k', os.path.join(pub, 'audio.m4a')], check=True)
print('wrote audio.m4a')

spec = json.load(open(spec_src))
fixes = spec.get('caption_fixes', {})
def fix(s):
    for a, b in fixes.items(): s = s.replace(a, b)
    return s
# captions in output time (Capwise already maps them onto the edited timeline)
caps = []
for c in cfg['timeline']['captionSegments']:
    text = fix(c['text'])
    words = c.get('words', [])
    if text != c['text']:   # characters changed: keep timing by spreading the segment evenly over the new text
        n = max(1, len(text)); d = (c['end'] - c['start']) / n
        words = [{'text': ch, 'start': c['start'] + i * d, 'end': c['start'] + (i + 1) * d} for i, ch in enumerate(text)]
    caps.append({'start': c['start'], 'end': c['end'], 'text': text, 'words': words})
json.dump({'duration': dur, 'captions': caps}, open(os.path.join(src, 'captions.json'), 'w'), ensure_ascii=False)
print('captions', len(caps), '| captions changed by fixes:', sum(1 for c, o in zip(caps, cfg['timeline']['captionSegments']) if c['text'] != o['text']))

norm = lambda s: re.sub(r'[\s，。！？、,.!?：:“”"\'（）()]', '', s).lower()
cursor = 0.0
def resolve(item):
    global cursor
    if 'at' in item and not isinstance(item['at'], dict): return item['at']
    p = norm(item['phrase'])
    for c in caps:
        if c['start'] + 0.02 >= cursor and p in norm(c['text']):
            text = norm(c['text']); i = text.index(p)
            k = 0; t = c['start']
            for w in [w for w in c['words'] if norm(w['text'])]:
                if k >= i: t = w['start']; break
                k += len(norm(w['text']))
            cursor = c['start']
            return round(t, 3)
    raise SystemExit(f'phrase not found after {cursor:.2f}s: {item["phrase"]}')

for ch in spec['chapters']: ch['at'] = resolve(ch)
for card in spec['cards']:
    cursor = 0.0
    card['at'] = resolve(card)
    if isinstance(card.get('until'), dict): card['until'] = resolve(card['until'])
    card.setdefault('until', round(card['at'] + card.get('dur', 4), 3))
    for it in card.get('items', []):
        if isinstance(it, dict) and 'phrase' in it:
            cursor = card['at']; it['at'] = resolve(it)
if 'ending' in spec:
    cursor = 0.0; spec['ending']['at'] = resolve(spec['ending'])
    hold = spec['ending'].get('camera_hold')
    if hold is not None:   # the speaker leaves the frame to stop recording: freeze the last good frame
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(hold), '-i', os.path.join(pub, 'camera.mp4'), '-frames:v', '1', '-q:v', '2', os.path.join(pub, 'camera_hold.jpg')], check=True)
spec['duration'] = dur

def probe(name):
    o = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', os.path.join(pub, name)], capture_output=True, text=True).stdout.strip().split(',')
    return int(o[0]), int(o[1])
cw, chh = probe('camera.mp4')
face_w = round(chh * 3 / 4)   # 3:4 portrait window centred on the camera frame; set input.camera.rect in spec.src.json to override
inp = spec.setdefault('input', {'mode': 'capwise'})
inp['mode'] = 'capwise'
cam = inp.setdefault('camera', {})
cam.setdefault('w', cw); cam.setdefault('h', chh); cam.setdefault('rect', [round((cw - face_w) / 2), 0, face_w, chh])
if screen_kind:
    dw, dh = probe('display.mp4'); inp.setdefault('display', {'w': dw, 'h': dh})
else:
    inp['display'] = None
json.dump(spec, open(os.path.join(src, 'spec.json'), 'w'), ensure_ascii=False, indent=1)
for ch in spec['chapters']: print(f"chapter {ch['at']:7.2f} {ch['title']}")
for c in spec['cards']: print(f"card    {c['at']:7.2f}-{c['until']:7.2f} {c['type']} {c.get('title', c.get('file', ''))}")
