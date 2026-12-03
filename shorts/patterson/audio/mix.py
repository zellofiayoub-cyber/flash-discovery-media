# Clair Patterson short: original synth score + synthesized SFX, ducked under the voice. music +3 dB, SFX -6 dB.
import numpy as np, soundfile as sf, json
from scipy.signal import butter, sosfilt
SR = 48000
rng = np.random.default_rng(11)
voice, vsr = sf.read('../voice/voice_raw.wav')
voice = np.interp(np.arange(int(len(voice) * SR / vsr)) / SR, np.arange(len(voice)) / vsr, voice)
W = json.load(open('../voice/words.json'))
shots = {int(a): (int(b) / 30, int(c) / 30) for a, b, c in (l.split() for l in open('shots.txt'))}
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
# D minor (sad) / F major (hopeful)
Dm = (73.4, [146.8, 174.6, 220.0]); Bb = (58.3, [116.5, 146.8, 174.6]); F = (87.3, [174.6, 220.0, 261.6]); C = (65.4, [130.8, 164.8, 196.0])
G = (98.0, [196.0, 246.9, 293.7]); Am = (110.0, [220.0, 261.6, 329.6])
sad = [Dm, Bb, F, C]; hope = [F, C, Dm, Bb]; bright = [F, G, Am, C]
bpm = 84; beat = 60 / bpm; bar = beat * 4
def mood(t):
    if t < shots[11][0]: return sad, 'sad'
    if t < shots[14][0]: return bright, 'bright'
    if t < shots[17][0]: return sad, 'sad'
    if t < shots[21][0]: return bright, 'comic'
    if t < shots[25][0]: return sad, 'sad'
    return hope, 'hope'
k = 0; tb = 0.0
while tb < T:
    prog, mode = mood(tb)
    root, chord = prog[k % 4]
    for f in chord: put(mus, note(f, bar + 1.2), tb, 0.06)
    put(mus, note(root, bar + 1.0), tb, 0.08)
    for b in range(8):
        tt = tb + b * beat / 2
        if mode in ('bright', 'hope'): put(mus, note(chord[(b * 2 + k) % 3] * 2, 0.6, 'uke'), tt, 0.08 if b % 2 == 0 else 0.05)
        elif mode == 'comic' and b % 2 == 0: put(mus, note(chord[(b // 2) % 3], 0.4, 'uke'), tt, 0.1)
        elif mode == 'sad' and b in (0, 3, 6): put(mus, note(chord[b % 3] * 2, 1.6, 'bell'), tt, 0.05)
    for b in range(4):
        if mode != 'sad' or b in (0, 2): put(mus, note(root, 0.6, 'bass'), tb + b * beat, 0.16 if b % 2 == 0 else 0.09)
    k += 1; tb += bar
# ---------- sfx ----------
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
for sid, (a, b) in shots.items():
    if sid > 1: put(sfx, whoosh(0.3), a - 0.15, 0.35)
for sid in (1, 2, 15):
    a, b = shots[sid]; put(sfx, traffic(b - a + 0.3), a, 0.8)
for sid in (26, 27):
    a, b = shots[sid]; put(sfx, traffic(b - a + 0.3), a, 0.45); put(sfx, birds(b - a), a, 0.6)
for sid in (25, 28):
    a, b = shots[sid]; put(sfx, birds(b - a), a, 0.6)
a, b = shots[2]; put(sfx, idle(b - a), a, 0.6); put(sfx, cough(), ws(6) + 0.2, 0.8)
for sid in (3, 4, 6, 8, 9, 10, 14, 30):
    a, b = shots[sid]; put(sfx, room(b - a), a, 1)
put(sfx, thud(), ws(15) - 0.05, 0.8)
put(sfx, hit(0.35, 1400), ws(29), 0.5); put(sfx, beeps(), ws(29) + 0.05, 0.6)
a, b = shots[10]; put(sfx, scratch(0.6), a + 0.1, 1.0); put(sfx, whoosh(0.3), a + 0.6, 0.5)
for sid in (11, 12):
    a, b = shots[sid]; put(sfx, hiss(b - a) * 0.5, a, 0.6)
put(sfx, boom(), ws(62) - 0.1, 0.9); put(sfx, chime(), ws(62), 0.35)
a, b = shots[16]; put(sfx, hiss(b - a), a + 0.2, 0.8); put(sfx, thud() * 0.6, ws(86) + 0.1, 0.7)
for sid in (17, 18, 19):
    a, b = shots[sid]; t = a
    while t < b: put(sfx, flashpop(), t + 0.02, 0.6); t += 11 / 30
a, b = shots[18]; put(sfx, squelch(), a + 0.3, 0.7); put(sfx, squelch(), a + 0.9, 0.6)
a, b = shots[19]; put(sfx, clap(b - a), a + 0.2, 0.6)
put(sfx, note(220, 1.6, 'bell') * 0.5, ws(109), 0.5)
a, b = shots[22]; put(sfx, bubbles(b - a), a + 0.25, 0.7)
put(sfx, tear(), ws(129) - 0.03, 0.9)
a, b = shots[24]; put(sfx, scratch(0.5), ws(136) + 0.1, 0.9)
put(sfx, chime(), ws(178), 0.45)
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
