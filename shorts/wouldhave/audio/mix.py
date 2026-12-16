# EP12 Wouldhave mix (owner 12-13b audio rules; template shorts/shaw/audio/mix.py): real-instrument score
# (tools/score.py), recorded CC0 SFX (sfx-kit) on every action + synthesized ones the kit lacks (surf, gulls, crowd
# murmur, wind gusts, mallet taps, footsteps, church bell, water slosh), quiet ambience bed per location, voice chain,
# -13 dB ducking (tools/audiokit.py). usage (inside shorts/wouldhave/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/wouldhave/Film.tsx')).read()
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

# ---- music: mood follows the story ----
render([(0.0, 'curious'), (F(110), 'tension'), (F(357), 'dark'), (F(534), 'curious'), (F(669), 'comedy'), (F(808), 'wonder'),
        (F(993), 'hope'), (F(1117), 'comedy'), (F(1332), 'triumph'), (F(1607), 'comedy'), (F(1679), 'sad'), (F(1796), 'curious')],
       total, 'music.wav', bpm=100, key='D', hits=[F(110), F(1210), F(1300), F(1501)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music.wav')

bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else int(total * 30), p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:
    t0, t1 = F(a), F(b); d = t1 - t0
    if p[0] == 'B': M.amb(surf(d) + wind(d) * 0.7 + murmur(d, 0.8 if p != 'B2' else 0.3), t0, t1, -1)
    elif p == 'Z1': M.amb(surf(d, 5.0, 0.7) + murmur(d, 0.6), t0, t1, -2)
    elif p[0] == 'K': M.amb(room(d) + birds(d) * 0.2, t0, t1, -3)
    elif p[0] == 'H': M.amb(room(d) * 1.2 + surf(d, 6, 0.15), t0, t1, -3)
    elif p[0] == 'W': M.amb(birds(d) * 0.7 + murmur(d, 0.25), t0, t1, -3)
    elif p[0] == 'Y': M.amb(mallet(d) + birds(d) * 0.5 + surf(d, 7, 0.12), t0, t1, -3)
    elif p[0] == 'G': M.amb(birds(d) + wind(d) * 0.3, t0, t1, -3)
WH = ()
for a, _, _ in bounds[1:]: M.put('whoosh-medium-soft', F(a), -9)

# ---- story beats ----
M.put('riser-2s-soft', 0.1, -9); M.put('foley-wood-touch', F(12), -4); M.put_wav(slosh(0.8), F(20), -2)
M.put('transform-stretch', F(30), -6); M.put_wav(slosh(0.6), F(44), -3); M.put('shimmer-short-bright', F(70), -4)
M.put('cinematic-drum-big', F(110), -5); M.put_wav(gull(), F(130), -6); M.put_wav(gull(0.7), F(196), -8)
M.put('cinematic-thunder-big', wt('Adventure') - 0.1, -9); M.put('impact-deep-soft', wt('stuck'), -5)
M.put('boom-hit-soft', wt('Thousands'), -6); M.put_wav(gasp(), F(380), -4)
M.put('bass-sub-drop-long', wt('drop'), -3); M.put('props-splash', F(512), -4); M.put_wav(gasp(1.0), F(500), -2)
M.put('props-page-turn', F(540), -4); M.put('money-coin-drop', wt('prize'), -5); M.put('sting-airy-short', wt('storm') + 0.3, -9)
M.put('sting-playful-short', wt('Enter'), -6); M.put_wav(church_bell(2), F(680), -8); M.put_wav(steps(2.6), F(669), -4)
M.put('impact-light-firm', F(748), -3); M.put('cartoon' if False else 'pop-medium-bubble', F(762), -8)
M.put('riser-2s-soft', wt('story') - 0.3, -9); M.put_wav(slosh(0.9), F(935), -3); M.put('foley-wood-touch', F(935), -5)
M.put('transform-stretch', F(950), -6); M.put('pop-small-bubble', F(961), -3); M.put('shimmer-medium-sparkle', wt('rolls'), -4)
M.put('sting-bright-short', F(993), -5)
M.put('mechanical-latch-light', wt('model'), -6); M.put('foley-wood-touch', F(1072), -5); M.put_wav(slosh(0.7), F(1080), -3); M.put('pop-small-bubble', F(1100), -6)
M.put('money-coin-drop', F(1140), -4); M.put('notification-failure-wobble', wt('guinea'), -6)
M.put('impact-heavy-firm', F(1214), -3); M.put('money-coin-spin', F(1216), -2)
M.put_wav(steps(1.2, 3.2, 1.0), F(1244), -3); M.put('cinematic-slam-big', F(1272), -6)
M.put('props-page-turn', F(1280), -6); M.put('money-coin-stack', F(1300), -4); M.put('sting-playful-short', wt('kept'), -6)
M.put('riser-1s-soft', wt('Boatbuilder') - 0.6, -8); M.put('impact-medium-firm', wt('Boatbuilder'), -7); M.put('foley-wood-slide', wt('cork'), -5)
M.put('sting-bright-short', wt('thirty'), -6); M.put('shimmer-long-sparkle', wt('Zetland'), -6)
M.put_wav(cheer(2.6), F(1508), -3); M.put('celebration-applause-small', F(1540), -8)
M.put('money-coins-pour', wt('Parliament'), -4); M.put('money-register', wt('pounds'), -6)
M.put_wav(church_bell(3), wt('Wouldhave', 55.0) - 0.2, -7)
M.put('shimmer-medium-bright', wt('carved'), -6)
M.put('riser-2s-soft', wt('So', 59.0) - 1.4, -9); M.put_wav(slosh(0.7), F(1800), -4); M.put('pop-small-bubble', F(1830), -8)
M.put('pop-small-in', wt('clerk'), -8); M.put('pop-small-in', wt('builder'), -8); M.put_wav(slosh(0.6), F(1900), -4)
M.put('tone-ding-high', wt('W', 63.0), -8); M.put('tone-ding-low', wt('G', 63.5), -8)
M.render('mix.wav')
