# EP17 Lights mix - SOUND v3 rules (few, REAL effects tied to what is seen; voice first; music ducked -16 dB).
# Voice = ElevenLabs (eleven_v4, Alvin) - its download works from this sandbox since 12-20, so the mix is local again
# (no vidIQ assembly). Story SFX generated with ElevenLabs sound effects (el_fire.wav: a tree catching fire,
# el_paper.wav: a newspaper slapped on a table); sfx-kit only for real recordings (coins, wood, latch, whooshes).
# Loop: the Mix is rendered 1 s longer than the picture (audiokit fades the tail) and the encode trims it; the fire
# at the end (1062-) runs into the fire at frame 0.  usage (inside shorts/lights/audio): python3 mix.py
import sys, os, re, json, numpy as np
from scipy.signal import butter, sosfilt
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix, SR, load
from score import render

W = json.load(open('../voice/words.json'))
src = open(os.path.expanduser('~/studio/src/videos/lights/Film.tsx')).read()
SHOTS = [(int(a), b) for a, b in re.findall(r'\[(\d+), "([A-Z]\d)"\]', src.split('export const SHOTS')[1].split('];')[0])]
NF = 1110; END = NF / 30.0; total = END + 1.0
F = lambda fr: fr / 30.0
def wt(word, after=0.0):
    return next(w['s'] for w in W if w['s'] >= after - 1e-6 and re.sub(r'[^\w]', '', w['w']).lower().startswith(word.lower()))
rng = np.random.default_rng(17)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def noise(d): return rng.standard_normal(int(d * SR))
def st2(x): return np.vstack([x, x]).astype(np.float32)
def room(d): return st2(lp(noise(d), 500) * 0.1 + bp(noise(d), 90, 260) * 0.05)
def crackle(d, g=1.0):  # fire bed: low roar + random pops
    n = int(d * SR); cr = np.zeros(n); idx = rng.integers(0, n, int(d * 60)); cr[idx] = rng.uniform(-1, 1, len(idx))
    return st2((lp(noise(d), 250, 3) * 0.5 + bp(cr, 800, 5000) * 3.0) * g)
def hum(d):  # a soft electric hum as the bulbs come on (60 Hz + harmonics, swelling)
    t = np.arange(int(d * SR)) / SR; e = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.4)
    return st2((np.sin(2 * np.pi * 120 * t) * 0.5 + np.sin(2 * np.pi * 240 * t) * 0.25 + np.sin(2 * np.pi * 360 * t) * 0.1) * e * 0.12)
def scratch(d):  # pencil on paper, in strokes
    t = np.arange(int(d * SR)) / SR; strokes = (np.sin(2 * np.pi * 2.6 * t) > 0.1).astype(float)
    return st2(bp(noise(d), 2500, 7000) * lp(strokes, 30) * 0.35)

for n in ("fire", "paper"):
    if not os.path.exists(f"el_{n}.wav"): os.system(f"ffmpeg -nostdin -v error -y -i el_{n}.mp3 -ar 48000 -ac 2 el_{n}.wav")
fire = load("el_fire.wav"); paper = load("el_paper.wav")
render([(0.0, 'tension'), (F(350), 'wonder'), (F(620), 'triumph'), (F(795), 'comedy'), (F(1000), 'hope'), (F(1062), 'tension')],
       total, 'music.wav', bpm=112, key='D', hits=[wt('spin'), wt('dollars')])
M = Mix(total)
M.voice('../voice/voice.wav', chain=False)   # ElevenLabs is already mastered; the kit's voice chain made it harsh
M.music('music.wav')
bounds = [(a, SHOTS[i + 1][0] if i + 1 < len(SHOTS) else NF, p) for i, (a, p) in enumerate(SHOTS)]
for a, b, p in bounds:   # one quiet bed per location (+ the fire bed under the burning-tree shots)
    t0, t1 = F(a), F(b) + (1.0 if b == NF else 0); d = t1 - t0
    M.amb(room(d), t0, t1, -8)
    if p in ('P1', 'P2', 'P5'): M.amb(crackle(d, 0.8), t0, t1, -9)
# 1 the tree fire (ElevenLabs): ignition whoosh in the loop tail, its later crackle continues at frame 0
M.put_wav(fire[:, int(1.4 * SR):], 0.0, -5)
M.put_wav(fire[:, :int(1.7 * SR)], F(1062), -5)
# 2 four newspapers land on the table
for fr in (204, 236, 268, 312): M.put_wav(paper, F(fr) - 0.05, -4)
# whoosh 1: the jump to 1882
M.put('whoosh-medium-soft', F(350), -11)
# 3 the bulbs come on (hum), 4 the pine box starts turning (wood)
M.put_wav(hum(1.8), F(478), -6)
M.put('foley-wood-slide', F(625), -4)
# 5 the reporter's pencil
M.put_wav(scratch(2.6), F(690), -10)
# 6 the bill slides in, coins drop on it, the one impact on "three hundred dollars"
M.put_wav(paper, F(820), -10)
for k in range(6): M.put('money-coin-drop', F(856 + k * 4), -8 - k)
M.put('impact-light-firm', wt('dollars'), -6)
# 7 the electrician's ladder creaks
M.put('foley-wood-touch', F(905), -6)
# whoosh 2: 1882 -> today, 8 the plug clicks into the strip
M.put('whoosh-medium-soft', F(1000), -12)
M.put('mechanical-latch-light', F(1028), -2)
M.render('mix.wav', duck_db=-16.0)
