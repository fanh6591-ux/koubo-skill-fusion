"""Original paper-filter insert. No external animation engine or network required.

This is one configurable scene, not an implementation of Kid-papercraft/Anidoodle.
"""
import hashlib
import json
import math
import os
from pathlib import Path
import random
import subprocess


def find_font():
    candidates = [os.environ.get('KSF_FONT', ''),
                  '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
                  '/usr/share/fonts/opentype/noto/NotoSansCJKsc-Regular.otf',
                  '/System/Library/Fonts/PingFang.ttc',
                  '/System/Library/Fonts/Hiragino Sans GB.ttc']
    return next((p for p in candidates if p and Path(p).is_file()), None)


def validate_scene(s):
    if not isinstance(s, dict) or s.get('template') != 'paper-filter':
        raise ValueError('Scene must use template paper-filter')
    for key, limit in [('title', 14), ('subtitle', 25), ('input_label', 8),
                       ('filter_label', 8), ('reject_label', 8), ('output_label', 8)]:
        if not isinstance(s.get(key), str) or not 0 < len(s[key]) <= limit:
            raise ValueError(f'{key} needs 1–{limit} characters to stay readable')
    for key in ['width', 'height']:
        if type(s.get(key)) is not int or not 360 <= s[key] <= 1080 or s[key] % 2:
            raise ValueError(f'{key} must be an even integer between 360 and 1080')
    if type(s.get('duration')) not in (int, float) or not math.isfinite(s['duration']) or not 6 <= s['duration'] <= 30:
        raise ValueError('duration must be finite, 6–30 seconds')
    if s.get('fps') != 30:
        raise ValueError('Only 30 fps is supported (on-twos motion)')
    return s


