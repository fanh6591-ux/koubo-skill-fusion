"""Original line-art illustrations for the 'why not' hand-drawn insert.
Clean black ink outlines (round caps) + flat marker fills, so sweety's draw-v3 engine can trace
the ink stroke by stroke and then colour by marker. Writes one HTML page per image; Chrome
screenshots them to transparent PNGs."""
import os, sys
OUT = sys.argv[1]
INK = 'stroke="#2a2622" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"'

ART = {
 # 场景 / 产品 / 项目
 'cards': (900, 230, f'''
  <g {INK}>
   <path d="M60 210 V110 L120 70 V110 L180 70 V110 L240 70 V210 Z" fill="#9fd3c7"/>
   <path d="M195 85 V30 H225 V68" fill="#e8604c"/>
   <rect x="85" y="140" width="40" height="36" fill="#fff4cf"/><rect x="170" y="140" width="40" height="36" fill="#fff4cf"/>
   <path d="M360 110 L450 70 L540 110 L540 205 L450 225 L360 205 Z" fill="#f2b765"/>
   <path d="M360 110 L450 150 L540 110 M450 150 V225" fill="none"/>
   <path d="M415 90 L505 130" fill="none"/>
   <path d="M650 90 H730 L755 115 H850 V215 H650 Z" fill="#8ec5e8"/>
   <path d="M650 135 H850" fill="none"/>
  </g>'''),
 # the sieve: ideas and noise poured in, one bulb gets through
 'sieve': (820, 560, f'''
  <g {INK}>
   <path d="M700 170 L800 150" fill="none"/>
   <path d="M90 170 H710 Q690 420 400 440 Q110 420 90 170 Z" fill="#d9dde3"/>
   <ellipse cx="400" cy="170" rx="310" ry="34" fill="#eef0f2"/>
   <circle cx="300" cy="380" r="9" fill="#ffffff"/><circle cx="360" cy="400" r="9" fill="#ffffff"/>
   <circle cx="440" cy="400" r="9" fill="#ffffff"/><circle cx="500" cy="380" r="9" fill="#ffffff"/>
   <circle cx="400" cy="330" r="9" fill="#ffffff"/>
   <circle cx="220" cy="95" r="44" fill="#fff2b0"/><path d="M200 138 H240 V160 H200 Z" fill="#b9bec6"/>
   <circle cx="560" cy="88" r="44" fill="#fff2b0"/><path d="M540 131 H580 V153 H540 Z" fill="#b9bec6"/>
   <path d="M300 120 l18 -30 l18 30 l18 -30 l18 30 l18 -30 l18 30" fill="none" stroke="#8a8f96"/>
   <path d="M640 60 q20 -30 40 0 t40 0" fill="none" stroke="#8a8f96"/>
   <path d="M110 70 q20 -30 40 0 t40 0" fill="none" stroke="#8a8f96"/>
   <circle cx="400" cy="495" r="32" fill="#f6c945"/><path d="M385 527 H415 V545 H385 Z" fill="#b9bec6"/>
   <path d="M352 470 L332 458 M448 470 L468 458 M400 448 V430" fill="none" stroke="#e39b1f"/>
  </g>'''),
 # 不赚钱: an open wallet with nothing inside
 'wallet': (320, 230, f'''
  <g {INK}>
   <path d="M30 70 H270 V205 H30 Z" fill="#c98b5a"/>
   <path d="M30 70 L60 25 H250 L270 70" fill="#a8703f"/>
   <path d="M215 115 H290 V165 H215 Z" fill="#e7b183"/><circle cx="240" cy="140" r="8" fill="#2a2622"/>
   <path d="M70 130 q25 25 50 0" fill="none" stroke="#5d3f22"/>
  </g>'''),
 # 是假的: a shop front that is only a board, propped up by sticks behind it
 'facade': (360, 260, f'''
  <g {INK}>
   <path d="M250 60 L330 235 M200 140 L330 235" fill="none" stroke="#8a6a44"/>
   <path d="M30 235 H340" fill="none"/>
   <path d="M40 60 L140 15 L240 60 V235 H40 Z" fill="#f2b765"/>
   <rect x="75" y="140" width="55" height="95" fill="#8ec5e8"/>
   <rect x="155" y="105" width="55" height="45" fill="#fff4cf"/>
   <path d="M60 85 H220" fill="none" stroke="#e8604c"/>
  </g>'''),
}

for name, (w, h, body) in ART.items():
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'
    open(os.path.join(OUT, name + '.html'), 'w').write(f'<!doctype html><html><body style="margin:0;background:transparent">{svg}</body></html>')
    print(name, w, h)

cover = '''<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;width:1080px;height:1440px;background:#f7f2e7;font-family:'PingFang SC',sans-serif;position:relative;overflow:hidden">
<div style="position:absolute;left:90px;top:120px;font-size:44px;color:#6b6257;letter-spacing:6px">一天拆解一个 AI 落地场景</div>
<div style="position:absolute;left:80px;top:420px;font-size:170px;font-weight:900;color:#2a2622;line-height:1;white-space:nowrap">Why not？</div>
<div style="position:absolute;left:96px;top:690px;height:34px;width:640px;background:#f6c945;opacity:.75"></div>
<div style="position:absolute;left:96px;top:660px;font-size:64px;font-weight:800;color:#2a2622">帮你否决掉很多噪音</div>
<div style="position:absolute;left:96px;top:1120px;font-size:46px;color:#e8604c;font-weight:700">回答不上来：要么不赚钱，要么是假的</div>
</body></html>'''
open(os.path.join(OUT, 'cover.html'), 'w').write(cover)
