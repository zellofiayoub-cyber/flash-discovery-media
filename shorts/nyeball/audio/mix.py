# EP19 NORAD mix (from EP18 snow/audio/mix.py) - SOUND v3 rules (few real effects tied to what is seen; voice first) + OWNER 12-20 MUSIC RULE C:
# energetic music under the voice from the very first frame, a light beat at the start that builds steadily to the
# end, voice clearly on top (music ~-19 dB under speech: music_db -3 vs the voice + -16 dB duck), never ElevenLabs
# music. assets/music/youtube-audio-library/ has NO tracks yet (the owner still has to download them from YouTube
# Studio's Audio Library), so this is the skill's own score (tools/score.py, General MIDI orchestra) + a synthesized
# drum layer, both shaped as a build: quiet light beat -> fuller -> biggest at the loop line.
# ElevenLabs SFX were "busy" on the free tier today -> el_fire.mp3 re-used from EP17, the rest synthesized / sfx-kit.
# usage (inside shorts/snow/audio): python3 mix.py
import sys, os, re, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR, load
from score import render

W = json.load(open('../voice/words.json'))
NF = 1020; END = NF / 30.0; total = END + 1.0
F = lambda fr: fr / 30.0
def wt(word, after=0.0):
    return next(w['s'] for w in W if w['s'] >= after - 1e-6 and re.sub(r'[^\w]', '', w['w']).lower().startswith(word.lower()))
rng = np.random.default_rng(19)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def st2(x): return np.vstack([x, x]).astype(np.float32)
def room(d): return st2(lp(noise(d), 500) * 0.1 + bp(noise(d), 90, 260) * 0.05)
def shake(d, rate=9.0):  # powdery snow shaken out of a cardboard box: soft noise puffs at the shake rate
    t = np.arange(int(d * SR)) / SR; env = np.maximum(0, np.sin(2 * np.pi * rate * t)) ** 3 * np.minimum(1, t / 0.1) * np.minimum(1, (d - t) / 0.2)
    return st2(bp(noise(d), 1500, 7000) * env * 0.5 + lp(noise(d), 400) * env * 0.2)
def toss(d=0.5):  # a handful thrown: one airy puff
    t = np.arange(int(d * SR)) / SR; env = np.exp(-t * 7) * np.minimum(1, t / 0.02)
    return st2(bp(noise(d), 900, 6000) * env * 0.8)
def whir(d):  # 1930s film camera: motor whine + sprocket clatter at 24 fps
    t = np.arange(int(d * SR)) / SR; e = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.3)
    cl = (np.sin(2 * np.pi * 24 * t) > 0.92).astype(float)
    return st2((np.sin(2 * np.pi * 180 * t) * 0.08 + bp(noise(d), 2000, 6000) * lp(cl, 200) * 0.5) * e)
def breath(d=2.6):  # respirator: two filtered breaths with valve clicks
    t = np.arange(int(d * SR)) / SR; y = np.zeros_like(t)
    for a, b in ((0.0, 0.9), (1.3, 2.3)):
        m = (t >= a) & (t < b); u = (t[m] - a) / (b - a); y[m] += np.sin(np.pi * u) ** 2
    y = bp(noise(d), 300, 2500) * y * 0.6
    for c in (0.9, 2.3): i = int(c * SR); y[i:i + 200] += np.hanning(200) * 0.6
    return st2(y)
def step():
    d = 0.18; t = np.arange(int(d * SR)) / SR; return st2(lp(noise(d), 600) * np.exp(-t * 30) * 0.9)
def crackle(d, g=1.0):
    n = int(d * SR); cr = np.zeros(n); idx = rng.integers(0, n, int(d * 60)); cr[idx] = rng.uniform(-1, 1, len(idx))
    return st2((lp(noise(d), 250, 3) * 0.5 + bp(cr, 800, 5000) * 3.0) * g)

