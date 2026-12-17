# 2026-12-17 (owner: bold changes for reach): the 3.3 s branded outro is retired - it broke the loop and cost retention.
# Branding now = this small corner mark burned in for the whole video (+ the mark on the curiosity thumbnail).
# usage: python3 watermark.py  -> watermark.png (1440 wide, transparent; overlay at the top-left)
from PIL import Image, ImageDraw, ImageFont
W, H = 560, 110
im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
bolt = [(0.10, -0.50), (-0.28, 0.06), (-0.02, 0.06), (-0.14, 0.50), (0.28, -0.08), (0.02, -0.08), (0.16, -0.50)]
s, bx, by = 78, 48, H / 2
d.polygon([(bx + x * s, by + y * s) for x, y in bolt], fill=(255, 214, 58, 235), outline=(20, 10, 10, 235), width=5)
f = ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', 40)
d.text((bx + 44, by - 28), "FLASH DISCOVERY", font=f, fill=(255, 255, 255, 225), stroke_width=5, stroke_fill=(20, 10, 10, 200))
im.save('watermark.png'); print('ok')
