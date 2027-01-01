# stills sheet: character-layer stills over the plates (final if rendered, else preview) at the base framing
import sys, os, re
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.expanduser('~/studio'))
src = open(os.path.expanduser('~/studio/src/videos/jupiter/Film.tsx')).read()
SH = [(int(a), b) for a, b in re.findall(r'\[(\d+), "(J\d)"', src.split('export const SHOTS')[1].split('];')[0])]
st = os.path.expanduser(f'~/studio/out/jupiter/st'); tag = sys.argv[1]; D = os.path.dirname(os.path.abspath(__file__))
fr = sorted(int(m.group(1)) for m in (re.match(rf'{tag}_(\d+)\.png', x) for x in os.listdir(st)) if m)
W, Hh = 288, 512; sheet = Image.new('RGB', (W * min(8, len(fr)), Hh * ((len(fr) + 7) // 8)))
for i, f in enumerate(fr):
    pid = [p for a, p in SH if a <= f][-1]
    pp = f'{D}/../plates/final/{pid}.png'; pp = pp if os.path.exists(pp) else f'{D}/../plates/prev/{pid}.png'
    pl = Image.open(pp).convert('RGBA').resize((720, 1280)); ch = Image.open(f'{st}/{tag}_{f:04d}.png').convert('RGBA').resize((720, 1280))
    im = Image.alpha_composite(pl, ch); cw, chh = 720 / 1.25, 1280 / 1.25; im = im.crop((int((720 - cw) / 2), int((1280 - chh) / 2), int((720 + cw) / 2), int((1280 + chh) / 2))).resize((W, Hh))
    d = ImageDraw.Draw(im); d.text((6, 6), f'{f} {pid}', fill='yellow'); sheet.paste(im.convert('RGB'), ((i % 8) * W, (i // 8) * Hh))
sheet.save(f'{D}/sheet_{tag}.jpg', quality=85); print(len(fr))
