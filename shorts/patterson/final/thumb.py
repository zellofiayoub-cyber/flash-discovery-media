import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter
main, inset = sys.argv[1], sys.argv[2]
W, H = 1080, 1920
im = Image.open(main).convert('RGB').resize((W, H), Image.LANCZOS)
im = ImageEnhance.Contrast(ImageEnhance.Color(ImageEnhance.Brightness(im).enhance(1.12)).enhance(1.15)).enhance(1.1)
# dark gradient at the top for text
grad = Image.new('L', (1, H)); [grad.putpixel((0, y), int(max(0, 230 * (1 - y / 900)))) for y in range(H)]
im.paste(Image.new('RGB', (W, H), (8, 6, 10)), (0, 0), grad.resize((W, H)))
d = ImageDraw.Draw(im)
F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', s)
def txt(y, s, size, col):
    f = F(size); w = d.textlength(s, font=f)
    d.text(((W - w) / 2, y), s, font=f, fill=col, stroke_width=14, stroke_fill=(12, 10, 14))
txt(120, "POISON IN", 150, (255, 255, 255))
txt(285, "EVERY HUMAN", 140, (255, 214, 58))
txt(470, "HE FOUGHT BACK", 92, (255, 255, 255))
# inset
ins = Image.open(inset).convert('RGB'); ins = ins.crop((0, int(ins.height * 0.2), ins.width, int(ins.height * 0.7))).resize((430, 430 * (ins.height // 2) // ins.width + 120), Image.LANCZOS)
ins = ins.resize((430, 360))
m = Image.new('L', ins.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, *ins.size), 36, fill=255)
fr = Image.new('RGB', (ins.width + 24, ins.height + 24), (255, 214, 58)); fm = Image.new('L', fr.size, 0); ImageDraw.Draw(fm).rounded_rectangle((0, 0, *fr.size), 46, fill=255)
x0, y0 = W - fr.width - 50, H - fr.height - 560
im.paste(fr, (x0, y0), fm); im.paste(ins, (x0 + 12, y0 + 12), m)
# red tag chip
f = F(64); s = "TRUE STORY"; tw = d.textlength(s, font=f)
d.rounded_rectangle((60, H - 700, 60 + tw + 70, H - 700 + 100), 30, fill=(214, 40, 40))
d.text((95, H - 700 + 8), s, font=f, fill=(255, 255, 255))
im.save('thumbnail_1080x1920.jpg', quality=92)
print('ok')
