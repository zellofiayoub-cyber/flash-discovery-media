# EP10 Benedictus mix (owner 12-13b audio rules; template shorts/bakken/audio/mix_v2.py): real-instrument score
# (tools/score.py), recorded CC0 SFX (sfx-kit) on every action + synthesized ones the kit lacks (glass crack / shatter,
# bulb horn, engine putter, gas-mask breaths, birds, street murmur), quiet ambience bed per location, voice chain,
# -13 dB ducking (tools/audiokit.py). usage (inside shorts/benedictus/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/benedictus/Film.tsx')).read()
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
def glass(d=1.6, crack_only=False):
    """breaking glass: a sharp crack transient + a cloud of bright tinkles (random high partials, fast decay)"""
    n = int(d * SR); y = np.zeros(n); t = np.arange(n) / SR
    y[:int(0.06 * SR)] += hp(noise(0.06), 2500) * np.exp(-np.arange(int(0.06 * SR)) / SR * 60) * 2.2
    for k in range(10 if crack_only else 60):
        a = int(rng.uniform(0, 0.05 if crack_only else 0.7) * SR); f0 = rng.uniform(2500, 9000); L = int(rng.uniform(0.04, 0.25) * SR)
        if a + L > n: continue
        tt = np.arange(L) / SR; y[a:a + L] += np.sin(2 * np.pi * f0 * tt) * np.exp(-tt * rng.uniform(25, 60)) * rng.uniform(0.15, 0.5)
    return st2(y / np.max(np.abs(y)) * 0.9)
def horn():  # bulb horn "honk-honk"
    out = np.zeros(int(0.9 * SR))
    for a in (0.0, 0.42):
        L = int(0.3 * SR); tt = np.arange(L) / SR; f = 330 + 40 * np.sin(np.pi * tt / 0.3)
        x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5; x = lp(x, 2200) * env(L, 0.02, 0.08)
        out[int(a * SR):int(a * SR) + L] += x
    return st2(out)
def engine(d):  # old car putter
    n = int(d * SR); t = np.arange(n) / SR; p = (np.sin(2 * np.pi * 9 * t) > 0.6).astype(float)
    return st2(lp(noise(d) * p, 500) * 0.7 * env(n, 0.3, 0.4))
def breath(d=1.2):  # muffled breath through a mask filter
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 250, 1400) * np.sin(np.pi * t / d) ** 1.5 * 0.7)
def birds(d):
    n = int(d * SR); y = np.zeros(n)
    for _ in range(int(d * 1.5)):
        a = int(rng.uniform(0, max(0.01, d - 0.3)) * SR); L = int(0.12 * SR); tt = np.arange(L) / SR
        f = rng.uniform(2800, 4200) + 900 * np.sin(2 * np.pi * rng.uniform(15, 30) * tt)
        if a + L < n: y[a:a + L] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.12) * 0.25
    return st2(y)
def room(d): return st2(lp(noise(d), 600) * 0.1 + bp(noise(d), 100, 300) * 0.05)
def murmur(d):  # distant street crowd + wheels
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 300, 1800) * (0.35 + 0.15 * np.sin(2 * np.pi * 0.3 * t)) * 0.5 + lp(noise(d), 150) * 0.2)
def traffic(d): return st2(lp(noise(d), 400) * 0.35 + bp(noise(d), 800, 2500) * 0.05)

