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
NF = 1014; END = NF / 30.0; total = END + 1.0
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

# score: tension (the war phone) -> comedy ("is this Santa Claus?" / the Sears ad / the joke) -> hope (he plays Santa)
# -> triumph (a thousand volunteers, the loop line); hits on "Santa Claus?" and "four-star"
render([(0.0, 'tension'), (F(262), 'comedy'), (F(690), 'hope'), (F(830), 'triumph')],
       total, 'score.wav', bpm=120, key='D', hits=[wt('Claus', 8.0), wt('four', 19.0)])
sc, _ = sf.read('score.wav', dtype='float32'); sc = sc.T
t = np.arange(sc.shape[1]) / SR; sc = sc * (10 ** ((-6 + 6 * np.minimum(1, t / END)) / 20))   # the score builds too
dr = drums(total, 120); n = min(sc.shape[1], dr.shape[1]); music = sc[:, :n] + dr[:, :n] * 0.9
f = int(0.03 * SR); music[:, :f] *= np.linspace(0.6, 1, f)
sf.write('music.wav', music.T, SR)
M = Mix(total)
M.voice('../voice/voice.wav', chain=False)
M.music('music.wav')
src = open(os.path.expanduser('~/studio/src/videos/norad/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
for i, (a, p) in enumerate(SHOTS):   # one quiet bed per location
    b = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else NF; t0, t1 = F(a), F(b) + (1.0 if b == NF else 0)
    M.amb(hum(t1 - t0) if p[0] == 'W' else room(t1 - t0), t0, t1, -10)
# 1 the red phone rings: from frame 0 (continuing the loop tail) until he grabs it (f 124), and again at 968 -> the end
M.put_wav(ringseg(F(124)), 0.0, -5); M.put_wav(ringseg(END + 1.0 - F(968)), F(968), -5)
# 2 pick-up / hang-up clicks
M.put('click-latch-firm', F(124), -6); M.put('click-latch-medium', F(938), -6)
# 3 "Is this Santa Claus?" - the one impact
M.put('impact-light-firm', wt('Claus', 8.0), -7)
# 4 the kid sniffles
M.put_wav(sob(), F(345), -8)
# 5 paper rustle for the ad
M.put('writing-pencil-draw', F(392), -14)
# 6 sleigh bells on the board
M.put_wav(jingle(3.0), F(832), -12)
M.put('whoosh-medium-soft', F(323), -14)
M.render('mix.wav', duck_db=-16.0)
