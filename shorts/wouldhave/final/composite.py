# EP12 Wouldhave (from EP11 shaw). Composite the transparent character layer (~/studio/out/would/seq) over the Blender plates (../plates/final) and move
# a virtual camera inside them (owner 12-08: no static shots). Plates + characters are rendered with OS = 1.25 x the base
# field on a 1440x2560 canvas, so every shot can push in / pull out, pan, tilt, roll, snap-zoom and whip between shots
# without showing an edge; plate and characters move together (one affine transform of the composited canvas).
# Then a colour grade (contrast S-curve, saturation, warm highlights) - owner 12-08: richer colours, still bright.
# usage: python3 composite.py [out.mp4]
import os, re, sys, math, subprocess
import numpy as np
from PIL import Image
SEQ = os.path.expanduser('~/studio/out/would/seq'); PL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../plates/final')
src = open(os.path.expanduser('~/studio/src/videos/wouldhave/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
N = float(re.search(r"AUDIO_END = ([\d.]+)", open(os.path.expanduser("~/studio/src/videos/wouldhave/words.ts")).read()).group(1)) * 30
N = int(math.ceil(N)); CW, CH = 1440, 2560; OS = 1.25; OW, OH = 1440, 2560
# per shot: (z0, z1, x0, x1, y0, y1, roll0, roll1) - z = zoom vs the base framing (1 = the plate's CAMS framing),
# x / y = crop centre offset in base-frame widths / heights (+x right, +y down), roll in degrees
MOVES = [
    (1.05, 1.32, 0.0, 0.0, 0.02, 0.02, 0, 0),     # K1 hook: push into the tin boat flipping in the tub
    (1.0, 1.18, 0.0, 0.03, 0.0, 0.0, 0, 0),       # B1 behind the crowd, the wreck far out
    (1.0, 1.2, 0.0, 0.02, -0.02, -0.05, 0, 0),    # B2 telephoto: tilt up to the sailors on the yards
    (1.0, 1.16, 0.0, 0.0, 0.0, -0.01, 0, 0),      # B3 the crowd's faces
    (1.15, 1.35, 0.0, -0.03, -0.06, -0.04, 0, 0), # B2 punch-in: one drops
    (1.0, 1.14, 0.0, -0.03, 0.0, 0.0, 0, 0),      # H1 the committee offers the prize
    (1.12, 1.2, -0.04, -0.07, 0.0, 0.0, 0, 0),    # W1 the street: Wouldhave walks in, trips
    (1.0, 1.08, 0.03, 0.05, 0.0, 0.01, 0, 0),     # W2 at the well
    (1.0, 1.25, 0.0, 0.0, 0.0, 0.0, 0, 0),        # W3 the float rolls back up
    (1.05, 1.18, 0.0, 0.0, -0.02, -0.03, 0, 0),   # W4 the idea
    (1.0, 1.14, 0.0, 0.0, 0.0, 0.02, 0, 0),       # K2 the tin model
    (1.15, 1.25, 0.04, 0.06, 0.0, 0.0, 0, 0),     # H1 half the prize
    (1.1, 1.22, 0.03, 0.04, 0.02, 0.03, 0, 0),    # H2 the guinea slammed down
    (1.0, 1.08, 0.0, 0.02, 0.0, 0.0, 0, 0),       # H1 storms out
    (1.15, 1.3, 0.03, 0.02, 0.02, 0.02, 0, 0),    # H2 the ledger: PAID
    (1.0, 1.2, 0.0, 0.03, 0.0, 0.0, 0, 0),        # Y1 Greathead's lifeboat
    (1.05, 1.2, 0.14, 0.18, 0.0, 0.0, 0, 0),      # Z1 the Zetland on the beach
    (1.25, 1.38, 0.08, 0.1, 0.02, 0.02, 0, 0),    # Y1 punch-in: Greathead + Parliament's money
    (1.0, 1.16, 0.0, 0.0, 0.09, 0.11, 0, 0),      # G1 the gravestone (words above the captions)
    (1.1, 1.25, 0.0, 0.0, 0.02, 0.02, 0, 0),      # K1 who invented the lifeboat?
    (1.15, 1.25, 0.0, 0.0, -0.03, -0.03, 0, 0),   # W4 the clerk
    (1.3, 1.4, 0.08, 0.09, 0.02, 0.02, 0, 0),     # Y1 or the builder
    (1.25, 1.35, 0.0, 0.0, 0.02, 0.02, 0, 0),     # K1 type W or G
]
assert len(MOVES) == len(SHOTS), (len(MOVES), len(SHOTS))
SNAPS = [(1300, 6, 1.5)]
KICKS = [(748, 12), (1214, 16), (1272, 10)]
WHIPS = {110: 1, 1501: -1}
NIGHT = set()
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
GAMMA = float(os.environ.get('GAMMA', '1.12'))
curve = np.clip(xs + 0.3 * (xs - 0.5) * (1 - np.abs(2 * xs - 1)), 0, 1) ** GAMMA  # S-curve + mid density (EP09)
LUT = [np.clip(curve * k + o, 0, 1) for k, o in ((1.02, 0.004), (1.0, 0.0), (0.97, -0.002))]
LUT = np.stack([(l * 255).round().astype(np.uint8) for l in LUT])
SAT = float(os.environ.get('SAT', '1.15')); VIB = float(os.environ.get('VIB', '0.6'))  # owner 12-13: 60-30-10, no overcooked walls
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
def stats(a):
    a = a[::8, ::8, :3].astype(np.float32) / 255; l = (a @ np.array([0.299, 0.587, 0.114], np.float32)).mean()
    mx, mn = a.max(2), a.min(2); return l, (np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)).mean()
def fitgrade(pl, pid):
    if pid in NIGHT:  # owner 12-13: the ONE dark beat is really dark (luma ~0.25-0.38), cool, faces still lit by the fill
        best = None
        for gam in (1.0, 0.9, 0.8, 0.72, 0.65, 0.58):
            g = grade(pl, 0.78, 0.2, mklut(0.15, gam, warm=False)); l, sa = stats(g); err = abs(l - (0.36 if pid != 'B1' else 0.27))
            if best is None or err < best[0]: best = (err, gam, l, sa, g)
        print('grade', pid, 'night gamma', best[1], 'luma', round(best[2], 3), 'sat', round(best[3], 3), file=sys.stderr)
        return best[4]
    """owner 12-13: every still mean luma >= 0.5 (0.52-0.6 aimed) and mean saturation 0.32-0.45 - search the plate's
    gamma lift and saturation so the GRADED PLATE lands there (characters add a little colour on top)"""
    best = None
    for gam in (1.12, 1.0, 0.9, 0.8, 0.72, 0.65):
        lut = mklut(0.3, gam)
        for sat in (1.15, 1.0, 0.88, 0.76, 0.66, 0.58):
            g = grade(pl, sat, 0.6 if sat >= 1 else 0.3, lut); l, sa = stats(g)
            err = max(0, 0.55 - l) * 3 + max(0, l - 0.66) + max(0, sa - 0.44) * 2 + max(0, 0.32 - sa)
            if best is None or err < best[0]: best = (err, gam, sat, l, sa, g)
    print('grade', pid, 'gamma', best[1], 'sat', best[2], 'luma', round(best[3], 3), 'sat', round(best[4], 3), file=sys.stderr)
    return best[5]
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
        if pl.size != (CW, CH): pl = pl.resize((CW, CH), Image.LANCZOS)  # plates rendered at 80 %
        g = fitgrade(pl, pid)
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
