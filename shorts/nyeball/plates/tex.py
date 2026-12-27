# painted textures for the night-city sets: facades (albedo + emission) and LED screens. python3 tex.py
import random, math
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np
def noise(im, a, seed):
    r = np.random.default_rng(seed); w, h = im.size; n = r.normal(0, a, (h // 4 + 1, w // 4 + 1)); n = np.asarray(Image.fromarray(n.astype(np.float32)).resize((w, h), Image.BILINEAR))
    return Image.fromarray(np.clip(np.asarray(im, np.float32) + n[..., None], 0, 255).astype(np.uint8))
def facade(name, cols, rows, wall, seed, lit=0.5, arch=False, brick=False, W=1024, cell=None):
    R = random.Random(seed); cw = W / cols; ch = cell or cw * 1.45; H = int(ch * rows)
    A = Image.new('RGB', (W, H), wall); d = ImageDraw.Draw(A); E = Image.new('RGB', (W, H), 'black'); e = ImageDraw.Draw(E)
    dk = tuple(int(c * 0.72) for c in wall); lt = tuple(min(255, int(c * 1.22)) for c in wall)
    if brick:
        for y in range(0, H, 9): d.line([(0, y), (W, y)], fill=tuple(int(c * 0.86) for c in wall), width=1)
        for y in range(0, H, 9):
            for x in range((y // 9 % 2) * 11, W, 22): d.line([(x, y), (x, y + 9)], fill=tuple(int(c * 0.86) for c in wall))
    else:
        for y in range(0, H, 34): d.line([(0, y), (W, y)], fill=dk, width=2)
    for r in range(rows):
        y0 = r * ch
        if r % 4 == 3: d.rectangle([0, y0 + ch * 0.9, W, y0 + ch * 0.98], fill=lt); d.rectangle([0, y0 + ch * 0.98, W, y0 + ch], fill=dk)
        for c in range(cols):
            x0 = c * cw + cw * 0.24; x1 = (c + 1) * cw - cw * 0.24; a = y0 + ch * 0.18; b = y0 + ch * 0.8
            on = R.random() < lit; col = R.choice([(255, 190, 95), (255, 170, 70), (255, 210, 130), (235, 150, 60)]) if on else (18, 26, 44)
            k = R.uniform(0.55, 1.0) if on else 1; col = tuple(int(v * k) for v in col)
            d.rectangle([x0 - 7, a - 8, x1 + 7, b + 4], fill=lt); d.rectangle([x0 - 12, b + 2, x1 + 12, b + 10], fill=lt); d.rectangle([x0 - 12, b + 10, x1 + 12, b + 14], fill=dk)
            top = a + (cw * 0.26 if arch else 0)
            for dr, on2 in ((d, 1), (e, on)):
                if not on2: continue
                dr.rectangle([x0, top, x1, b], fill=col)
                if arch: dr.pieslice([x0, a, x1, a + cw * 0.52], 180, 360, fill=col)
            if on and R.random() < 0.6: # half-drawn blind
                for dr in (d, e): dr.rectangle([x0, top, x1, top + (b - top) * R.uniform(0.2, 0.5)], fill=tuple(int(v * 0.55) for v in col))
            for dr in (d, e): dr.line([((x0 + x1) / 2, a), ((x0 + x1) / 2, b)], fill=(24, 18, 16), width=4); dr.line([(x0, (top + b) / 2), (x1, (top + b) / 2)], fill=(24, 18, 16), width=4)
    noise(A, 9, seed).save(f'tx_{name}_a.png'); E.save(f'tx_{name}_e.png'); print(name, A.size)
facade('tower', 6, 24, (205, 190, 165), 1, 0.45, arch=False)
facade('towertop', 5, 3, (214, 198, 170), 2, 0.9, arch=True)
facade('brickA', 6, 8, (150, 62, 44), 3, 0.55, brick=True)
facade('brickB', 5, 9, (112, 58, 70), 4, 0.5, brick=True)
facade('stoneC', 7, 10, (120, 128, 150), 5, 0.5)
facade('ochreD', 6, 7, (186, 128, 62), 6, 0.55, brick=True)
# LED screens (abstract, no brands)
F = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
def screen(name, c1, c2, txt, seed, W=640, H=960):
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = 0.5 + 0.5 * np.sin(xx / W * r.uniform(2, 5) + yy / H * r.uniform(3, 8) + r.uniform(0, 6))
    im = np.array(c1)[None, None] * (1 - u[..., None]) + np.array(c2)[None, None] * u[..., None]
    I = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(I)
    for k in range(26):
        x, y, s = r.uniform(0, W), r.uniform(0, H), r.uniform(8, 46); d.ellipse([x - s, y - s, x + s, y + s], outline=(255, 255, 255), width=4)
    f = ImageFont.truetype(F, 150 if len(txt) <= 4 else 96); w = d.textlength(txt, font=f); d.text(((W - w) / 2, H * 0.4), txt, font=f, fill='white', stroke_width=6, stroke_fill=(20, 10, 40)); I.save(f'tx_{name}.png')
screen('s1', (230, 20, 120), (80, 20, 200), 'HAPPY', 1); screen('s2', (10, 90, 230), (0, 220, 220), '2027', 2); screen('s3', (255, 130, 0), (220, 0, 60), 'NEW YEAR', 3); screen('s4', (60, 0, 160), (250, 200, 30), '10 9 8', 4)
