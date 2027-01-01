import json, re
from PIL import ImageFont
W = json.load(open('../voice/words.json'))
for w in W: w['w'] = w['w'].replace('three-hundred-mile-an-hour', '300-MPH').replace('1995,', '1995,')
SC = 2560 / 1920
FS = int(124 * SC); MV = int(330 * SC); WMAX = 1440 * 0.86
font = ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', FS)
def ts(t): h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f"{h}:{m:02d}:{s:05.2f}"
groups = []; cur = []
for w in W:
    cur.append(w)
    if re.search(r'[\.\,\?\!:…]$', w['w']) or len(cur) == 3: groups.append(cur); cur = []
if cur: groups.append(cur)
clean = lambda s: s.replace('...', '…').upper()
ev = []
for gi, g in enumerate(groups):
    gend = groups[gi + 1][0]['s'] if gi + 1 < len(groups) else g[-1]['e'] + 0.6
    gend = min(gend, g[-1]['e'] + 0.6)
    for i, w in enumerate(g):
        a = w['s']; b = g[i + 1]['s'] if i + 1 < len(g) else gend
        parts = [("{\\c&H3ADCFF&}" + clean(x['w']) + "{\\c&HFFFFFF&}") if j == i else clean(x['w']) for j, x in enumerate(g)]
        txt = ' '.join(parts)
        width = font.getlength(' '.join(clean(x['w']) for x in g))
        if width > WMAX and len(g) > 1:  # break into two lines
            k = len(g) // 2 + (len(g) % 2); txt = ' '.join(parts[:k]) + '\\N' + ' '.join(parts[k:])
        ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{txt}")
hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1440
PlayResY: 2560
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Hook,Poppins,{int(150*SC/1.333)},&H0038DCFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,{int(11*SC)},{int(4*SC)},8,60,60,{int(150*SC)},1
Style: Cap,Poppins,{FS},&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,{int(9*SC)},{int(3*SC)},2,60,60,{MV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
import os
HOOK = os.environ.get('HOOK', '')  # 12-17 loop format: big top-third hook text for the first 2.5 s
if HOOK: ev.insert(0, f"Dialogue: 1,{ts(0)},{ts(2.5)},Hook,,0,0,0,,{{\\fad(0,200)}}{HOOK}")
Q = os.environ.get('QUESTION', '')  # 12-17 rule 7: the comment question on screen for the last 2 s
END = float(os.environ.get('END', '34.0'))
if Q: ev.append(f"Dialogue: 1,{ts(END - 2.0)},{ts(END)},Hook,,0,0,0,,{{\\fad(150,0)}}{Q}")
open('captions.ass', 'w').write(hdr + '\n'.join(ev) + '\n')
print(len(ev), 'events')
