import numpy as np, soundfile as sf, json
from scipy.signal import butter, sosfilt
SR = 48000
rng = np.random.default_rng(7)
voice, vsr = sf.read('../voice/voice_raw.wav')
voice = np.interp(np.arange(int(len(voice) * SR / vsr)) / SR, np.arange(len(voice)) / vsr, voice)
W = json.load(open('../voice/words.json'))
shots = {int(a): (int(b) / 30, int(c) / 30) for a, b, c in (l.split() for l in open('shots.txt'))}
T = max(shots[max(shots)][1], len(voice) / SR + 1.5)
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
# ---------- music: original score ----------
mus = np.zeros(N)
def note(f, dur, kind='pad'):
    n = int(dur * SR); tt = np.arange(n) / SR
    if kind == 'pad':
        x = sum(np.sin(2 * np.pi * f * k * tt + rng.random() * 6) / k ** 1.3 for k in range(1, 7))
        x += 0.5 * sum(np.sin(2 * np.pi * f * 1.004 * k * tt) / k ** 1.5 for k in range(1, 5))
        return lp(x, 1400) * env(n, 0.8, 1.2)
    if kind == 'pluck':
        x = sum(np.sin(2 * np.pi * f * k * tt) / k ** 1.2 for k in range(1, 6)) * np.exp(-tt * 5)
        return x * env(n, 0.003, 0.05)
    x = np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)
    return x * np.exp(-tt * 2.2) * env(n, 0.005, 0.05)
A2, C3, D3, E3, F3, G3, A3 = 110, 130.8, 146.8, 164.8, 174.6, 196, 220
dark = [(A2, [A3, C3 * 2, E3 * 2]), (F3 / 2, [F3, A3, C3 * 2]), (D3, [D3 * 2, F3 * 2, A3]), (E3, [E3, 207.7, 246.9])]
bright = [(F3 / 2, [F3, A3, C3 * 2]), (C3, [C3 * 2, E3 * 2, G3 * 2]), (G3 / 2, [G3, 246.9, D3 * 2]), (A2, [A3, C3 * 2, E3 * 2])]
bpm = 92; beat = 60 / bpm; bar = beat * 4
fair0, fair1 = shots[10][0], shots[16][0]
end0 = shots[31][0]
k = 0; tb = 0.0
while tb < T:
    brightNow = fair0 <= tb < fair1 or tb >= end0
    root, chord = (bright if brightNow else dark)[k % 4]
    for f in chord: put(mus, note(f, bar + 1.2), tb, 0.07)
    put(mus, note(root / 2, bar + 1.0), tb, 0.10)
    for b in range(4):
        tt = tb + b * beat
        if fair0 <= tt < fair1:
            put(mus, note(chord[(b + k) % 3] * 2, 0.4, 'pluck'), tt, 0.09); put(mus, note(root, 0.5, 'bass'), tt, 0.16 if b % 2 == 0 else 0.1)
        else:
            put(mus, note(root, 0.6, 'bass'), tt, 0.2 if b in (0, 2) else 0.0)
        if shots[17][0] <= tb < shots[20][0]: put(mus, note(chord[b % 3] * 2, 0.3, 'pluck'), tt + beat / 2, 0.07)
    k += 1; tb += bar
# ---------- sfx ----------
sfx = np.zeros(N)
noise = lambda d: rng.standard_normal(int(d * SR))
def whoosh(d=0.35):
    n = int(d * SR); x = noise(d); y = np.zeros(n)
    for i in range(0, n, 480):
        fc = 300 + 2700 * i / n; y[i:i + 480] = bp(x[i:i + 480], max(100, fc * 0.6), fc)
    return y * np.sin(np.linspace(0, np.pi, n)) ** 2 * 0.5
def boom(d=2.5):
    n = int(d * SR); tt = np.arange(n) / SR
    x = lp(noise(d), 160, 4) * 6 * np.exp(-tt * 1.6) + np.sin(2 * np.pi * 42 * tt) * np.exp(-tt * 2) * 0.8
    return np.tanh(x)
def hit(d=0.5, f=1800): return np.tanh(bp(noise(d), 200, f) * 4 * np.exp(-np.arange(int(d * SR)) / SR * 9))
def tick(): return bp(noise(0.03), 2500, 7000) * np.exp(-np.arange(int(0.03 * SR)) / SR * 200) * 1.2
def clank(): tt = np.arange(int(0.6 * SR)) / SR; return (sum(np.sin(2 * np.pi * f * tt) for f in (520, 1310, 2210)) / 3) * np.exp(-tt * 7)
def chime(): tt = np.arange(int(1.6 * SR)) / SR; return (np.sin(2 * np.pi * 880 * tt) + 0.5 * np.sin(2 * np.pi * 1320 * tt)) * np.exp(-tt * 2.5) * 0.6
def crowd(d):
    n = int(d * SR); tt = np.arange(n) / SR
    x = sum(bp(noise(d), 250 + 90 * i, 600 + 120 * i) * (0.6 + 0.4 * np.sin(2 * np.pi * (0.3 + i * 0.17) * tt)) for i in range(6))
    return x * 0.25 * env(n, 0.5, 0.5)
def rumble(d): return lp(noise(d), 120, 4) * 1.4 * env(int(d * SR), 0.6, 0.6)
def flutter(d=1.2):
    n = int(d * SR); x = hp(noise(d), 2000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 14 * np.arange(n) / SR))); return x * 0.3 * env(n, 0.05, 0.4)
def gallop(d):
    out = np.zeros(int(d * SR) + SR)
    for i in range(int(d / 0.35)):
        for o in (0, 0.07, 0.16): put(out, lp(noise(0.05), 900) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80) * 2, i * 0.35 + o)
    return out
for sid, (a, b) in shots.items():
    if sid > 1: put(sfx, whoosh(0.3), a - 0.15, 0.35)
put(sfx, boom(), shots[6][0] + 0.2, 0.9)
put(sfx, rumble(shots[7][1] - shots[6][0]), shots[6][0], 0.5)
for sid in (2, 7, 17, 18, 19, 21, 22, 23):
    a, b = shots[sid]; put(sfx, rumble(b - a), a, 0.25)
put(sfx, crowd(fair1 - fair0), fair0, 0.35)
a, b = shots[14]
for i in range(int((b - a) / 0.25)): put(sfx, tick(), a + i * 0.25, 0.5)
put(sfx, hit(0.4, 1200), shots[16][0] + 0.6, 0.4)
for w in (110, 112): put(sfx, hit(0.5, 900), ws(w), 0.6)
put(sfx, flutter(1.6), shots[26][0], 0.6)
a, b = shots[28]; put(sfx, gallop(ws(169) - a), a, 0.35)
put(sfx, hit(0.9, 5000), ws(169), 0.9); put(sfx, boom(1.0), ws(169), 0.4)
put(sfx, clank(), ws(181), 0.6)
put(sfx, chime(), shots[31][0] + 0.2, 0.35)
# ---------- ducking + mix (music +3 dB, sfx -6 dB, voice unchanged) ----------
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
