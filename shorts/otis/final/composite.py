# Composite the transparent character layer (~/studio/out/otis/seq/element-N.png) over the Blender plates
# (../plates/final/<id>.png) and write the picture at 1440x2560 with a gentle per-shot push-in (<= 5 %, sub-pixel
# accurate PIL box resize: the plate and the characters move together, no shimmer).
# usage: python3 composite.py [out.mp4]   (frames with no character PNG yet are plate-only and reported)
import os, re, sys, subprocess
from PIL import Image
SEQ = os.path.expanduser('~/studio/out/otis/seq'); PL = os.path.join(os.path.dirname(__file__), '../plates/final')
src = open(os.path.expanduser('~/studio/src/videos/otis/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split(';')[0])]
N = 1876
PUSH = {'W1': 0.05, 'T1': 0.05, 'K1': 0.05}  # inserts push a bit more
import math
def shake(f):  # impact kicks (the rope cut, the drop): the whole picture moves together, decays over ~10 f
    for f0, amp in ((1258, 10), (1280, 22)):
        if 0 <= f - f0 < 12: return amp * math.exp(-(f - f0) / 3.5) * (1 if (f - f0) % 2 == 0 else -1)
    return 0
files = {}
for f in os.listdir(SEQ):
    m = re.match(r'element-0*(\d+)\.png$', f)
    if m: files[int(m.group(1))] = os.path.join(SEQ, f)
out = sys.argv[1] if len(sys.argv) > 1 else 'picture.mp4'
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1440x2560', '-r', '30', '-i', '-',
                       '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
plates = {}; missing = []
for i, (a, pid) in enumerate(SHOTS):
    b = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else N
    if pid not in plates: plates[pid] = Image.open(os.path.join(PL, pid + '.png')).convert('RGBA')
    k = PUSH.get(pid, 0.035)
    for f in range(a, b):
        im = plates[pid]
        if f in files: im = Image.alpha_composite(im, Image.open(files[f]).convert('RGBA').resize(im.size, Image.LANCZOS))
        else: missing.append(f)
        z = 1.025 + k * (f - a) / max(1, b - a - 1); w, h = 1080 / z, 1920 / z; cx, cy = 540, 960 - (1 - 1 / z) * 120 + shake(f)  # drift a touch upward
        fr = im.convert('RGB').resize((1440, 2560), Image.LANCZOS, box=(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))
        ff.stdin.write(fr.tobytes())
ff.stdin.close(); ff.wait()
print('wrote', out, 'missing char frames:', len(missing), missing[:5])
