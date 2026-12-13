# Earl Bakken short (EP09; library from EP07/EP08): original synth score + synthesized SFX, ducked under the voice. music +3 dB, SFX -6 dB.
import numpy as np, soundfile as sf, json
from scipy.signal import butter, sosfilt
SR = 48000
rng = np.random.default_rng(11)
voice, vsr = sf.read('../voice/voice_raw.wav')
voice = np.interp(np.arange(int(len(voice) * SR / vsr)) / SR, np.arange(len(voice)) / vsr, voice)
W = json.load(open('../voice/words.json'))
shots = {int(a): (int(b) / 30, int(c) / 30) for a, b, c, _ in (l.split() for l in open('shots.txt'))}
PLATE = {int(a): p for a, _, _, p in (l.split() for l in open('shots.txt'))}
T = shots[max(shots)][1]
N = int(round(T * 30)) * SR // 30
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def env(n, a, d):
    e = np.ones(n); A = int(a * SR); D = int(d * SR)
    if A: e[:A] = np.linspace(0, 1, A)
    if D: e[-D:] *= np.linspace(1, 0, D)
    return e
def put(buf, x, t, g=1.0):
    i = int(t * SR); j = min(len(buf), i + len(x))
    if 0 <= i < len(buf): buf[i:j] += x[:j - i] * g
def ws(i): return W[i]['s']
noise = lambda d: rng.standard_normal(int(d * SR))
# ---------- music ----------
mus = np.zeros(N)
def note(f, dur, kind='pad'):
    n = int(dur * SR); tt = np.arange(n) / SR
    if kind == 'pad':
        x = sum(np.sin(2 * np.pi * f * k * tt + rng.random() * 6) / k ** 1.4 for k in range(1, 6))
        x += 0.5 * sum(np.sin(2 * np.pi * f * 1.005 * k * tt) / k ** 1.6 for k in range(1, 4))
        return lp(x, 1200) * env(n, 0.9, 1.2)
    if kind == 'uke':  # bright plucked nylon string
        x = sum(np.sin(2 * np.pi * f * k * tt) / k ** 1.1 * np.exp(-tt * (4 + k * 1.5)) for k in range(1, 7))
        return x * env(n, 0.002, 0.05)
    if kind == 'bell':
        x = (np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 2.76 * tt)) * np.exp(-tt * 1.8)
        return x * env(n, 0.003, 0.1)
    x = np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)
    return x * np.exp(-tt * 2.0) * env(n, 0.005, 0.05)
# D minor (sad) / F major (bright) / C major (hope)
Dm = (73.4, [146.8, 174.6, 220.0]); Bb = (58.3, [116.5, 146.8, 174.6]); F = (87.3, [174.6, 220.0, 261.6]); C = (65.4, [130.8, 164.8, 196.0])
G = (98.0, [196.0, 246.9, 293.7]); Am = (110.0, [220.0, 261.6, 329.6])
sad = [Dm, Bb, F, C]; hope = [C, G, Am, F]; bright = [F, G, Am, C]
bpm = 100; beat = 60 / bpm; bar = beat * 4
SEN = json.load(open('../voice/sentences.json'))
def st(txt): return next(s for s in SEN if s['text'].startswith(txt))
def mood(t):
    if t < st('So surgeon')['s'] - 0.4: return sad, 'sad'
    if t >= st('That garage')['s'] - 0.4: return hope, 'hope'
    return bright, 'bright'
k = 0; tb = 0.0
while tb < T:
    prog, mode = mood(tb)
    root, chord = prog[k % 4]
    for f in chord: put(mus, note(f, bar + 1.2), tb, 0.06)
    put(mus, note(root, bar + 1.0), tb, 0.08)
    for b in range(8):
        tt = tb + b * beat / 2
        if mode in ('bright', 'hope'): put(mus, note(chord[(b * 2 + k) % 3] * 2, 0.6, 'uke'), tt, 0.08 if b % 2 == 0 else 0.05)
        elif mode == 'sad' and b in (0, 3, 6): put(mus, note(chord[b % 3] * 2, 1.6, 'bell'), tt, 0.05)
    for b in range(4):
        if mode != 'sad' or b in (0, 2): put(mus, note(root, 0.6, 'bass'), tb + b * beat, 0.16 if b % 2 == 0 else 0.09)
    k += 1; tb += bar