def drums(d, bpm=118):
    """the building beat: bars 1-2 kick only (light), then + hats, then + snare/clap, last third double-time hats +
    open hat; overall gain ramps -9 dB -> 0 dB over the video"""
    n = int(d * SR); y = np.zeros(n); beat = 60 / bpm; t = np.arange(n) / SR
    def hit(at, smp, g):
        i = int(at * SR); j = min(n, i + len(smp)); y[i:j] += smp[:j - i] * g
    kt = np.arange(int(0.25 * SR)) / SR; kick = np.sin(2 * np.pi * (50 + 90 * np.exp(-kt * 30)) * kt) * np.exp(-kt * 12)
    hat = hp(rng.standard_normal(int(0.05 * SR)), 7000) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80)
    oh = hp(rng.standard_normal(int(0.25 * SR)), 6000) * np.exp(-np.arange(int(0.25 * SR)) / SR * 12)
    sn = (bp(rng.standard_normal(int(0.2 * SR)), 1200, 6000) * 0.8 + np.sin(2 * np.pi * 190 * np.arange(int(0.2 * SR)) / SR) * 0.5) * np.exp(-np.arange(int(0.2 * SR)) / SR * 18)
    k = 0; tb = 0.0
    while tb < d:
        prog = tb / d
        for b in range(4):
            at = tb + b * beat
            if at >= d: break
            if b in (0, 2) or (prog > 0.55 and b == 3): hit(at, kick, 1.0)
            if prog > 0.12: hit(at + beat / 2, hat, 0.35)
            if prog > 0.3 and b in (1, 3): hit(at, sn, 0.7)
            if prog > 0.65: hit(at + beat / 4, hat, 0.25); hit(at + 3 * beat / 4, hat, 0.25)
            if prog > 0.8 and b == 3: hit(at + beat / 2, oh, 0.3)
        tb += 4 * beat; k += 1
    ramp = 10 ** ((-9 + 9 * np.minimum(1, t / d)) / 20)
    return st2(y * ramp * 0.5)

def ringseg(d, on=0.95, off=0.3):  # an electromechanical bell ringing in bursts (the recorded kit ring is a single burst)
    t = np.arange(int(d * SR)) / SR; ph = t % (on + off); env = (ph < on) * np.minimum(1, ph / 0.01) * np.minimum(1, np.maximum(0, on - ph) / 0.03)
    clap = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 20 * t))
    bell = sum(np.sin(2 * np.pi * f0 * t) * g for f0, g in ((1150, 1.0), (1720, 0.55), (2950, 0.3), (4100, 0.15)))
    return st2(bell * clap * env * 0.25)
def hum(d):  # the ops room: transformer hum + ventilation + a soft radar sweep every 2 s
    t = np.arange(int(d * SR)) / SR; ping = np.zeros_like(t)
    for c in np.arange(0.4, d, 2.0): m = t >= c; ping[m] += np.exp(-(t[m] - c) * 6) * np.sin(2 * np.pi * 880 * (t[m] - c))
    return st2(np.sin(2 * np.pi * 60 * t) * 0.05 + np.sin(2 * np.pi * 120 * t) * 0.03 + lp(noise(d), 300) * 0.08 + ping * 0.06)
def jingle(d):  # sleigh bells: random small metallic dings
    n = int(d * SR); y = np.zeros(n)
    for k in range(int(d * 22)):
        i = rng.integers(0, n - 4000); tt = np.arange(4000) / SR; f0 = rng.uniform(3000, 5200)
        y[i:i + 4000] += np.sin(2 * np.pi * f0 * tt) * np.exp(-tt * 40) * rng.uniform(0.2, 0.6)
    return st2(y * np.minimum(1, np.arange(n) / SR / 0.3))
def sob(d=1.6):  # a child's soft sniffling (filtered breaths)
    t = np.arange(int(d * SR)) / SR; y = np.zeros_like(t)
    for c in (0.0, 0.35, 0.95): m = (t >= c) & (t < c + 0.22); y[m] += np.sin(np.pi * (t[m] - c) / 0.22) ** 2
    return st2(bp(noise(d), 600, 4000) * y * 0.4)

# --- EP21 sounds
def burst(g=1.0, d=1.6):  # a distant aerial shell: soft thump + crackling tail (owner 12-25: nothing loud in the first 2 s)
    t = np.arange(int(d * SR)) / SR; th = np.sin(2 * np.pi * (48 + 50 * np.exp(-t * 18)) * t) * np.exp(-t * 6) + lp(noise(d), 260) * np.exp(-t * 5) * 0.9
    cr = np.zeros_like(t); idx = rng.integers(int(0.25 * SR), len(t), 170); cr[idx] = rng.uniform(-1, 1, 170); return st2((th + bp(cr, 1500, 7000) * 3.0 * np.exp(-t * 2.2)) * g)
def launch(d=0.7):
    t = np.arange(int(d * SR)) / SR; return st2(np.sin(2 * np.pi * np.cumsum(500 + 1700 * (t / d) ** 1.4) / SR) * 0.12 * np.sin(np.pi * t / d) + bp(noise(d), 1200, 5000) * 0.25 * np.sin(np.pi * t / d) ** 2)
def crowd(d, exc=0.5):  # murmur: many detuned formant-noise voices, slow random swells
    t = np.arange(int(d * SR)) / SR; y = np.zeros(len(t))
    for k in range(14):
        f0 = rng.uniform(280, 900); e = 0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(0.7, 2.6) * t + rng.uniform(0, 6)); y += bp(noise(d), f0, f0 * 1.35) * e ** 2
    return st2(y * 0.22 * exc)
