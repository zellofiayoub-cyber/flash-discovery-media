# EP09 Bakken. Composite the transparent character layer (~/studio/out/bakken/seq) over the Blender plates (../plates/final) and move
# a virtual camera inside them (owner 12-08: no static shots). Plates + characters are rendered with OS = 1.25 x the base
# field on a 1440x2560 canvas, so every shot can push in / pull out, pan, tilt, roll, snap-zoom and whip between shots
# without showing an edge; plate and characters move together (one affine transform of the composited canvas).
# Then a colour grade (contrast S-curve, saturation, warm highlights) - owner 12-08: richer colours, still bright.
# usage: python3 composite.py [out.mp4]
import os, re, sys, math, subprocess
import numpy as np
from PIL import Image
SEQ = os.path.expanduser('~/studio/out/bakken/seq'); PL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../plates/final')
src = open(os.path.expanduser('~/studio/src/videos/bakken/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
N = 1927; CW, CH = 1440, 2560; OS = 1.25; OW, OH = 1440, 2560
# per shot: (z0, z1, x0, x1, y0, y1, roll0, roll1) - z = zoom vs the base framing (1 = the plate's CAMS framing),
# x / y = crop centre offset in base-frame widths / heights (+x right, +y down), roll in degrees
MOVES = [
    (1.0, 1.2, 0.03, 0.03, -0.02, -0.02, 0, 0),   # A4 hook: push in on the boy wired to the cart
    (1.15, 1.0, 0, 0, 0, 0, 0, 0),               # A1 pull back: the ward, the pumpkin
    (1.0, 1.08, 0, 0, 0, 0, -2, 0),              # D1 lights out
    (1.05, 1.18, 0, 0, 0, -0.02, 0, 0),          # D2 Lillehei turns to the boy
    (1.0, 1.1, 0, 0, 0, 0, 0, 0),                # A2 the plug (snap zoom)
    (1.15, 1.0, -0.05, 0, 0, 0, 0, 0),           # A4 pull back off the cart box
    (1.0, 1.12, 0, -0.05, 0, 0.02, 0, 0),        # A1 pan to the cart + the socket
    (1.3, 1.38, -0.02, -0.02, 0.0, 0.0, 0, 0),   # A1 punch-in: the boy reaches, the wires stop him
    (1.1, 1.25, 0, 0, 0, 0, 0, 0),               # A2 the extension cord
    (1.0, 1.1, 0, 0, 0, 0, 0, 0),                # D1 hours in the dark
    (1.1, 1.22, 0, 0, 0, -0.02, 0, 0),           # D2 "Reportedly..."
    (1.2, 1.3, 0, 0, -0.02, -0.02, 0, 0),        # D2 Lillehei speaks
    (1.35, 1.4, 0, 0, -0.04, -0.04, 0, 0),       # D2 punch-in
    (1.0, 1.15, 0, 0, 0, 0, 0, 0),               # G1 the garage, the phone
    (1.0, 1.12, 0, 0, 0, -0.02, 0, 0),           # G2 Bakken on the phone (snap on "Earl Bakken")
    (1.0, 1.12, 0, 0.02, 0.03, -0.03, 0, 0),      # G5 the TV sets he repaired
    (1.0, 1.15, 0, 0.02, 0, 0, 0, 0),            # G1 "out of a garage"
    (1.0, 1.1, 0, 0, 0, 0, 0, 0),                # G4 the ledger (snap on "Eight dollars")
    (1.05, 1.18, 0, 0, 0, -0.02, 0, 0),          # G2 "Then it needs its own battery"
    (1.0, 1.12, -0.05, -0.08, 0, 0, 0, 0),       # G3 the magazine
    (1.0, 1.15, 0, 0, 0, 0, 0, 0),               # G6 the metronome ticks
    (1.0, 1.12, 0, 0, 0, -0.02, 0, 0),           # G2 "If it can keep a beat..."
    (1.3, 1.38, 0, 0, -0.04, -0.04, 0, 0),       # G2 punch-in "...for a heart"
    (1.25, 1.05, -0.06, -0.03, 0, 0, 0, 0),      # G3 the new pacemaker appears
    (1.0, 1.15, 0, 0, 0.0, 0.03, 0, 0),          # G2 he shows it to us
    (1.0, 1.15, 0, 0, 0, 0, 0, 0),               # L1 the dog
    (1.1, 1.2, 0.04, 0.07, 0, 0, 0, 0),          # A1 the next day
    (1.05, 1.18, 0, 0, 0, 0, 0, 0),              # A4 the boy with the battery box
    (1.0, 1.12, 0, 0, 0, -0.02, 0, 0),           # A3 Bakken: "We're keeping this child alive"
    (1.0, 1.2, 0, 0, 0.06, -0.06, 0, 0),         # M1 tilt up the glass giant
    (1.0, 1.15, 0, 0, 0, 0, 0, 0),               # T2 the cinema screen
    (0.8, 0.86, 0, 0, 0.02, 0.02, 0, 0),         # T1 kid Earl (snap on "Frankenstein")
    (1.0, 1.15, 0, 0, 0, -0.02, 0, 0),           # K1 Hawaii
    (1.3, 1.4, 0, 0, -0.03, -0.04, 0, 0),        # K1 punch-in for the question
]
assert len(MOVES) == len(SHOTS), (len(MOVES), len(SHOTS))
SNAPS = [(180, 6, 1.35), (704, 6, 1.3), (903, 6, 1.35), (1662, 6, 1.0)]
KICKS = [(79, 26), (180, 10), (1215, 14), (1662, 16)]
WHIPS = {605: 1, 1333: -1, 1515: 1, 1611: -1, 1696: 1}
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
GAMMA = float(os.environ.get('GAMMA', '1.35'))
curve = np.clip(xs + 0.3 * (xs - 0.5) * (1 - np.abs(2 * xs - 1)), 0, 1) ** GAMMA  # S-curve + mid density (EP09)
LUT = [np.clip(curve * k + o, 0, 1) for k, o in ((1.02, 0.004), (1.0, 0.0), (0.97, -0.002))]
LUT = np.stack([(l * 255).round().astype(np.uint8) for l in LUT])
SAT = float(os.environ.get('SAT', '1.35')); VIB = float(os.environ.get('VIB', '1.3'))
def mklut(contrast, gamma, warm=True):
    c = np.clip(xs + contrast * (xs - 0.5) * (1 - np.abs(2 * xs - 1)), 0, 1) ** gamma
    ks = ((1.02, 0.004), (1.0, 0.0), (0.97, -0.002)) if warm else ((0.86, 0.0), (0.95, 0.0), (1.12, 0.02))
    return np.stack([(np.clip(c * k + o, 0, 1) * 255).round().astype(np.uint8) for k, o in ks])
LUT_DARK = mklut(0.15, 1.0, warm=False); LUT_CHAR = mklut(0.12, 1.05)
def grade(fr, sat=None, vib=None, lut=None):
    """EP09: the plates get the strong grade (they come out pastel under AgX); the characters a mild one (skin stays
    natural instead of turning orange); the blackout plates a cool, gentle one"""
    a = np.asarray(fr).astype(np.float32)
    sat = SAT if sat is None else sat; vib = VIB if vib is None else vib; lut = LUT if lut is None else lut
    l = a[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)
    d = a[..., :3] - l[..., None]; c = np.abs(d).max(axis=2, keepdims=True) / 255.0
    rgb = np.clip(l[..., None] + d * (sat + vib * (1 - np.clip(c * 2.5, 0, 1))), 0, 255).astype(np.uint8)
    for ch in range(3): rgb[..., ch] = lut[ch][rgb[..., ch]]
    if a.shape[2] == 4: return np.dstack([rgb, a[..., 3].astype(np.uint8)])
    return rgb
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
    if pid not in plates:
        pl = Image.open(os.path.join(PL, pid + '.png')).convert('RGB')
        g = grade(pl, 1.15, 0.4, LUT_DARK) if pid.startswith('D') else grade(pl)
        plates[pid] = Image.fromarray(g).convert('RGBA')
    im = plates[pid]
    if f in files: im = Image.alpha_composite(im, Image.fromarray(grade(Image.open(files[f]).convert('RGBA'), 1.06, 0.25, LUT_CHAR), 'RGBA'))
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
    g = np.asarray(fr)
    if only: Image.fromarray(g).save(f'{out}_{f:04d}.png')
    else: ff.stdin.write(g.tobytes())
if ff: ff.stdin.close(); ff.wait()
print('wrote', out, 'missing char frames:', len(missing), missing[:5])