# ---------- sfx ----------
sfx = np.zeros(N)

sfx = np.zeros(N)
def whoosh(d=0.35):
    n = int(d * SR); x = noise(d); y = np.zeros(n)
    for i in range(0, n, 480):
        fc = 300 + 2700 * i / n; y[i:i + 480] = bp(x[i:i + 480], max(100, fc * 0.6), fc)
    return y * np.sin(np.linspace(0, np.pi, n)) ** 2 * 0.5
def waves(d):
    n = int(d * SR); tt = np.arange(n) / SR
    return lp(noise(d), 700, 2) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.14 * tt) ** 2) * 0.8 * env(n, 0.4, 0.4)
def oars(d):
    out = np.zeros(int(d * SR) + SR)
    for i in range(int(d / 1.3)): put(out, bp(noise(0.4), 300, 1500) * np.exp(-np.arange(int(0.4 * SR)) / SR * 8) * 0.8, i * 1.3 + 0.2)
    return out
def room(d): n = int(d * SR); return bp(noise(d), 150, 900) * 0.12 * env(n, 0.3, 0.3)
def hit(d=0.5, f=1800): return np.tanh(bp(noise(d), 200, f) * 4 * np.exp(-np.arange(int(d * SR)) / SR * 9))
def gag():  # comic retch: falling wobble + splash
    d = 0.7; tt = np.arange(int(d * SR)) / SR; f = 260 - 160 * tt / d + 30 * np.sin(2 * np.pi * 18 * tt)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 2) * 0.7
    s = bp(noise(0.4), 400, 3000) * np.exp(-np.arange(int(0.4 * SR)) / SR * 10)
    out = np.zeros(int(1.2 * SR)); put(out, x, 0); put(out, s, 0.55, 0.9); return out
def squelch(): tt = np.arange(int(0.25 * SR)) / SR; return lp(noise(0.25), 600) * np.exp(-tt * 14) * 1.6
def pop(): tt = np.arange(int(0.12 * SR)) / SR; return np.sin(2 * np.pi * (500 - 1500 * tt) * tt) * np.exp(-tt * 30)
def bubbles(d):
    out = np.zeros(int(d * SR) + SR)
    for i in range(int(d * 7)): put(out, pop() * 0.4, rng.random() * d)
    return out
def hiss(d): n = int(d * SR); return hp(noise(d), 3000) * 0.35 * env(n, 0.8, 0.5)
def thud(): tt = np.arange(int(1.2 * SR)) / SR; return (np.sin(2 * np.pi * 52 * tt) * np.exp(-tt * 4) + lp(noise(1.2), 200) * np.exp(-tt * 8))
def clap(d):
    out = np.zeros(int(d * SR) + SR)
    for i in range(int(d * 26)): put(out, bp(noise(0.05), 800, 4000) * np.exp(-np.arange(int(0.05 * SR)) / SR * 90), rng.random() * d, 0.5 + rng.random() * 0.5)
    return out * env(len(out), 0.2, 0.8)
def scratch(d):
    n = int(d * SR); tt = np.arange(n) / SR
    return bp(noise(d), 2500, 7000) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3.2 * tt))) * 0.25
def birds(d):
    out = np.zeros(int(d * SR) + SR)
    for i in range(int(d * 1.5)):
        dd = 0.12; tt = np.arange(int(dd * SR)) / SR; f0 = 2800 + rng.random() * 1500
        put(out, np.sin(2 * np.pi * (f0 + 1500 * np.sin(2 * np.pi * 25 * tt)) * tt) * np.sin(np.pi * tt / dd) * 0.25, rng.random() * d)
    return out
