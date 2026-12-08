# Composite the transparent character layer (~/studio/out/otis/seq) over the Blender plates (../plates/final) and move
# a virtual camera inside them (owner 12-08: no static shots). Plates + characters are rendered with OS = 1.25 x the base
# field on a 1440x2560 canvas, so every shot can push in / pull out, pan, tilt, roll, snap-zoom and whip between shots
# without showing an edge; plate and characters move together (one affine transform of the composited canvas).
# Then a colour grade (contrast S-curve, saturation, warm highlights) - owner 12-08: richer colours, still bright.
# usage: python3 composite.py [out.mp4]
import os, re, sys, math, subprocess
import numpy as np
from PIL import Image
SEQ = os.path.expanduser('~/studio/out/otis/seq'); PL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../plates/final')
src = open(os.path.expanduser('~/studio/src/videos/otis/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
N = 1876; CW, CH = 1440, 2560; OS = 1.25; OW, OH = 1440, 2560
# per shot: (z0, z1, x0, x1, y0, y1, roll0, roll1) - z = zoom vs the base framing (1 = the plate's CAMS framing),
# x / y = crop centre offset in base-frame widths / heights (+x right, +y down), roll in degrees
MOVES = [
    (1.0, 1.12, 0, 0, 0.08, -0.06, 0, 0),        # H1 hook: tilt up from the crowd to the man on the platform
    (1.05, 1.2, 0, 0.03, 0.02, 0, -2, 1),        # H4 low angle up at him
    (1.0, 1.15, 0, 0, 0, -0.03, 0, 0),           # H2 MCU Otis
    (1.05, 1.18, 0, 0, 0, -0.02, 0, 2),          # H3 the assistant with the axe
    (0.9, 0.82, -0.04, 0.04, 0, 0, 0, 0),        # H5 the crowd looks up
    (1.2, 1.05, 0.08, -0.04, 0, 0, 0, 0),        # F1 the factory (two years earlier)
    (1.0, 1.12, 0.04, -0.02, 0, 0, 0, 0),        # F3 Otis looks at the hoist
    (1.0, 1.12, 0, 0, 0, -0.02, 0, 0),           # F2 worker
    (1.3, 1.38, 0, 0, -0.05, -0.06, 0, 0),       # F2 punch-in "drops like a rock"
    (1.0, 1.15, 0.03, 0, 0, 0, 0, 0),            # F4 over the shoulder: "Then we make it stop"
    (1.15, 1.2, -0.06, 0.06, 0, 0, 0, 0),        # T1 train brake: pan across the wheel
    (1.1, 1.16, 0, 0, -0.08, 0.02, 0, 0),        # W1 the model: tilt down the rope to it
    (1.05, 1.18, 0, 0, 0, -0.02, 0, 0),          # F3 "An old wagon spring on top"
    (1.0, 1.05, 0, 0, 0, 0, 0, 0),               # W1 snap (SNAPS) when the rope breaks
    (1.0, 1.2, 0, 0.06, 0, 0, 0, 0),             # F1 "Orders? Almost none."
    (1.35, 1.0, 0, 0, 0.04, 0, 0, 0),            # H1 reveal: the Crystal Palace
    (1.0, 1.1, 0, 0, 0.1, -0.08, 0, -2),         # H4 tilt up with the rising platform
    (1.05, 1.15, 0, 0, 0, -0.02, 0, 0),          # H2 "Cut the rope."
    (1.1, 1.22, 0, 0, 0, -0.02, 0, 1.5),         # H3 "You're sure?"
    (1.15, 1.15, 0, 0, -0.02, -0.02, 0, 0),      # H2 "Cut it!" (snap zoom in SNAPS)
    (1.22, 1.28, 0, 0, 0, 0, 0, 0),              # H3 the chop
    (1.1, 1.0, 0, 0, -0.02, 0, -2, 0),           # H4 the drop
    (0.85, 0.95, 0, 0, 0, 0, 0, 0),             # H5 shocked faces
    (1.1, 1.0, 0, 0, 0, 0, 0, 0),                # H1 "And stops."
    (1.3, 1.05, 0, 0, -0.03, 0, 0, 0),           # H2 "All safe" - pull back to the open arms
    (0.82, 0.9, 0.03, -0.03, 0, 0, 0, 0),        # H5 cheering
    (1.0, 1.35, 0, 0.02, 0, -0.02, 0, 0),        # S1 push to the first passenger elevator
    (1.0, 1.15, 0, 0, 0.08, -0.08, 0, 0),        # K1 tilt up the skyline
    (1.0, 1.1, -0.05, -0.03, 0, 0, 0, 0),        # M1 lobby
    (1.3, 1.4, -0.04, -0.04, -0.04, -0.05, 0, 0),  # M1 punch-in for the question
]
assert len(MOVES) == len(SHOTS), (len(MOVES), len(SHOTS))
SNAPS = [(805, 6, 1.12), (1222, 6, 1.42)]          # (frame, length, zoom reached): snap zooms that then hold
KICKS = [(531, 10), (812, 12), (1258, 12), (1280, 26)]  # impact shakes (px in the output, sign flips, decays)
WHIPS = {237: 1, 597: -1, 663: 1, 1035: -1, 1440: 1, 1570: -1, 1632: 1}  # cut frame -> direction of a whip pan
def ease(u): u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)
def cam(f):
    i = max(k for k, (a, _) in enumerate(SHOTS) if a <= f); a = SHOTS[i][0]; b = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else N
    z0, z1, x0, x1, y0, y1, r0, r1 = MOVES[i]; u = ease((f - a) / max(1, b - a - 1))
    z = z0 + (z1 - z0) * u; x = x0 + (x1 - x0) * u; y = y0 + (y1 - y0) * u; r = r0 + (r1 - r0) * u
    for (sf, n, zz) in SNAPS:
        if a <= sf < b and f >= sf: z = z + (zz - z) * min(1.0, (f - sf + 1) / n) ** 0.5
    return i, z, x, y, r
def kick(f):
    for (k0, amp) in KICKS:
        if 0 <= f - k0 < 12: return amp * math.exp(-(f - k0) / 3.5) * (1 if (f - k0) % 2 == 0 else -1)
    return 0.0
def whip(f):  # (offset in base widths, blur length in output px) around whip cuts
    for c, d in WHIPS.items():
        if c - 4 <= f < c: k = (f - (c - 5)) / 4; return d * 0.05 * k * k, 220 * k * k
        if c <= f < c + 4: k = 1 - (f - c) / 4; return -d * 0.05 * k * k, 220 * k * k
    return 0.0, 0.0
def affine(z, x, y, r, dx_px=0.0, dy_px=0.0):
    s = (CW / OS) / (OW * z)  # source px per output px
    c, sn = math.cos(math.radians(r)), math.sin(math.radians(r))
    # keep the rotated, scaled crop inside the canvas
    hw = (abs(OW / 2 * s * c) + abs(OH / 2 * s * sn)); hh = (abs(OW / 2 * s * sn) + abs(OH / 2 * s * c))
    cx = CW / 2 + x * CW / OS + dx_px * s; cy = CH / 2 + y * CH / OS + dy_px * s
    cx = min(max(cx, hw), CW - hw); cy = min(max(cy, hh), CH - hh)
    a, b, d, e = s * c, -s * sn, s * sn, s * c
    return (a, b, cx - a * OW / 2 - b * OH / 2, d, e, cy - d * OW / 2 - e * OH / 2)
# colour grade LUT: gentle S-curve (contrast) + lift, warm highlights; saturation applied separately
xs = np.linspace(0, 1, 256)
curve = np.clip(xs + 0.22 * (xs - 0.5) * (1 - np.abs(2 * xs - 1)) + 0.045 * np.sin(np.pi * xs), 0, 1)  # S-curve + a mid lift
LUT = [np.clip(curve * k + o, 0, 1) for k, o in ((1.02, 0.004), (1.0, 0.0), (0.97, -0.002))]
LUT = np.stack([(l * 255).round().astype(np.uint8) for l in LUT])
SAT = 1.12; VIB = 0.8
def grade(fr):
    a = np.asarray(fr).astype(np.float32)
    l = a @ np.array([0.299, 0.587, 0.114], np.float32)
    d = a - l[..., None]; c = np.abs(d).max(axis=2, keepdims=True) / 255.0  # chroma 0..1
    a = l[..., None] + d * (SAT + VIB * (1 - np.clip(c * 2.5, 0, 1)))       # vibrance: pale colours gain the most
    a = np.clip(a, 0, 255).astype(np.uint8)
    for ch in range(3): a[..., ch] = LUT[ch][a[..., ch]]
    return a
files = {}
for fn in os.listdir(SEQ):
    m = re.match(r'element-0*(\d+)\.png$', fn)
    if m: files[int(m.group(1))] = os.path.join(SEQ, fn)
out = sys.argv[1] if len(sys.argv) > 1 else 'picture.mp4'
only = [int(v) for v in sys.argv[2].split(',')] if len(sys.argv) > 2 else None  # stills mode: frames -> PNGs
ff = None
if not only:
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', '30', '-i', '-',
                           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
plates = {}; missing = []
for f in (only or range(N)):
    i, z, x, y, r = cam(f); pid = SHOTS[i][1]
    if pid not in plates: plates[pid] = Image.open(os.path.join(PL, pid + '.png')).convert('RGBA')
    im = plates[pid]
    if f in files: im = Image.alpha_composite(im, Image.open(files[f]).convert('RGBA'))
    else: missing.append(f)
    im = im.convert('RGB'); wx, blur = whip(f); ky = kick(f)
    if blur > 1:  # whip: directional motion blur along x
        acc = np.zeros((OH, OW, 3), np.float32)
        for k in range(15):
            o = (k / 14 - 0.5) * blur
            acc += np.asarray(im.transform((OW, OH), Image.AFFINE, affine(z * 1.08, x + wx, y, r, o, ky), Image.BILINEAR), np.float32)
        fr = Image.fromarray((acc / 15).astype(np.uint8))
    else:
        fr = im.transform((OW, OH), Image.AFFINE, affine(z, x, y, r, 0, ky), Image.BICUBIC)
    g = grade(fr)
    if only: Image.fromarray(g).save(f'{out}_{f:04d}.png')
    else: ff.stdin.write(g.tobytes())
if ff: ff.stdin.close(); ff.wait()
print('wrote', out, 'missing char frames:', len(missing), missing[:5])
