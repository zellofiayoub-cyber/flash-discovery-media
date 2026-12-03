# Curiosity cover (owner feedback 2026-12-03): the PICTURE does the work - one strange, bright story object fills
# the frame, a red circle + arrow points at it, at most a tiny tag (2-3 words), small bolt logo for branding.
# usage: python3 curiosity_thumb.py <frame.jpg> <cx> <cy> <r> "<TAG>" <out.jpg>   (cx, cy, r as fractions of width)
import sys, math
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
src, cx, cy, r, tag, out = sys.argv[1], *map(float, sys.argv[2:5]), sys.argv[5], sys.argv[6]
W, H = 1080, 1920
im = Image.open(src).convert('RGB').resize((W, H), Image.LANCZOS)
im = ImageEnhance.Brightness(im).enhance(1.15); im = ImageEnhance.Color(im).enhance(1.35); im = ImageEnhance.Contrast(im).enhance(1.12)
d = ImageDraw.Draw(im)
X, Y, R = cx * W, cy * H, r * W
for w, col in ((26, (20, 10, 10)), (16, (235, 40, 40))):
    d.ellipse((X - R, Y - R, X + R, Y + R), outline=col, width=w)
# arrow from upper-left toward the circle
ax, ay = X - R * 1.25, Y - R * 1.6
bx, by = X - R * 0.78, Y - R * 0.78
ang = math.atan2(by - ay, bx - ax)
def arrow(col, wd, hs):
    d.line((ax - 140 * math.cos(ang), ay - 140 * math.sin(ang), bx, by), fill=col, width=wd)
    p = [(bx + hs * math.cos(ang), by + hs * math.sin(ang)), (bx + hs * math.cos(ang + 2.5), by + hs * math.sin(ang + 2.5)), (bx + hs * math.cos(ang - 2.5), by + hs * math.sin(ang - 2.5))]
    d.polygon(p, fill=col)
arrow((20, 10, 10), 44, 82); arrow((255, 214, 58), 28, 64)
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', s)
if tag:
    f = F(86); tw = d.textlength(tag, font=f)
    d.rounded_rectangle(((W - tw) / 2 - 40, H - 380, (W + tw) / 2 + 40, H - 240), 36, fill=(235, 40, 40), outline=(20, 10, 10), width=8)
    d.text(((W - tw) / 2, H - 370), tag, font=f, fill=(255, 255, 255))
# channel mark bottom-left: small bolt + FLASH DISCOVERY
bolt = [(0.10, -0.50), (-0.28, 0.06), (-0.02, 0.06), (-0.14, 0.50), (0.28, -0.08), (0.02, -0.08), (0.16, -0.50)]
s, bx0, by0 = 90, 90, H - 120
d.polygon([(bx0 + x * s, by0 + y * s) for x, y in bolt], fill=(255, 214, 58), outline=(20, 10, 10), width=5)
d.text((bx0 + 50, by0 - 32), "FLASH DISCOVERY", font=F(46), fill=(255, 255, 255), stroke_width=6, stroke_fill=(20, 10, 10))
im.save(out, quality=92); print('ok', out)