def cheer(d=1.8):
    t = np.arange(int(d * SR)) / SR; e = np.minimum(1, t / 0.25) * np.minimum(1, (d - t) / 0.7); return st2(sum(bp(noise(d), f, f * 1.25) for f in (520, 780, 1100, 1650, 2300)) * e * 0.35)
def sizz(d=0.5):
    t = np.arange(int(d * SR)) / SR; return st2(bp(noise(d), 3500, 10000) * np.exp(-t * 6) * np.minimum(1, t / 0.01) * 0.4)
def creak(d=0.7, f0=170):
    t = np.arange(int(d * SR)) / SR; ph = np.cumsum(f0 * (1 + 0.25 * np.sin(2 * np.pi * 1.3 * t)) * (1 + 0.04 * rng.standard_normal(len(t)))) / SR; saw = 2 * (ph % 1) - 1; return st2(bp(saw, 300, 2400) * np.abs(np.sin(np.pi * t / d)) ** 0.7 * 0.35)
def bulbs(n=26, d=1.2):
    y = np.zeros(int((d + 0.2) * SR))
    for k in range(n):
        i = int(d * (k / n) ** 0.8 * SR); tt = np.arange(2600) / SR; y[i:i + 2600] += np.sin(2 * np.pi * (1500 + 60 * k) * tt) * np.exp(-tt * 70) * 0.35
    return st2(y)
def boomt(d=0.5):
    t = np.arange(int(d * SR)) / SR; return st2(np.sin(2 * np.pi * (60 + 70 * np.exp(-t * 25)) * t) * np.exp(-t * 9) * 0.9 + lp(noise(d), 900) * np.exp(-t * 22) * 0.5)
def bells(d=2.6):
    t = np.arange(int(d * SR)) / SR; y = np.zeros_like(t)
    for c, f0 in ((0.0, 523), (0.42, 659), (0.84, 784), (1.26, 1047)):
        m_ = t >= c; tt = t[m_] - c; y[m_] += sum(np.sin(2 * np.pi * f0 * r * tt) * g * np.exp(-tt * dc) for r, g, dc in ((1, 1, 2.2), (2.76, 0.4, 4), (5.4, 0.2, 7))) * 0.22
    return st2(y)
# score: comic danger -> comedy (the ban, the boss) -> wonder (the ball) -> triumph (lit hats, today), building all along
render([(0.0, 'tension'), (F(278), 'comedy'), (F(431), 'wonder'), (F(577), 'comedy'), (F(610), 'hope'), (F(763), 'triumph')], total, 'score.wav', bpm=124, key='D', hits=[wt('banned', 9.0), wt('lit', 26.0), F(848)])
sc, _ = sf.read('score.wav', dtype='float32'); sc = sc.T
t = np.arange(sc.shape[1]) / SR; sc = sc * (10 ** ((-6 + 6 * np.minimum(1, t / END)) / 20))
dr = drums(total, 124); n = min(sc.shape[1], dr.shape[1]); music = sc[:, :n] + dr[:, :n] * 0.95
f = int(0.03 * SR); music[:, :f] *= np.linspace(0.6, 1, f)
sf.write('music.wav', music.T, SR)
M = Mix(total); M.voice('../voice/voice.wav', chain=False); M.music('music.wav')
src = open(os.path.expanduser('~/studio/src/videos/nyeball/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
for i, (a, p) in enumerate(SHOTS):
    b = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else NF; t0, t1 = F(a), F(b) + (1.0 if b == NF else 0)
    M.amb(crowd(t1 - t0, 0.9 if p in ('S1', 'S2', 'S3', 'S4', 'M1') else 0.5 if p == 'C1' else 0.12), t0, t1, -11)
# fireworks: quiet far crackle under the hook, real bursts only from the tower shot on
for fr, db in ((66, -17), (104, -16), (148, -8), (182, -9), (214, -9), (246, -12), (968, -16), (1000, -18)): M.put_wav(burst(), F(fr), db)
for fr in (135, 170, 202): M.put_wav(launch(), F(fr), -15)
for fr in (70, 84, 99, 116): M.put_wav(sizz(), F(fr), -13)
for fr in (326, 341): M.put_wav(boomt(0.35), F(fr), -12)           # the boss's fist on the desk
M.put('whoosh-medium-soft', F(446), -9)                              # the cloth comes off
M.put_wav(creak(1.2, 120), F(532), -9)                               # the ball sways on the tower
M.put_wav(bulbs(), F(616), -11)
for fr in (694, 712, 730, 748): M.put_wav(creak(0.5, 210), F(fr), -13)  # ropes
M.put_wav(bells(), F(763), -13); M.put_wav(bulbs(10, 0.25), F(814), -8)
M.put_wav(cheer(2.6), F(850), -10); M.put_wav(boomt(), F(848), -6)
M.render('mix.wav', duck_db=-16.0)
