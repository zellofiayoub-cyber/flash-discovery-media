# EP13 Plimsoll mix (owner 12-13b audio rules; template shorts/wouldhave/audio/mix.py): real-instrument score
# (tools/score.py), recorded CC0 SFX (sfx-kit) on every action + synthesized ones the kit lacks (surf, gulls, crowd
# murmur, wind gusts, mallet taps, footsteps, church bell, water slosh), quiet ambience bed per location, voice chain,
# -13 dB ducking (tools/audiokit.py). usage (inside shorts/plimsoll/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/plimsoll/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
total = W[-1]['e'] + 0.7
F = lambda fr: fr / 30.0
def wt(word, after=0.0):
    return next(w['s'] for w in W if w['s'] >= after - 1e-6 and re.sub(r'[^\w]', '', w['w']).lower().startswith(word.lower()))
rng = np.random.default_rng(12)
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

def surf(d, period=4.5, g=0.9):  # waves breaking: swelling low noise + hiss on each break
    n = int(d * SR); t = np.arange(n) / SR; ph = (t % period) / period
    sw = np.clip(np.sin(np.pi * ph) ** 3 + 0.25, 0, 1.2); br = np.exp(-((ph - 0.55) % 1) * 9)
    return st2((lp(noise(d), 500) * 0.8 * sw + bp(noise(d), 1500, 6000) * 0.35 * br) * g * env(n, 0.3, 0.3))
def gull(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR; f = 1500 + 700 * np.sin(np.pi * t / d) - 600 * t / d
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR) + bp(noise(d), 1200, 3000) * 0.4
    return st2(x * np.sin(np.pi * t / d) ** 0.6 * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t)) * 0.35)
def murmur(d, g=0.6):  # crowd murmur: many band-noise voices with syllabic modulation
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(6): y += bp(noise(d), 250 + 90 * k, 900 + 150 * k) * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(2.5, 5.0) * t + k)) ** 2
    return st2(y * 0.18 * g * env(n, 0.3, 0.3))
def gasp(d=0.8): n = int(d * SR); return st2(bp(noise(d), 700, 3000) * env(n, 0.05, 0.6) * 0.6)
def wind(d):
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 250, 900) * (0.45 + 0.35 * np.sin(2 * np.pi * 0.17 * t) ** 2) * 0.6)
def birds(d):
    n = int(d * SR); y = np.zeros(n)
    for _ in range(int(d * 1.5)):
        a = int(rng.uniform(0, max(0.01, d - 0.3)) * SR); L = int(0.12 * SR); tt = np.arange(L) / SR
        f = rng.uniform(2800, 4200) + 900 * np.sin(2 * np.pi * rng.uniform(15, 30) * tt)
        if a + L < n: y[a:a + L] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.12) * 0.25
    return st2(y)
def room(d): return st2(lp(noise(d), 600) * 0.1 + bp(noise(d), 100, 300) * 0.05)
def steps(d, rate=2.2, g=0.8):
    n = int(d * SR); y = np.zeros(n)
    for k in np.arange(0.05, d, 1 / rate):
        a = int(k * SR); L = min(int(0.09 * SR), n - a); tt = np.arange(L) / SR
        y[a:a + L] += (lp(noise(L / SR), 900) * 0.9 + bp(noise(L / SR), 2000, 5000) * 0.2) * np.exp(-tt * 45)
    return st2(y * g)
def mallet(d, rate=1.6):  # boatyard: mallet on wood
    n = int(d * SR); y = np.zeros(n)
    for k in np.arange(0.2, d, 1 / rate):
        a = int(k * SR); L = min(int(0.25 * SR), n - a); tt = np.arange(L) / SR
        y[a:a + L] += (np.sin(2 * np.pi * 180 * tt) * 0.6 + lp(noise(L / SR), 1500) * 0.5) * np.exp(-tt * 28)
    return st2(y * 0.5)
