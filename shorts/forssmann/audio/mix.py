# EP14 Forssmann mix (owner 12-13b audio rules; template shorts/wouldhave/audio/mix.py): real-instrument score
# (tools/score.py), recorded CC0 SFX (sfx-kit) on every action + synthesized ones the kit lacks (surf, gulls, crowd
# murmur, wind gusts, mallet taps, footsteps, church bell, water slosh), quiet ambience bed per location, voice chain,
# -13 dB ducking (tools/audiokit.py). usage (inside shorts/forssmann/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/forssmann/Film.tsx')).read()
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
        y[a:a + L] += (lp(rng.standard_normal(L), 900) * 0.9 + bp(rng.standard_normal(L), 2000, 5000) * 0.2) * np.exp(-tt * 45)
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


def hum(d, f0=100.0, g=0.5):  # X-ray transformer hum / buzz
    n = int(d * SR); t = np.arange(n) / SR; y = np.sin(2 * np.pi * f0 * t) * 0.6 + np.sign(np.sin(2 * np.pi * f0 * 2 * t)) * 0.12
    return st2(lp(y, 1200) * g * 0.25 * env(n, 0.05, 0.2))
def zap(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return st2((bp(noise(d), 2000, 8000) * 0.5 + np.sin(2 * np.pi * 120 * t) * 0.6) * np.exp(-t * 6) * 0.6)
def heartbeat(d, bpm=72, g=0.8):
    n = int(d * SR); y = np.zeros(n)
    for k in np.arange(0.1, d, 60 / bpm):
        for off, a in ((0.0, 1.0), (0.22, 0.7)):
            a0 = int((k + off) * SR); L = min(int(0.15 * SR), n - a0)
            if L > 0: tt = np.arange(L) / SR; y[a0:a0 + L] += np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 30) * a
    return st2(lp(y, 300) * g)
def beep(d, every=0.83, f0=1000.0):
    n = int(d * SR); y = np.zeros(n)
    for k in np.arange(0.2, d, every):
        a0 = int(k * SR); L = min(int(0.09 * SR), n - a0)
        if L > 0: tt = np.arange(L) / SR; y[a0:a0 + L] += np.sin(2 * np.pi * f0 * tt) * env(L, 0.005, 0.02)
    return st2(y * 0.25)
def squeak(d=0.4):
    n = int(d * SR); t = np.arange(n) / SR; f = 700 + 300 * np.sin(np.pi * t / d)
    return st2(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.18)

render([(0.0, 'tension'), (F(100), 'curious'), (F(298), 'dark'), (F(340), 'comedy'), (F(550), 'tension'), (F(650), 'wonder'), (F(725), 'triumph'), (F(820), 'hope'), (F(900), 'tension')],
       total, 'music.wav', bpm=112, key='E', hits=[F(84), F(325), F(506), F(788)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music.wav')
bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else int(total * 30), p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:
    t0, t1 = F(a), F(b); d = t1 - t0
    if p[0] == 'X': M.amb(hum(d) + heartbeat(d, 96, 0.9), t0, t1, -2)
    elif p[0] == 'O': M.amb(room(d) + birds(d) * 0.15, t0, t1, -4)
    elif p[0] in 'BN': M.amb(room(d), t0, t1, -4)
    elif p[0] == 'M': M.amb(room(d) + beep(d), t0, t1, -3)
for a, _, _ in bounds[1:]: M.put('whoosh-medium-soft', F(a), -9)
M.put_wav(zap(), 0.0, -3); M.put('impact-deep-soft', 0.05, -4); M.put_wav(squeak(), F(40), -4); M.put_wav(squeak(0.3), F(70), -5)
M.put('bass-sub-drop-long', wt('heart') - 0.1, -6)
M.put('sting-airy-short', F(102), -8); M.put_wav(steps(2.4, 2.2), F(110), -5); M.put('foley-fabric-touch', F(240), -5)
M.put('impact-heavy-firm', wt('no', 10.0), -4); M.put('notification-failure-wobble', wt('no', 10.0) + 0.2, -6)
M.put('foley-glass-touch', F(350), -5); M.put('sting-playful-short', wt('me', 14.0), -5)
M.put('mechanical-latch-heavy', F(482), -3); M.put('mechanical-latch-light', F(496), -3); M.put('pop-medium-bubble', F(520), -6)
M.put('riser-2s-soft', F(550) - 0.8, -8); M.put_wav(squeak(0.5), F(565), -3); M.put_wav(squeak(0.5), F(595), -3); M.put_wav(heartbeat(2.4, 110, 1.0), F(610), -2)
M.put_wav(steps(1.6, 2.6), F(652), -4); M.put_wav(zap(0.6), F(690), -3); M.put('shimmer-medium-sparkle', wt('prove'), -5)
M.put('sting-bold-short', F(725), -5); M.put('celebration-applause-small', F(760), -6); M.put('shimmer-long-sparkle', wt('Nobel'), -6)
M.put('tone-ding-high', F(830), -9)
M.put('riser-1s-soft', wt('Would') - 0.6, -9); M.put_wav(zap(0.5), F(905), -5); M.put('impact-deep-firm', wt('did'), -4)
M.render('mix.wav')
