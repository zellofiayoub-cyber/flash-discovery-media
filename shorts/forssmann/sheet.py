# composite character stills (PNG, alpha) over plates -> contact sheet. usage: python3 sheet.py <stills dir> <plates dir> out.jpg f1,f2,...
import sys, os, re
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
sd, pd, out, frames = sys.argv[1], sys.argv[2], sys.argv[3], [int(x) for x in sys.argv[4].split(',')]
src = open(os.path.expanduser('~/studio/src/videos/forssmann/Film.tsx')).read()
shots = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split(';')[0])]
def plate_of(f):
    p = shots[0][1]
    for a, b in shots:
        if a <= f: p = b
    return p
W, H = 270, 480; cols = min(6, len(frames)); rows = (len(frames) + cols - 1) // cols
S = Image.new('RGB', (W * cols, H * rows), 'white'); d = ImageDraw.Draw(S)
for i, f in enumerate(frames):
    p = plate_of(f); pp = os.path.join(pd, p + '.png'); pl = Image.open(pp).convert('RGBA').resize((540, 960)) if os.path.exists(pp) else Image.new('RGBA', (540, 960), (90, 90, 90, 255))
    ch = Image.open(os.path.join(sd, f'x_{f:04d}.png')).convert('RGBA').resize((540, 960))
    im = Image.alpha_composite(pl, ch).convert('RGB').resize((W, H))
    S.paste(im, ((i % cols) * W, (i // cols) * H)); d.text(((i % cols) * W + 6, (i // cols) * H + 6), f'{f} {p}', fill='red')
S.save(out, quality=88); print(out)