class PaperScene:
    def __init__(self, scene):
        from PIL import Image, ImageDraw, ImageFont, ImageFilter
        self.I, self.D, self.F, self.Filt = Image, ImageDraw, ImageFont, ImageFilter
        self.s = validate_scene(scene)
        font = find_font()
        if not font:
            raise ValueError('Chinese font missing: install Noto Sans CJK or set KSF_FONT')
        self.font = font
        self.cache = {}
        # Draw on a fixed design canvas; edges and fibres stay fixed to each piece.
        self.bg = Image.new('RGB', (720, 960), '#eee5d4')
        d = ImageDraw.Draw(self.bg); r = random.Random(73)
        for _ in range(10000):
            x, y = r.randrange(720), r.randrange(960)
            c = r.choice(['#e6ddcc', '#f4ecdd', '#e8dfcf'])
            d.line((x, y, x + r.randrange(1, 5), y), fill=c)

    def font_at(self, size):
        return self.F.truetype(self.font, size)

    def card(self, w, h, color, seed, label='', size=27):
        key = (w,h,color,seed,label,size)
        if key in self.cache:
            return self.cache[key]
        im = self.I.new('RGBA', (w+40, h+40))
        mask = self.I.new('L', im.size)
        d = self.D.Draw(mask); r = random.Random(seed)
        pts = []
        for x in range(18,w+20,7): pts.append((x,20+r.randint(-3,3)))
        for y in range(20,h+20,7): pts.append((w+20+r.randint(-3,3),y))
        for x in range(w+20,18,-7): pts.append((x,h+20+r.randint(-3,3)))
        for y in range(h+20,18,-7): pts.append((20+r.randint(-3,3),y))
        d.polygon(pts,fill=255)
        core = mask.filter(self.Filt.MaxFilter(5))
        im.paste(self.I.new('RGBA', im.size, '#fffaf0'), (0,0), core)
        face = self.I.new('RGBA', im.size, color); f = self.D.Draw(face)
        for _ in range(w*h//35):
            x,y = r.randrange(im.width),r.randrange(im.height)
            f.line((x,y,x+r.randint(1,6),y+r.choice([-1,0,1])), fill=r.choice(['#ffffff22','#37261c18']), width=1)
        im.paste(face,(0,0),mask)
        if label:
            self.D.Draw(im).text((im.width//2,im.height//2),label,font=self.font_at(size),anchor='mm',fill='#302e28')
        self.cache[key] = im
        return im

    def paste(self, frame, piece, x, y, angle=0, lift=1):
        # Rotate the paper texture and torn border together, then cast a soft shadow.
        p = piece.rotate(angle, resample=self.I.Resampling.BICUBIC, expand=True)
        x,y = round(x-p.width/2),round(y-p.height/2)
        shadow = self.I.new('RGBA', p.size, '#392d2145')
        shadow.putalpha(p.getchannel('A').point(lambda a: int(a*.23)).filter(self.Filt.GaussianBlur(3)))
        frame.paste(shadow,(x+round(4*lift),y+round(7*lift)),shadow)
        frame.paste(p,(x,y),p)

    def frame(self, number):
        s = self.s; tick = number//2; t = tick*2/30/s['duration']
        f = self.bg.copy(); d = self.D.Draw(f)
        d.text((42,47),'PAPER LAB / 01',font=self.font_at(19),fill='#8c5946')
        d.text((40,83),s['title'],font=self.font_at(42),fill='#292e2b')
        d.text((42,151),s['subtitle'],font=self.font_at(22),fill='#696c61')
        d.line((42,197,678,197),fill='#c2b9a7',width=2)
        r = random.Random(tick+991)
        jitter = lambda: r.uniform(-1.5,1.5)
        # Three distinct physical actions: collect, reject, keep.
        move = max(0,min(1,(t-.21)/.23)); move=1-(1-move)**3
        for i,c in enumerate(['#b6c6d3','#dbbd91','#c4c9a4']):
            x = (155+i*205)*(1-move)+360*move
            y = 290+move*130
            card = self.card(135,110,c,10+i)
            self.paste(f,card,x+jitter(),y+jitter(),(-8+i*8)*(1-move)+jitter(),1.2)
            if move < .4:
                ld=self.D.Draw(f)
                for j in range(3):ld.line((x-36,y-23+j*17,x+34,y-23+j*17),fill='#787c70',width=2)
        if t>.04:
            self.paste(f,self.card(160,44,'#f4eddc',25,s['input_label'],23),360,366-40*move,-2)
        # Layered cut-paper funnel with visible white core and fixed fibrous face.
        funnel=self.I.new('RGBA',(270,190)); fd=self.D.Draw(funnel)
        points=[(8,10),(261,13),(174,110),(174,170),(97,190),(97,112)]
        fd.polygon(points,fill='#fff9e8');fd.polygon([(15,17),(254,20),(168,107),(168,166),(103,182),(103,108)],fill='#728c89')
        rr=random.Random(557)
        for _ in range(250):
            x,y=rr.randint(18,248),rr.randint(23,90)
            if funnel.getpixel((x,y))[3]:fd.line((x,y,x+3,y),fill='#94a7a0')
        self.paste(f,funnel,360+jitter(),496+jitter(),jitter()*.35)
        self.paste(f,self.card(145,43,'#efe9d6',28,s['filter_label'],23),360,477,-2)
        reject=max(0,min(1,(t-.45)/.17))
        if reject>0:
            self.paste(f,self.card(130,60,'#d6a196',64,s['reject_label'],21),350-reject*205,540+reject*95,-reject*18+jitter())
            self.D.Draw(f).line((75,675,212,640),fill='#b55743',width=4)
        keep=max(0,min(1,(t-.62)/.15))
        if keep>0:
            self.paste(f,self.card(290,121,'#a5b8a1',80,s['output_label'],34),415+jitter(),660+(1-keep)*(-65),2+jitter()*.3,1+(1-keep)*2)
            if keep>.7:
                dd=self.D.Draw(f); dd.line((510,718,524,733,556,693),fill='#46715d',width=6)
        labels=['收集线索','筛掉噪声','保留依据']
        active=0 if t<.4 else (1 if t<.65 else 2)
        for i,label in enumerate(labels):
            self.paste(f,self.card(165,47,'#c8aa7d' if active==i else '#e5daca',100+i,label,24),157+i*204,835,-1 if i%2 else 1)
        self.D.Draw(f).text((360,920),'原创纸艺示意 · 可替换文案 · 无配音',font=self.font_at(18),anchor='mm',fill='#77796c')
        return f.resize((s['width'],s['height']),self.I.Resampling.LANCZOS)


def render(scene, output):
    scene=validate_scene(scene); output=Path(output).resolve()
    if output.exists():
        raise ValueError('Output exists; choose a new filename')
    painter=PaperScene(scene)
    output.parent.mkdir(parents=True,exist_ok=True)
    n=round(scene['duration']*30)
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-n','-f','rawvideo',
         '-pixel_format','rgb24','-video_size',f"{scene['width']}x{scene['height']}",'-framerate','30',
         '-i','pipe:0','-an','-c:v','libx264','-threads','1','-preset','fast','-crf','20',
         '-pix_fmt','yuv420p','-movflags','+faststart',str(output)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        for i in range(n):proc.stdin.write(painter.frame(i).tobytes())
        proc.stdin.close()
        if proc.wait()!=0:raise ValueError('FFmpeg failed; output is incomplete')
    except BaseException:
        proc.kill();proc.wait()
        raise
    # Emit representative proof frames (not a claim of independent visual review).
    frames=[]
    for sec in [1,5,10]:
        tick=min(n-1,round(sec/12*scene['duration']*30))
        path=output.with_name(output.stem+f'-frame-{tick:04d}.png')
        painter.frame(tick).save(path);frames.append(path.name)
    receipt={'engine':'original-python-pillow','scene':scene,'frames':n,'audio':False,
             'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'review_frames':frames,
             'visual_review':'pending; inspect fibres, torn edge, shadow, legibility and on-twos motion'}
    output.with_suffix('.receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'output':str(output),'frames':n,'audio':False},ensure_ascii=False))