def chime(): tt = np.arange(int(2.0 * SR)) / SR; return (np.sin(2 * np.pi * 880 * tt) + 0.5 * np.sin(2 * np.pi * 1320 * tt)) * np.exp(-tt * 2.2) * 0.6
def traffic(d): n = int(d * SR); tt = np.arange(n) / SR; return (lp(noise(d), 180, 2) * 1.2 + bp(noise(d), 300, 900) * 0.3 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * tt))) * env(n, 0.3, 0.3)
def idle(d): n = int(d * SR); tt = np.arange(n) / SR; return np.tanh(np.sin(2 * np.pi * 32 * tt) * 2) * (0.6 + 0.4 * np.sin(2 * np.pi * 8 * tt)) * 0.3 * env(n, 0.1, 0.2)
def cough(): out = np.zeros(int(0.8 * SR)); [put(out, bp(noise(0.14), 300, 2200) * np.exp(-np.arange(int(0.14 * SR)) / SR * 18) * 1.4, i * 0.22) for i in range(3)]; return out
def beeps(): out = np.zeros(int(1.2 * SR)); tt = np.arange(int(0.12 * SR)) / SR; [put(out, np.sign(np.sin(2 * np.pi * 1400 * tt)) * 0.3 * env(len(tt), 0.005, 0.02), i * 0.18) for i in range(5)]; return out
def tear(): tt = np.arange(int(0.45 * SR)) / SR; return bp(noise(0.45), 1200, 7000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 40 * tt))) * np.exp(-tt * 3) * 0.9
def boom(): tt = np.arange(int(2.5 * SR)) / SR; return (np.sin(2 * np.pi * (60 - 20 * tt / 2.5) * tt) * np.exp(-tt * 1.6) + lp(noise(2.5), 400) * np.exp(-tt * 3) * 0.6)
def flashpop(): tt = np.arange(int(0.35 * SR)) / SR; return hp(noise(0.35), 2000) * np.exp(-tt * 25) * 0.8 + np.sin(2 * np.pi * (3000 + 4000 * tt) * tt) * np.exp(-tt * 9) * 0.12
def wind(d): n = int(d * SR); tt = np.arange(n) / SR; return bp(noise(d), 250, 1400) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * tt) ** 2) * 0.5 * env(n, 0.4, 0.4)
def bell2(): tt = np.arange(int(1.6 * SR)) / SR; x = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((1180, 1), (2950, 0.5), (4400, 0.25))) * np.exp(-tt * 3.2); out = np.zeros(int(2.0 * SR)); put(out, x, 0); put(out, x, 0.28, 0.8); return out * 0.5
def swish(): tt = np.arange(int(0.4 * SR)) / SR; return bp(noise(0.4), 500, 2500) * np.sin(np.pi * tt / 0.4) ** 2 * 0.7
def wipers(d, period):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d: put(out, swish(), t); put(out, squelch() * 0.3, t + 0.35); t += period
    return out
def slide(): tt = np.arange(int(0.5 * SR)) / SR; return bp(noise(0.5), 600, 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * 30 * tt)) * np.exp(-tt * 2) * 0.6
def squeak(d):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d:
        tt = np.arange(int(0.18 * SR)) / SR; f0 = 1300 + 500 * rng.random()
        put(out, np.sin(2 * np.pi * (f0 + 300 * np.sin(2 * np.pi * 12 * tt)) * tt) * np.sin(np.pi * tt / 0.18) * 0.25, t); t += 0.42
    return out
def moo(): tt = np.arange(int(1.3 * SR)) / SR; f = 140 + 40 * np.sin(np.pi * tt / 1.3); x = sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 6)); return lp(x, 1200) * env(len(tt), 0.15, 0.4) * 0.6
def wahwah():
    out = np.zeros(int(2.4 * SR))
    for i, (f, d) in enumerate(((311, 0.45), (293, 0.45), (277, 0.45), (262, 1.0))):
        tt = np.arange(int(d * SR)) / SR; vib = 1 + (0.012 * np.sin(2 * np.pi * 6 * tt) if i == 3 else 0)
        x = sum(np.sin(2 * np.pi * np.cumsum(f * vib * k) / SR) / k ** 1.2 for k in range(1, 7)); put(out, lp(x, 1800) * env(len(tt), 0.03, 0.1) * 0.5, sum(dd for _, dd in ((311, 0.45), (293, 0.45), (277, 0.45))[:i]))
    return out
