# the 1955 plexiglass status board: a glowing map of the US + Canada (stylised outline, hand-traced), grid, plot marks
from PIL import Image, ImageDraw, ImageFilter
W, H = 2400, 1120
im = Image.new('RGB', (W, H), (4, 14, 34)); d = ImageDraw.Draw(im)
P = lambda lon, lat: ((lon + 172) / 124 * W, (76 - lat) / 58 * H)
NA = [(-165,62),(-162,67),(-157,71),(-140,70),(-128,70),(-115,68),(-105,68),(-96,70),(-90,69),(-85,68),(-82,64),(-77,61),(-72,62),(-65,60),
      (-61,56),(-56,52),(-59,48),(-64,46),(-67,44),(-70,42),(-74,40.5),(-76,37),(-76,35),(-79,33),(-81,31),(-80,27),(-80.5,25.3),(-82,26.5),
      (-83,29),(-85,30),(-89,30.2),(-91,29.3),(-94,29.6),(-97,27.5),(-97.5,24),(-97,21),(-95,18.5),(-91,18.5),(-90,21),(-87,21.5),(-88,16),
      (-92,14.5),(-96,15.8),(-101,17.2),(-105,19.8),(-106,23.5),(-109,25.8),(-112.5,29.5),(-114,31),(-113,29),(-110,24),(-110,23),
      (-112,25),(-114,28),(-116,31.5),(-117.2,32.6),(-118.5,34),(-120.6,34.6),(-122.5,37.5),(-124,40.5),(-124.2,46),(-124.7,48.4),
      (-127,50.5),(-130,54),(-133,57),(-137,58.5),(-142,60),(-148,60.5),(-152,59),(-154,57.5),(-158,56.5),(-162,55),(-164,55.5),(-161,58.5),(-166,60.5)]
HB = [(-95,59),(-92,57),(-88,56),(-82.5,55),(-79.5,51.5),(-78.8,55),(-77,58.5),(-78,62),(-82,63.5),(-86,64.5),(-90,63.5),(-94,61)]
# grid
for lon in range(-170, -49, 10): d.line([P(lon, 76), P(lon, 18)], fill=(14, 52, 90), width=2)
for lat in range(20, 76, 10): d.line([P(-172, lat), P(-48, lat)], fill=(14, 52, 90), width=2)
d.polygon([P(*p) for p in NA], fill=(10, 52, 96)); d.polygon([P(*p) for p in HB], fill=(4, 14, 34))
glow = Image.new('RGB', (W, H)); g = ImageDraw.Draw(glow)
for poly in (NA, HB): g.line([P(*p) for p in poly] + [P(*poly[0])], fill=(90, 230, 255), width=9, joint='curve')
# US-Canada border + great lakes stub, dashed
B = [(-123,49),(-95,49),(-95,49.3),(-89,48),(-84.5,46.5),(-82.5,45),(-82.5,42),(-79,43),(-76.5,44.2),(-74.5,45),(-71.5,45),(-69,47.3),(-67.8,47),(-67,45)]
for k in range(len(B) - 1):
    a, b = P(*B[k]), P(*B[k + 1]); n = max(1, int(((a[0]-b[0])**2 + (a[1]-b[1])**2) ** 0.5 / 22))
    for j in range(0, n, 2): g.line([(a[0] + (b[0]-a[0]) * j / n, a[1] + (b[1]-a[1]) * j / n), (a[0] + (b[0]-a[0]) * (j+1) / n, a[1] + (b[1]-a[1]) * (j+1) / n)], fill=(90, 230, 255), width=5)
# radar-site dots and plot marks (amber), Colorado Springs star (red)
for (lon, lat) in [(-150,61),(-135,59),(-120,55),(-100,58),(-75,55),(-60,53),(-110,47),(-90,45),(-80,40),(-120,40),(-100,33),(-85,33)]:
    x, y = P(lon, lat); g.ellipse([x-10, y-10, x+10, y+10], outline=(255, 190, 60), width=5)
x, y = P(-104.8, 38.8); g.regular_polygon((x, y, 26), 5, fill=(255, 40, 40))
for (lon, lat, t) in [(-150, 68, 'A-12'), (-60, 62, 'B-04'), (-128, 45, 'K-7'), (-70, 30, 'N-3')]:
    x, y = P(lon, lat); g.polygon([(x, y-22), (x-20, y+14), (x+20, y+14)], outline=(255, 190, 60), width=5)
from PIL import ImageFont
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', 40)
except Exception: F = None
g.text((60, 40), 'CONTINENTAL AIR DEFENSE COMMAND  -  COMBAT OPERATIONS', fill=(90, 230, 255), font=F)
im = Image.composite(glow, im, glow.convert('L').point(lambda v: 255 if v > 10 else 0))
im = Image.blend(im, Image.eval(im.filter(ImageFilter.GaussianBlur(6)), lambda v: min(255, int(v * 1.4))), 0.35)
im.save('board.png'); print('board', im.size)
