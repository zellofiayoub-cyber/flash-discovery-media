# WQ02 Trench mix (from WQ01) - owner 12-31 rules: music from frame 0, light then building (rule C fallback: the folder
# assets/music/youtube-audio-library/ still has NO tracks, so tools/score.py real-instrument score + the drum build);
# voice first (ElevenLabs Alvin, local mix); a few effects tied to what is seen. Never ElevenLabs music.
# usage (inside shorts/jupiter/audio): python3 mix.py
import sys, os, re, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR, load
from score import render
W = json.load(open('../voice/words.json'))
NF = 906; END = NF / 30.0; total = END + 1.0
F = lambda fr: fr / 30.0
rng = np.random.default_rng(31)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def st2(x): return np.vstack([x, x]).astype(np.float32)
def env(d, a=0.2, r=0.3): t = np.arange(int(d * SR)) / SR; return np.minimum(1, t / a) * np.minimum(1, np.maximum(0, d - t) / r)
def roar(d, lo=60, hi=500, g=0.5): return st2(bp(noise(d), lo, hi) * env(d) * g)              # falling air / re-entry
def howl(d, g=0.5):  # wind: band-passed noise with a slowly moving centre
    t = np.arange(int(d * SR)) / SR; y = np.zeros_like(t)
    for c in (500, 900, 1400): y += bp(noise(d), c, c * 1.3) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.6 * t + c))
    return st2(y * env(d, 0.3, 0.4) * g)
def tinkle(d, n=40):  # ice crystals
    y = np.zeros(int(d * SR))
    for k in range(n):
        i = rng.integers(0, len(y) - 3000); tt = np.arange(3000) / SR; y[i:i + 3000] += np.sin(2 * np.pi * rng.uniform(2500, 6000) * tt) * np.exp(-tt * 50) * rng.uniform(0.1, 0.4)
    return st2(y)
def beeps(n=3, gap=0.35, f0=1400):
    y = np.zeros(int((n * gap + 0.2) * SR))
    for k in range(n): i = int(k * gap * SR); tt = np.arange(int(0.12 * SR)) / SR; y[i:i + len(tt)] += np.sin(2 * np.pi * f0 * tt) * env(0.12, 0.005, 0.02) * 0.4
    return st2(y)
def powerdown(d=1.0):
    t = np.arange(int(d * SR)) / SR; return st2(np.sin(2 * np.pi * np.cumsum(900 * np.exp(-t * 3)) / SR) * np.exp(-t * 2) * 0.35)
def squish(d=0.5):
    t = np.arange(int(d * SR)) / SR; return st2(np.sin(2 * np.pi * np.cumsum(200 * np.exp(-t * 4) + 60) / SR) * np.exp(-t * 5) * 0.6 + lp(noise(d), 700) * np.exp(-t * 9) * 0.4)
def sizzle(d): return st2(bp(noise(d), 3000, 9000) * env(d, 0.2, 0.4) * 0.3)
def flame(d): return st2((lp(noise(d), 300) * 0.8 + bp(noise(d), 300, 1500) * 0.3) * env(d, 0.3, 0.4) * (1 + 0.3 * np.sin(np.arange(int(d * SR)) / SR * 9)))
def drums(d, bpm=118):
    """the building beat: bars 1-2 kick only (light), then + hats, then + snare/clap, last third double-time hats +
    open hat; overall gain ramps -9 dB -> 0 dB over the video"""
    n = int(d * SR); y = np.zeros(n); beat = 60 / bpm; t = np.arange(n) / SR
    def hit(at, smp, g):
        i = int(at * SR); j = min(n, i + len(smp))
        if j > i: y[i:j] += smp[:j - i] * g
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


def bubbles(d, n=30):  # rising bubble blips
    y = np.zeros(int(d * SR))
    for k in range(n):
        i = rng.integers(0, len(y) - 4000); tt = np.arange(4000) / SR; f0 = rng.uniform(500, 1400)
        y[i:i + 4000] += np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2.5 * tt)) / SR) * np.exp(-tt * 40) * rng.uniform(0.15, 0.4)
    return st2(y)
def click(): tt = np.arange(int(0.05 * SR)) / SR; return st2(hp(noise(0.05), 2000) * np.exp(-tt * 120) * 0.8)
def thud(): tt = np.arange(int(0.5 * SR)) / SR; return st2(np.sin(2 * np.pi * (45 + 60 * np.exp(-tt * 20)) * tt) * np.exp(-tt * 8) * 0.9 + lp(noise(0.5), 400) * np.exp(-tt * 10) * 0.5)
def creak(d=1.2):
    t = np.arange(int(d * SR)) / SR; return st2(bp(noise(d), 150, 600) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)) * env(d, 0.2, 0.3) * 0.7)
render([(0.0, 'curious'), (F(178), 'tension'), (F(256), 'wonder'), (F(322), 'tension'), (F(497), 'tension'), (F(684), 'wonder'), (F(728), 'triumph')], total, 'score.wav', bpm=124, key='D', hits=[F(76), F(366), F(728)])
sc, _ = sf.read('score.wav', dtype='float32'); sc = sc.T
t = np.arange(sc.shape[1]) / SR; sc = sc * (10 ** ((-7 + 7 * np.minimum(1, t / END)) / 20))
dr = drums(total, 124); n = min(sc.shape[1], dr.shape[1]); music = sc[:, :n] + dr[:, :n] * 0.95
sf.write('music.wav', music.T, SR)
M = Mix(total); M.voice('../voice/voice.wav', chain=False); M.music('music.wav')
M.amb(st2(lp(noise(F(906) + 1), 180) * 0.25), 0, F(906) + 1, -17)          # underwater pressure bed
M.put_wav(bubbles(2.4, 14), 0.1, -13)                                      # hook: bubbles
M.put('whoosh-fast-medium', F(78), -11); M.put_wav(bubbles(1.5, 10), F(80), -14)   # dive
M.put('bass-rumble-medium', F(178), -10); M.put_wav(click(), F(200), -8)   # pitch black + lamp on
M.put_wav(tinkle(2.0, 25), F(258), -13)                                    # glowing fish
M.put('bass-rumble-medium', F(324), -12); M.put('whoosh-fast-hard', F(368), -9)   # anglerfish + shock
M.put('whoosh-medium-medium', F(409), -11); M.put_wav(tinkle(2.2), F(449), -10)  # dive + ice
M.put_wav(thud(), F(521), -7); M.put_wav(creak(1.4), F(602), -9); M.put('move-spring', F(652), -11)
M.put('whoosh-slow-medium', F(729), -9); M.put('bass-rumble-medium', F(730), -10)   # Everest reveal
M.put('whoosh-slow-medium', F(868), -11)
M.render('mix.wav', duck_db=-16.0)