def engine(d): n = int(d * SR); tt = np.arange(n) / SR; return np.tanh(np.sin(2 * np.pi * 24 * tt) * 2 + lp(noise(d), 120) * 2) * 0.25 * env(n, 0.3, 0.3)
def rumble(d): n = int(d * SR); tt = np.arange(n) / SR; return (lp(noise(d), 140, 2) * 1.5 + np.sin(2 * np.pi * 38 * tt) * 0.2 * (0.6 + 0.4 * np.sin(2 * np.pi * 1.6 * tt))) * env(n, 0.3, 0.3)
def pencil(d): return scratch(d) * 0.7
def click(): tt = np.arange(int(0.06 * SR)) / SR; return hp(noise(0.06), 1500) * np.exp(-tt * 80)
def paper(): return tear() * 0.4
def clink(): tt = np.arange(int(0.5 * SR)) / SR; return sum(np.sin(2 * np.pi * f * tt) * g for f, g in ((2400, 1), (3900, 0.6), (5700, 0.3))) * np.exp(-tt * 9) * 0.5
def tap(): tt = np.arange(int(0.15 * SR)) / SR; return (bp(noise(0.15), 800, 4000) * np.exp(-tt * 40) + np.sin(2 * np.pi * 900 * tt) * np.exp(-tt * 30) * 0.5)
def clatter(d, rate=6.0):
    out = np.zeros(int(d * SR) + SR); t = 0.0; i = 0
    while t < d: put(out, tap() * (0.9 if i % 2 else 0.5), t); put(out, click() * 0.6, t + 0.5 / rate); t += 1 / rate; i += 1
    n = int(d * SR); out[:n] += np.tanh(np.sin(2 * np.pi * 45 * np.arange(n) / SR) * 2) * 0.08
    return out
def stitch(d, rate=9.0):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d: put(out, click() * 0.8, t); t += 1 / rate
    return out
def taps(d, rate=1.6):
    out = np.zeros(int(d * SR) + SR); t = 0.2
    while t < d: put(out, tap(), t, 0.7 + 0.3 * rng.random()); t += 1 / rate + rng.random() * 0.2
    return out
def laugh():
    out = np.zeros(int(1.6 * SR))
    for i in range(6):
        tt = np.arange(int(0.16 * SR)) / SR; f = 190 + 30 * (i % 2)
        x = sum(np.sin(2 * np.pi * f * k * tt) / k for k in range(1, 6)) + bp(noise(0.16), 500, 2500) * 0.5
        put(out, lp(x, 2500) * np.sin(np.pi * tt / 0.16) * 0.45 * (1 - i * 0.1), i * 0.22)
    return out
def doorslam(): tt = np.arange(int(1.0 * SR)) / SR; return (np.sin(2 * np.pi * 70 * tt) * np.exp(-tt * 9) + bp(noise(1.0), 100, 1200) * np.exp(-tt * 14)) * 1.1
def churchbell():
    out = np.zeros(int(3.4 * SR))
    for i in range(2):
        tt = np.arange(int(2.4 * SR)) / SR; x = sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((392, 1), (784, 0.5), (941, 0.35), (1176, 0.2))) * np.exp(-tt * 1.6)
        put(out, x * 0.5, i * 0.9)
    return out
def cheer(d):
    n = int(d * SR); tt = np.arange(n) / SR
    x = bp(noise(d), 400, 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * tt)) * env(n, 0.3, 0.6) * 0.5
    return x + clap(d)[:n] * 0.8

def horn(d=1.6):
    tt = np.arange(int(d * SR)) / SR
    x = sum(np.sin(2 * np.pi * f * k * tt) / k for f in (110, 138.6) for k in range(1, 6))
    return lp(x, 900) * env(len(tt), 0.08, 0.4) * 0.35