# ---- music: mood follows the story ----
render([(0.0, 'tension'), (F(149), 'curious'), (F(762), 'dark'), (F(1054), 'hope'), (F(1302), 'comedy'), (F(1369), 'tension'),
        (F(1520), 'triumph'), (F(1643), 'wonder'), (F(1834), 'curious')], total, 'music.wav', bpm=108, key='D',
       hits=[F(256), F(1069), F(1281)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music.wav')

# ---- ambience beds per location ----
bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else int(total * 30), p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:
    t0, t1 = F(a), F(b); d = t1 - t0
    if p[0] == 'B': M.amb(room(d) + birds(d) * 0.25, t0, t1, -2)
    elif p[0] == 'S': M.amb(murmur(d) + birds(d) * 0.4, t0, t1, 0)
    elif p[0] == 'W': M.amb(room(d) + murmur(d) * 0.3, t0, t1, -2)
    elif p[0] == 'F': M.amb(room(d) + murmur(d) * 0.2, t0, t1, -3)
    elif p[0] == 'M': M.amb(traffic(d) + birds(d) * 0.5, t0, t1, -1)
# ---- transitions: soft whoosh on every cut, hard on the two whips ----
WH = (762, 1643)
for a, _, _ in bounds[1:]: M.put('whoosh-fast-hard' if a in WH else 'whoosh-medium-soft', F(a), -2 if a in WH else -9)

# ---- story beats ----
M.put_wav(glass(1.2, True), 0.05, -4); M.put('impact-light-firm', 0.05, -6)      # hook: the crack still ringing
M.put('riser-2s-soft', wt('So') - 0.2, -6); M.put('cinematic-drum-big', wt('piece', 3.0), -6)
M.put('foley-glass-slide', F(172), -2); M.put('foley-glass-touch', F(186), 0)     # lifts the flask off the shelf
M.put('swish-soft', F(240), -4); M.put_wav(glass(1.6), F(256), 0); M.put('impact-medium-firm', F(256), -4)
M.put('foley-glass-touch', F(300), -3); M.put('shimmer-short-sparkle', wt('one', 10.5), -6)
M.put('props-drip', wt('liquid'), -2); M.put('foley-plastic-slide', wt('plastic'), -5)
M.put('shimmer-medium-soft', wt('skin'), -6); M.put('foley-glass-touch', F(600), -4)
M.put('foley-glass-touch', F(676), -4)
for k in range(3): M.put('impact-light-soft', F(690 + k * 9), -12)               # footsteps to the easel
M.put('writing-marker-draw', F(724), -4); M.put('sting-playful-short', wt('painter'), -6)
M.put_wav(horn(), F(770), -2); M.put_wav(engine(2.0), F(770), -6)
M.put('foley-glass-touch', F(845), -2); M.put('impact-light-firm', wt('plain'), -8)
M.put('impact-heavy-hard', F(873), -1); M.put_wav(glass(1.8), F(874), -1); M.put('cinematic-slam-big', wt('knives'), -4)
M.put('props-page-turn', F(1002), -2); M.put('foley-paper-touch', F(1030), -4)
M.put('riser-1s-soft', 34.75, -3); M.put('foley-paper-touch', 34.75, 0); M.put('foley-paper-slide', F(1058), -3); M.put('cinematic-metal-big', wt('flask', 34.5), -6)
M.put('foley-glass-touch', wt('Glass', 36.0), -2); M.put('foley-plastic-touch', wt('plastic', 36.5), -2); M.put('foley-glass-touch', wt('glass', 37.5), -2)
for fr in (1168, 1188, 1206): M.put('foley-glass-slide', F(fr), -3)
M.put('mechanical-latch-heavy', F(1264), -2); M.put('sting-bright-short', wt('Triplex'), -5)
M.put('notification-failure-wobble', wt('Not', 44.0), -6)
M.put('cinematic-drum-big', F(1370), -4); M.put('foley-fabric-slide', F(1446), -4); M.put_wav(breath(1.4), F(1490), -2); M.put_wav(breath(1.4), F(1490) + 1.6, -3)
M.put('riser-1s-strong', F(1490), -6); M.put('cinematic-metal-big', F(1520), -6)
M.put('shimmer-medium-bright', wt('Model'), -6); M.put('celebration-applause-small', F(1600), -10)
M.put_wav(glass(0.8, True), F(1690), -4); M.put('impact-light-firm', wt('stays'), -6)
M.put('shimmer-long-sparkle', F(1745), -6); M.put('sting-warm-short', wt('faces'), -6)
M.put('pop-small-in', wt('Yes'), -8)
M.render('mix.wav')
