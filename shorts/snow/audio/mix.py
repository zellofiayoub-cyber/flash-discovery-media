# EP18 Snow mix - SOUND v3 rules (few real effects tied to what is seen; voice first) + OWNER 12-20 MUSIC RULE C:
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
NF = 948; END = NF / 30.0; total = END + 1.0
F = lambda fr: fr / 30.0
def wt(word, after=0.0):
    return next(w['s'] for w in W if w['s'] >= after - 1e-6 and re.sub(r'[^\w]', '', w['w']).lower().startswith(word.lower()))
rng = np.random.default_rng(18)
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

if not os.path.exists('el_fire.wav'): os.system('ffmpeg -nostdin -v error -y -i el_fire.mp3 -ar 48000 -ac 2 el_fire.wav')
fire = load('el_fire.wav')
# score: light curious pizzicato -> comedy -> wonder (the sound stage) -> tension -> triumph on the loop line
render([(0.0, 'curious'), (F(300), 'comedy'), (F(500), 'wonder'), (F(650), 'tension'), (F(790), 'triumph')],
       total, 'score.wav', bpm=118, key='D', hits=[wt('Asbestos', 20.0)])
sc, _ = sf.read('score.wav', dtype='float32'); sc = sc.T
t = np.arange(sc.shape[1]) / SR; sc = sc * (10 ** ((-6 + 6 * np.minimum(1, t / END)) / 20))   # the score builds too
dr = drums(total); n = min(sc.shape[1], dr.shape[1]); music = sc[:, :n] + dr[:, :n] * 0.9
f = int(0.03 * SR); music[:, :f] *= np.linspace(0.6, 1, f)
sf.write('music.wav', music.T, SR)
M = Mix(total)
M.voice('../voice/voice.wav', chain=False)
M.music('music.wav')
src = open(os.path.expanduser('~/studio/src/videos/snow/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
for i, (a, p) in enumerate(SHOTS):   # one quiet bed per location
    b = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else NF; t0, t1 = F(a), F(b) + (1.0 if b == NF else 0)
    M.amb(room(t1 - t0), t0, t1, -8)
# 1 the kid's throws (frame -8 -> at 0 the puff is still audible; 46; the loop tail 940)
M.put_wav(toss()[:, int(0.27 * SR):], 0.0, -4); M.put_wav(toss(), F(46), -4); M.put_wav(toss(), F(940), -4)
# 2 mom shakes the box over the tree
M.put_wav(shake(3.4), F(82), -6); M.put_wav(shake(2.0), F(728), -9)
# 3 the one impact: "SAFE snow" (a light hit)
M.put('impact-light-firm', wt('SAFE'), -6)
# 4 the cotton-snow fire (EP17 ElevenLabs fire)
M.put_wav(fire[:, :int(2.0 * SR)], F(304), -5); M.amb(crackle(2.0, 0.8), F(304), F(362), -9)
# 5 dad's footsteps + the box stack
for k in range(4): M.put_wav(step(), F(366 + k * 16), -8)
M.put('foley-card-touch', F(430), -6)
# whoosh: home -> 1939 sound stage, 6 the film camera rolls
M.put('whoosh-medium-soft', F(498), -12)
M.amb(whir(F(650 - 500)), F(500), F(650), -10)
# 7 tinsel shimmer (a soft glassy touch)
M.put('foley-glass-touch', F(662), -10)
# 8 the hazmat suit: respirator breaths + the family's shock sting
M.put_wav(breath(), F(796), -4)
M.put('impact-light-soft', F(812), -6)
M.render('mix.wav', duck_db=-16.0)