def gulls(d):
    out = np.zeros(int(d * SR) + SR)
    for i in range(int(d * 0.8) + 1):
        dd = 0.35; tt = np.arange(int(dd * SR)) / SR; f0 = 1400 + rng.random() * 400
        put(out, np.sin(2 * np.pi * np.cumsum(f0 - 600 * tt / dd + 80 * np.sin(2 * np.pi * 14 * tt)) / SR) * np.sin(np.pi * tt / dd) * 0.22, rng.random() * d)
    return out
def steps(d, rate=2.2, g=0.6):
    out = np.zeros(int(d * SR) + SR); t = 0.05
    while t < d: put(out, tap() * g, t, 0.7 + 0.3 * rng.random()); t += 1 / rate
    return out
def knock(): out = np.zeros(int(0.6 * SR)); put(out, tap(), 0); put(out, tap(), 0.18, 0.8); put(out, lp(noise(0.3), 300) * np.exp(-np.arange(int(0.3 * SR)) / SR * 12), 0, 0.6); return out
def riser(d):
    n = int(d * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(200 + 900 * (tt / d) ** 2) / SR) * 0.3 + bp(noise(d), 800, 5000) * 0.4 * (tt / d) ** 2
    return x * (tt / d) ** 1.5
def murmur(d): n = int(d * SR); tt = np.arange(n) / SR; return bp(noise(d), 250, 1200) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * tt) * np.sin(2 * np.pi * 1.3 * tt)) * 0.45 * env(n, 0.3, 0.4)
def glass_slide(): tt = np.arange(int(0.45 * SR)) / SR; return bp(noise(0.45), 1800, 6000) * np.sin(np.pi * tt / 0.45) * 0.45 + clink()[:int(0.45 * SR)] * 0.15
def slosh(): tt = np.arange(int(0.35 * SR)) / SR; return lp(noise(0.35), 900) * np.sin(np.pi * tt / 0.35) * 0.6
def spray(d): n = int(d * SR); tt = np.arange(n) / SR; return (hp(noise(d), 1800) * 0.4 + bp(noise(d), 300, 1500) * 0.3 * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * tt))) * env(n, 0.15, 0.3)
def crack(): tt = np.arange(int(0.25 * SR)) / SR; return np.tanh(hp(noise(0.25), 1500) * 5 * np.exp(-tt * 40)) * 0.8 + clink()[:int(0.25 * SR)] * 0.6
def tick(d):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d: put(out, click() * 0.5, t); t += 1.0
    return out
def hum(d): n = int(d * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 60 * tt) * 0.15 + lp(noise(d), 300) * 0.4) * env(n, 0.2, 0.3)


def ratchet(d, rate=22):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d: put(out, click(), t, 0.9); put(out, tap() * 0.3, t); t += 1 / rate
    return out
def gasp(): n = int(0.6 * SR); tt = np.arange(n) / SR; return bp(noise(0.6), 700, 3500) * np.sin(np.pi * tt / 0.6) ** 0.5 * np.exp(-tt * 2.5) * 0.9
def creak(d):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d:
        dd = 0.5; tt = np.arange(int(dd * SR)) / SR; f0 = 380 + 140 * rng.random()
        put(out, np.tanh(np.sin(2 * np.pi * np.cumsum(f0 + 60 * np.sin(2 * np.pi * 3 * tt)) / SR) * 3) * np.sin(np.pi * tt / dd) * 0.18, t); t += 0.9
    return out
def lathe(d): n = int(d * SR); tt = np.arange(n) / SR; return (bp(noise(d), 900, 3000) * 0.18 * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * tt)) + np.sin(2 * np.pi * 110 * tt) * 0.06) * env(n, 0.2, 0.3)
def whistle(d=0.9): tt = np.arange(int(d * SR)) / SR; return (sum(np.sin(2 * np.pi * f * tt) for f in (523, 659, 784)) / 3 + hp(noise(d), 2000) * 0.2) * env(len(tt), 0.05, 0.3) * 0.5
def ding(): tt = np.arange(int(1.4 * SR)) / SR; return (np.sin(2 * np.pi * 1318 * tt) + 0.4 * np.sin(2 * np.pi * 2637 * tt)) * np.exp(-tt * 3) * 0.5

