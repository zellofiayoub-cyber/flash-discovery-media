# EP11 Shaw mix (owner 12-13b audio rules; template shorts/bakken/audio/mix_v2.py): real-instrument score
# (tools/score.py), recorded CC0 SFX (sfx-kit) on every action + synthesized ones the kit lacks (engine putter, tyre
# screech, cat meow, air-raid siren, tram bell, wind, birds, street murmur), quiet ambience bed per location, voice chain,
# -13 dB ducking (tools/audiokit.py). usage (inside shorts/shaw/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/shaw/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
total = W[-1]['e'] + 0.7
F = lambda fr: fr / 30.0
def wt(word, after=0.0):  # start time of the first word starting with `word` at/after time `after`
    return next(w['s'] for w in W if w['s'] >= after - 1e-6 and re.sub(r'[^\w]', '', w['w']).lower().startswith(word.lower()))
rng = np.random.default_rng(10)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def env(n, a, d):
    e = np.ones(n); A = int(a * SR); D = int(d * SR)
    if A: e[:A] = np.linspace(0, 1, A)
    if D: e[-D:] *= np.linspace(1, 0, D)
    return e
def st2(x): return np.vstack([x, x]).astype(np.float32)
# ---- synth SFX the kit lacks ----

def engine(d, rate=9, cut=500, g=0.7):  # old car putter / big engine purr
    n = int(d * SR); t = np.arange(n) / SR; p = (np.sin(2 * np.pi * rate * t) > 0.6).astype(float)
    return st2(lp(noise(d) * p, cut) * g * env(n, 0.3, 0.4))
def screech(d=0.9):  # tyre squeal: narrow band noise sweeping down + whine
    n = int(d * SR); t = np.arange(n) / SR; f = 2600 - 900 * t / d
    w = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 + bp(noise(d), 1800, 3200) * 0.6
    return st2(w * env(n, 0.02, 0.35))
def meow(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR; f0 = 500 + 250 * np.sin(np.pi * t / d) ** 2
    x = np.zeros(n)
    for h, a in ((1, 1.0), (2, 0.6), (3, 0.35), (4, 0.2)): x += a * np.sin(2 * np.pi * h * np.cumsum(f0) / SR)
    x = bp(x, 400 + 0 * t[0], 2600) * np.sin(np.pi * t / d) ** 0.8
    return st2(x / np.max(np.abs(x)) * 0.6)
def siren(d=3.0):
    n = int(d * SR); t = np.arange(n) / SR; f = 420 + 260 * (0.5 - 0.5 * np.cos(2 * np.pi * t / d * 1.2))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return st2(lp(x, 2500) * env(n, 0.4, 0.8) * 0.5)
def tbell(n_=2):  # tram bell "ding-ding"
    out = np.zeros(int(1.6 * SR))
    for k in range(n_):
        L = int(1.0 * SR); tt = np.arange(L) / SR; x = np.zeros(L)
        for fr, a, dec in ((1180, 1.0, 3), (2950, 0.5, 5), (4300, 0.3, 7), (6200, 0.15, 9)): x += a * np.sin(2 * np.pi * fr * tt) * np.exp(-tt * dec)
        a0 = int(k * 0.32 * SR); out[a0:a0 + L] += x[:len(out) - a0]
    return st2(out / np.max(np.abs(out)) * 0.7)
def wind(d):
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 250, 900) * (0.45 + 0.35 * np.sin(2 * np.pi * 0.17 * t) ** 2) * 0.7)
def birds(d):
    n = int(d * SR); y = np.zeros(n)
    for _ in range(int(d * 1.5)):
        a = int(rng.uniform(0, max(0.01, d - 0.3)) * SR); L = int(0.12 * SR); tt = np.arange(L) / SR
        f = rng.uniform(2800, 4200) + 900 * np.sin(2 * np.pi * rng.uniform(15, 30) * tt)
        if a + L < n: y[a:a + L] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.12) * 0.25
    return st2(y)
def room(d): return st2(lp(noise(d), 600) * 0.1 + bp(noise(d), 100, 300) * 0.05)
def traffic(d): return st2(lp(noise(d), 400) * 0.35 + bp(noise(d), 800, 2500) * 0.05)
def factory(d):
    n = int(d * SR); t = np.arange(n) / SR; y = lp(noise(d), 300) * 0.3
    for k in np.arange(0.1, d, 0.42): a = int(k * SR); L = min(int(0.08 * SR), n - a); y[a:a + L] += hp(noise(L / SR), 800) * np.exp(-np.arange(L) / SR * 50) * 0.8
    return st2(y)