def church_bell(n_=3):
    out = np.zeros(int((n_ * 1.4 + 3) * SR))
    for k in range(n_):
        L = int(3.0 * SR); tt = np.arange(L) / SR; x = np.zeros(L)
        for fr, a, dec in ((392, 1.0, 0.8), (784, 0.5, 1.2), (943, 0.35, 1.6), (1175, 0.25, 2.0), (196, 0.4, 0.6)): x += a * np.sin(2 * np.pi * fr * tt) * np.exp(-tt * dec)
        a0 = int(k * 1.4 * SR); out[a0:a0 + L] += x
    return st2(out / np.max(np.abs(out)) * 0.6)
def slosh(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR
    return st2(bp(noise(d), 300, 2500) * (np.sin(2 * np.pi * 3 * t) ** 2) * env(n, 0.05, 0.3) * 0.7)
def cheer(d=2.5):
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(8): y += bp(noise(d), 500 + 120 * k, 2200 + 200 * k) * (0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(3, 7) * t + k))
    return st2(y * 0.12 * env(n, 0.15, 0.9))


def horn(d=2.2, f0=98.0):  # big ship horn: low brassy tone with a slow attack
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k, a in ((1, 1.0), (2, 0.6), (3, 0.45), (4, 0.3), (5, 0.18), (6, 0.1)): y += a * np.sin(2 * np.pi * f0 * k * t * (1 + 0.002 * np.sin(2 * np.pi * 4 * t)))
    return st2(lp(np.tanh(y * 0.8), 1800) * env(n, 0.25, 0.6) * 0.45)
def creak(d=1.2):
    n = int(d * SR); t = np.arange(n) / SR; f = 140 + 60 * np.sin(np.pi * t / d)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (0.5 + 0.5 * rng.random(n))
    return st2(bp(x, 300, 2500) * np.sin(np.pi * t / d) ** 2 * 0.18)
def uproar(d, g=1.0):  # the Commons in uproar: dense shouty murmur
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(10): y += bp(noise(d), 300 + 80 * k, 1400 + 150 * k) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * rng.uniform(1.5, 4.0) * t + k))) ** 2
    return st2(y * 0.16 * g * env(n, 0.2, 0.4))
def plop(d=0.25):
    n = int(d * SR); t = np.arange(n) / SR; f = 900 * np.exp(-t * 18) + 250
    return st2(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 22) * 0.5 + bp(noise(d), 800, 4000) * np.exp(-t * 30) * 0.2)
def swish(d=0.35): n = int(d * SR); t = np.arange(n) / SR; return st2(bp(noise(d), 1500, 7000) * np.sin(np.pi * t / d) ** 2 * 0.35)