def bark():
    out = np.zeros(int(0.9 * SR))
    for i in range(2):
        d = 0.16; tt = np.arange(int(d * SR)) / SR; f = 520 - 900 * tt
        x = np.tanh(sum(np.sin(2 * np.pi * np.cumsum(f * k) / SR) / k for k in range(1, 6)) * 2) + bp(noise(d), 600, 2500) * 0.6
        put(out, lp(x, 2600) * np.sin(np.pi * tt / d) * 0.55, i * 0.3)
    return out
def zap(d=0.5): n = int(d * SR); tt = np.arange(n) / SR; return np.tanh(hp(noise(d), 1200) * 3 * (np.abs(np.sin(2 * np.pi * 37 * tt)) > 0.5)) * np.exp(-tt * 4) * 0.6
def powerdown(d=1.2): n = int(d * SR); tt = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 2.5) + 20) / SR) * np.exp(-tt * 1.5) * 0.7
def ring(d=1.8):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d: tt = np.arange(int(0.05 * SR)) / SR; put(out, (np.sin(2 * np.pi * 1700 * tt) + np.sin(2 * np.pi * 2300 * tt)) * 0.4, t); t += 0.05 if (t % 0.9) < 0.6 else 0.3
    return out
def pulse(d, per=0.75):
    out = np.zeros(int(d * SR) + SR); t = 0.1
    while t < d: put(out, click() * 0.6, t); put(out, np.sin(2 * np.pi * 1000 * np.arange(int(0.05 * SR)) / SR) * 0.15 * np.exp(-np.arange(int(0.05 * SR)) / SR * 60), t); t += per
    return out
def heartbeat():
    out = np.zeros(int(1.0 * SR))
    for i, g in ((0, 1.0), (0.22, 0.7)): tt = np.arange(int(0.25 * SR)) / SR; put(out, np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 18) * g, i)
    return out
def crickets(d):
    out = np.zeros(int(d * SR) + SR); t = 0.0
    while t < d: tt = np.arange(int(0.07 * SR)) / SR; put(out, np.sin(2 * np.pi * 4300 * tt) * (np.sin(2 * np.pi * 45 * tt) > 0) * 0.12, t); t += 0.35 + 0.1 * rng.random()
    return out

WHIPS = (605, 1333, 1515, 1611, 1696)
for sid, (a, b) in shots.items():
    p = PLATE[sid]; fr = round(a * 30)
    if sid > 1: put(sfx, whoosh(0.45 if fr in WHIPS else 0.3), a - (0.25 if fr in WHIPS else 0.15), 0.7 if fr in WHIPS else 0.4)
    if p[0] == 'A': put(sfx, room(b - a), a, 0.9); put(sfx, hum(b - a), a, 0.35); put(sfx, pulse(b - a), a, 0.5 if fr < 1382 else 0.3)
    elif p[0] == 'D': put(sfx, room(b - a), a, 0.6); put(sfx, wind(b - a), a, 0.5); put(sfx, crickets(b - a), a, 0.6); put(sfx, tick(b - a), a, 0.6)
    elif p[0] == 'G': put(sfx, room(b - a), a, 0.9); put(sfx, birds(b - a), a, 0.25)
    elif p[0] == 'L': put(sfx, room(b - a), a, 0.9); put(sfx, hum(b - a), a, 0.3)
    elif p[0] == 'M': put(sfx, wind(b - a), a, 0.4); put(sfx, birds(b - a), a, 0.4)
    elif p[0] == 'T': put(sfx, murmur(b - a), a, 0.35)
    elif p[0] == 'K': put(sfx, waves(b - a), a, 0.8); put(sfx, gulls(b - a), a, 0.5)
