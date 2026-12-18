# EP15 Stapp mix - SOUND v3 rules (owner 12-17: fewer, REAL effects tied to what is seen; voice first; music ducked
# -16 dB). Real-instrument score (tools/score.py), recorded sfx-kit one-shots only where the kit has the real thing
# (splash, latches, shutters, impacts), synthesized only what it lacks (the rocket roar, water-brake spray hiss, the
# desert wind bed). No UI sounds, max 2 whooshes. Loop format: no fade at the cut (the Mix is rendered 1 s longer and
# the encode trims it), the roar at the end runs into the roar at frame 0. usage (inside shorts/stapp/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/stapp/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
END = 945 / 30.0; total = END + 1.0
F = lambda fr: fr / 30.0
def wt(word, after=0.0):
    return next(w['s'] for w in W if w['s'] >= after - 1e-6 and re.sub(r'[^\w]', '', w['w']).lower().startswith(word.lower()))
rng = np.random.default_rng(15)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def env(n, a, d):
    e = np.ones(n); A = int(a * SR); D = int(d * SR)
    if A: e[:A] = np.linspace(0, 1, A)
    if D: e[-D:] *= np.linspace(1, 0, D)
    return e
def st2(x): return np.vstack([x, x]).astype(np.float32)

def roar(d, shape):
    """solid-rocket roar: low rumble + mid crackle (random impulses) + hiss; shape(t) = loudness 0..1 (pass-bys)"""
    n = int(d * SR); t = np.arange(n) / SR; g = np.array([shape(x) for x in t[::240]]); g = np.interp(t, t[::240], g)
    rum = lp(noise(d), 160, 4) * 1.4; mid = bp(noise(d), 300, 1400) * 0.6; hiss = bp(noise(d), 2500, 7000) * 0.25
    cr = np.zeros(n); idx = rng.integers(0, n, int(d * 900)); cr[idx] = rng.uniform(-1, 1, len(idx)); cr = bp(cr, 600, 4000) * 2.2
    return st2((rum + mid + hiss * g + cr) * g * 0.5)
def spray(d, g=1.0):
    n = int(d * SR); return st2((bp(noise(d), 800, 6000) * 0.7 + lp(noise(d), 300) * 0.6) * env(n, 0.08, 0.6) * g)
def wind(d):
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 200, 900) * (0.45 + 0.35 * np.sin(2 * np.pi * 0.13 * t) ** 2) * 0.6)
def room(d): return st2(lp(noise(d), 500) * 0.1 + bp(noise(d), 90, 260) * 0.05)
def cabin(d): return st2(lp(noise(d), 220, 3) * 0.25)   # car interior road hum
def strap(d=0.35):  # belt webbing sliding through the guide
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 1500, 5000) * np.sin(np.pi * t / d) ** 1.5 * 0.35)

render([(0.0, 'tension'), (F(186), 'curious'), (F(392), 'tension'), (F(503), 'dark'), (F(548), 'comedy'), (F(712), 'hope'), (F(885), 'tension')],
       total, 'music.wav', bpm=118, key='D', hits=[F(74), wt('purpose'), wt('will', 22.0)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music.wav')
bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else 945, p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:   # one quiet bed per location
    t0, t1 = F(a), F(b) + (1.0 if b == 945 else 0); d = t1 - t0
    if p[0] == 'D': M.amb(wind(d), t0, t1, -6)
    elif p[0] == 'P': M.amb(room(d), t0, t1, -6)
    elif p[0] == 'C': M.amb(cabin(d), t0, t1, -5)
# 1 the rocket roar: the hook pass (peaks as it passes the lens at f 36), the record run (392-440), the loop end (885-)
M.put_wav(roar(2.2, lambda t: 0.55 + 0.45 * np.exp(-((t - 1.2) / 0.5) ** 2) if t < 1.9 else 0.55 * (2.2 - t) / 0.3), 0.0, -2)
M.put_wav(roar(1.7, lambda t: min(1, t / 0.15) * 0.8), F(392), -3)
M.put_wav(roar(2.0, lambda t: 0.25 + 0.3 * t / 2.0), F(885), -3)   # rises into the hook's roar at frame 0
M.put('whoosh-fast-hard', F(34), -4)          # whoosh 1: the sled passes the lens
# 2 the water brakes: spray hiss + the real splash
M.put_wav(spray(2.0, 0.9), F(68), -5); M.put('props-splash', F(150), -3); M.put_wav(spray(1.3, 1.0), F(148), -4); M.put_wav(spray(1.4, 0.8), F(448), -5)
# impacts (max 2): the brakes hit
M.put('impact-heavy-hard', F(74), -2); M.put('impact-deep-hard', F(452), -3)
# 3 the harness latch as he straps himself in
M.put('mechanical-latch-heavy', F(352), -3)
# 4 the blind beat: a low drop under it
M.put('faller-2s-soft', F(503), -8)
# 5 the photographers' cameras + 6 the microphone falling over
M.put('mechanical-shutter-light', F(588), -4); M.put('mechanical-shutter-heavy', F(612), -5)
M.put('impact-light-firm', F(702), -3)
M.put('whoosh-medium-soft', F(712), -10)      # whoosh 2: 1954 -> today
# 7 the belt slides, 8 the buckle clicks
M.put_wav(strap(0.5), F(760), -3); M.put_wav(strap(0.4), F(815), -3); M.put('mechanical-latch-light', F(846), 0)
M.render('mix.wav', duck_db=-16.0)