# ---- music: mood follows the story ----
render([(0.0, 'tension'), (F(204), 'dark'), (F(556), 'tension'), (F(810), 'curious'), (F(975), 'comedy'), (F(1314), 'dark'),
        (F(1424), 'triumph'), (F(1474), 'comedy'), (F(1703), 'wonder'), (F(1872), 'curious')], total, 'music.wav', bpm=104, key='E',
       hits=[F(690), F(1040), F(1294)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music.wav')

# ---- ambience beds per location ----
bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else int(total * 30), p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:
    t0, t1 = F(a), F(b); d = t1 - t0
    if p[0] == 'R': M.amb(traffic(d) * 0.5 + birds(d) * 0.6, t0, t1, -2)
    elif p[0] == 'N': M.amb(wind(d) + engine(d, 9, 420, 0.35), t0, t1, -1)
    elif p[0] == 'W': M.amb(room(d) + birds(d) * 0.2, t0, t1, -2)
    elif p == 'B1': M.amb(wind(d) * 0.6, t0, t1, -3)
    elif p[0] == 'F': M.amb(factory(d), t0, t1, -2)
    elif p == 'H1': M.amb(birds(d) + traffic(d) * 0.2, t0, t1, -2)
    elif p == 'H2': M.amb(room(d) * 1.4, t0, t1, -2)
    elif p[0] == 'T': M.amb(wind(d) * 0.5 + traffic(d) * 0.3, t0, t1, -2)
# ---- transitions: soft whoosh on every cut, hard on the whips ----
WH = (204, 1703)
for a, _, _ in bounds[1:]: M.put('whoosh-fast-hard' if a in WH else 'whoosh-medium-soft', F(a), -2 if a in WH else -9)

# ---- story beats ----
M.put('shimmer-short-bright', 0.15, -4); M.put('riser-2s-soft', 0.4, -8); M.put('cinematic-drum-big', wt('road'), -5)
M.put('shimmer-medium-sparkle', wt('glass') - 0.1, -6)
M.put('sting-airy-short', wt('Blame'), -8); M.put('boom-hit-soft', wt('edge'), -4)
M.put_wav(engine(4.0, 9, 500, 0.8), F(210), -3)
M.put('bass-sub-drop-long', wt('falls'), -3); M.put('impact-deep-soft', wt('drop'), -4)
M.put('riser-4s-soft', wt('No') - 0.2, -6)
M.put('shimmer-short-bright', F(568), 0); M.put('sting-bold-short', wt('eyes', 18.0), -5); M.put_wav(meow(0.8), wt('cat', 20.0) + 0.25, -4)
M.put_wav(screech(1.1), F(688), -2); M.put('impact-heavy-firm', F(690), -3)
M.put('whoosh-fast-hard', F(760), -2); M.put('impact-light-firm', F(772), -6)
M.put('mechanical-latch-light', F(830), -4); M.put('foley-glass-touch', F(846), -4) if False else None
M.put('shimmer-medium-bright', wt('lenses'), -5); M.put('transform-stretch', wt('rubber', 30.0), -6)
M.put('riser-1s-soft', wt('clever') - 0.3, -6)
M.put_wav(engine(3.0, 14, 300, 0.9), F(990), -3)
M.put('transform-stretch', F(1036), -1); M.put('props-splash', F(1040), 0); M.put('props-drip', F(1052), -2); M.put('impact-light-soft', F(1038), -6)
M.put('shimmer-long-sparkle', F(1093), -5); M.put('sting-bright-short', wt('face', 39.0), -5)
M.put('mechanical-latch-heavy', wt('Patented'), -3); M.put('notification-failure-wobble', wt('Slow'), -5)
M.put_wav(siren(3.4), F(1316), -4); M.put('click-toggle-off-firm', wt('Masked'), -2); M.put('impact-deep-firm', wt('Blackouts'), -5)
M.put('money-coins-pour', wt('orders') - 0.1, -4); M.put('sting-bright-short', wt('poured'), -6)
M.put_wav(engine(2.0, 22, 220, 0.6), F(1480), -6); M.put('money-coin-spin', wt('rich'), -6)
M.put('impact-light-soft', F(1590), -10); M.put('impact-light-soft', F(1612), -10)
M.put('shimmer-medium-bright', wt('Rolls'), -5); M.put('sting-airy-short', wt('outside'), -8)
M.put_wav(tbell(2), F(1806), -4); M.put('riser-2s-soft', wt('So', 62.0) - 1.0, -8)
M.put_wav(meow(0.6), F(1880), -8); M.put_wav(tbell(1), F(1902), -6)
M.put('pop-small-in', wt('Which'), -8)
M.render('mix.wav')