F = lambda fr: fr / 30
# hook + the blackout
put(sfx, hit(0.5, 1800), st('Halloween')['e'] - 0.2, 0.4)
put(sfx, boom(), F(79) - 0.05, 0.9); put(sfx, powerdown(), F(79), 0.8); put(sfx, hit(0.6, 1500), F(79), 0.7); put(sfx, click(), F(87), 1.0)
put(sfx, riser(1.4), F(160) - 1.2, 0.5); put(sfx, hit(0.6, 2200), st('And some children')['e'] - 0.35, 0.9); put(sfx, click(), F(180), 1.0)
put(sfx, pop(), st('Their leash')['s'], 0.6); put(sfx, squeak(0.5), F(322), 0.5); put(sfx, hit(0.5, 1800), st('An extension')['s'], 0.6)
put(sfx, boom() * 0.5, F(392), 0.5); put(sfx, steps(1.6, 2.4, 0.5), F(392), 0.5)
put(sfx, hit(0.6, 1400), st("I'm not losing")['e'] - 0.3, 0.6)
# the garage
put(sfx, ring(1.4), F(608), 0.6); put(sfx, click(), F(625), 1.0); put(sfx, hit(0.4, 2400), F(704), 0.5)
put(sfx, ding(), st("First month")['s'], 0.5); put(sfx, wahwah() * 0.6, st('Eight dollars')['s'] + 0.05, 0.55)
put(sfx, pop(), F(944), 0.6); put(sfx, paper(), F(996), 0.8); put(sfx, paper(), F(1010), 0.5)
t = F(1060)
while t < F(1214): put(sfx, click(), t, 1.0); put(sfx, tap() * 0.4, t, 0.6); t += 1 / 1.8
put(sfx, riser(1.6), F(1215) - 1.5, 0.5); put(sfx, pop(), F(1215), 0.9); put(sfx, hit(0.6, 2400), F(1217), 0.8); put(sfx, chime(), F(1218), 0.4)
put(sfx, bark(), F(1340), 0.8); put(sfx, bark(), F(1362), 0.6)
put(sfx, chime(), F(1384), 0.4); put(sfx, hit(0.5, 2000), st("We're keeping")['e'] - 0.25, 0.6)
# today, the cinema, Hawaii
put(sfx, riser(1.8), F(1515) - 0.4, 0.5); put(sfx, hit(0.7, 1600), F(1520), 0.6)
put(sfx, boom(), F(1615), 0.7); put(sfx, zap(), F(1618), 0.7); put(sfx, zap(0.4), F(1640), 0.6)
put(sfx, boom(), F(1660), 0.6); put(sfx, zap(0.6), F(1661), 0.8); put(sfx, hit(0.6, 2200), F(1662), 0.8)
put(sfx, heartbeat(), F(1746), 0.9); put(sfx, heartbeat(), F(1772), 0.8)
put(sfx, pop(), st('So, what')['s'], 0.4); put(sfx, hit(0.4, 2400), st('Hours, or days')['s'], 0.5)

# ---------- ducking + mix ----------
v = np.zeros(N); v[:min(N, len(voice))] = voice[:N]
ve = np.convolve(np.abs(v), np.ones(int(0.25 * SR)) / int(0.25 * SR), 'same')
duck = 1 - 0.55 * np.clip(ve / (ve.max() * 0.25), 0, 1)
duck = np.convolve(duck, np.ones(int(0.12 * SR)) / int(0.12 * SR), 'same')
def rms(x): y = x[np.abs(x) > 1e-4]; return np.sqrt(np.mean(y ** 2)) if len(y) else 1
vr = rms(v)
m = mus / rms(mus) * vr * 0.35 * 10 ** (3 / 20)
s = sfx / rms(sfx) * vr * 0.5 * 10 ** (-6 / 20)
out = v + m * duck + s * (0.6 + 0.4 * duck)
fade = int(1.2 * SR); out[-fade:] *= np.linspace(1, 0, fade)
out = out / np.abs(out).max() * 0.89
sf.write('mix.wav', np.stack([out, out], 1), SR)
print('mix', round(len(out) / SR, 3), 's')