# ---- music: mood follows the story ----
render([(0.0, 'curious'), (F(100), 'tension'), (F(262), 'comedy'), (F(398), 'dark'), (F(540), 'sad'), (F(630), 'hope'), (F(708), 'curious'),
        (F(822), 'tension'), (F(1108), 'tension'), (F(1186), 'triumph'), (F(1242), 'comedy'), (F(1466), 'wonder'), (F(1546), 'comedy'), (F(1728), 'curious')],
       total, 'music.wav', bpm=104, key='F', hits=[F(100), F(540), F(984), F(1186), F(1381)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music.wav')

bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else int(total * 30), p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:
    t0, t1 = F(a), F(b); d = t1 - t0
    if p[0] == 'P': M.amb(surf(d, 6.0, 0.35) + wind(d) * 0.3 + room(d) * 0.6, t0, t1, -3)
    elif p[0] in 'DF': M.amb(surf(d, 5.0, 0.4) + murmur(d, 0.35) + wind(d) * 0.4, t0, t1, -3)
    elif p == 'S1': M.amb(surf(d, 2.6, 1.3) + wind(d) * 1.6, t0, t1, 0)
    elif p == 'J1': M.amb(room(d) * 1.3, t0, t1, -4)
    elif p[0] == 'L': M.amb(room(d) + birds(d) * 0.25, t0, t1, -4)
    elif p[0] == 'C': M.amb(murmur(d, 0.9) + room(d), t0, t1, -3)
for a, _, _ in bounds[1:]: M.put('whoosh-medium-soft', F(a), -9)

# ---- story beats ----
M.put('riser-2s-soft', 0.0, -10)
for k, fr in enumerate((22, 44, 66)):   # containers land, the hull drops a step each time
    M.put('cinematic-metal-big', F(fr) - 0.05, -6 - k); M.put('impact-deep-soft', F(fr), -4); M.put_wav(slosh(0.6), F(fr) + 0.05, -4)
M.put('shimmer-short-bright', F(70), -5); M.put_wav(horn(2.2), F(76), -7); M.put_wav(gull(), F(40), -10)
M.put('cinematic-drum-big', F(100), -6); M.put_wav(gull(0.8), F(140), -9); M.put_wav(steps(1.8, 2.4), F(110), -5)
M.put('foley-wood-touch', F(150), -4); M.put_wav(creak(1.4), F(200), -6)
M.put('foley-paper-slide', F(270), -3); M.put('money-coins-pour', wt('insured'), -5); M.put('sting-playful-short', wt('worth', 12.0), -7)
M.put('cinematic-thunder-big', F(398) - 0.1, -6); M.put_wav(creak(1.6), F(420), -2); M.put('props-splash', F(450), -3)
M.put('bass-sub-drop-long', wt('coffin'), -4); M.put('impact-deep-firm', wt('coffin'), -5)
M.put('cinematic-slam-big', wt('jail') - 0.05, -2); M.put('mechanical-lock-heavy', wt('jail') + 0.35, -3)
M.put('sting-bright-short', F(630), -6); M.put('foley-paper-touch', F(660), -6)
for d0 in (732, 754, 780): M.put_wav(plop(), F(d0 + 8), -2); M.put('click-latch-firm', F(d0 + 8), -6)
M.put('pop-small-in', wt('line', 23.0), -6); M.put('notification-failure-wobble', wt('sail', 26.0), -7)
M.put_wav(uproar(1.5, 0.8), F(930), -4); M.put('impact-medium-firm', F(937), -6)
M.put('riser-1s-strong', F(984) - 1.0, -9); M.put_wav(uproar(3.0, 1.4), wt('villains') + 0.3, -2)
M.put('impact-heavy-firm', wt('fist'), -3); M.put('cinematic-drum-big', wt('reprimand'), -6); M.put('writing-pen-write', F(1160), -8)
M.put('celebration-applause-small', F(1190), -7); M.put('foley-paper-slide', F(1190), -4); M.put('sting-bold-short', wt('law'), -6)
M.put('pop-medium-bubble', wt('catch'), -6); M.put_wav(swish(), F(1305), -3); M.put_wav(swish(0.3), F(1318), -4)
M.put('reverse-whoosh-short-soft', 44.35, -2); M.put('pop-medium-in', 44.5, -3); M.put('impact-light-firm', wt('funnel', 44.0), -3); M.put('sting-playful-short', wt('funnel', 44.0) + 0.2, -6); M.put_wav(horn(1.4, 140.0), F(1398) - 0.3, -10)
M.put('time-clock-fast', wt('fourteen'), -10)
M.put_wav(horn(2.6), F(1466), -6); M.put('shimmer-long-sparkle', wt('circle', 50.0), -7)
M.put('pop-small-in', wt('canvas'), -7); M.put('sting-bright-short', wt('Plimsolls'), -6); M.put('foley-fabric-touch', F(1560), -4)
M.put('impact-light-firm', wt('funnel', 57.0), -5); M.put('riser-1s-soft', wt('Where') - 0.8, -10)
M.put('tone-ding-high', wt('Wrong'), -8); M.put('pop-small-in', wt('only'), -8)
M.render('mix.wav')
