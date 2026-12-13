# EP09 audio v2 (owner 12-13 audio upgrade demo, NOT uploaded): same voice, but a real-instrument score (tools/score.py,
# FluidR3 GM orchestra), recorded CC0 SFX from sfx-kit on every action, synth beds kept only as quiet ambience, voice
# chain + -13 dB ducking (tools/audiokit.py). Template for EP10+ mixes.
import sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../tools'))
from audiokit import Mix
from score import render
# reuse the v1 helpers (timings, beds, a few synth one-offs like the dog bark) without its mix
src = open('mix.py').read().split('# ---------- ducking + mix')[0]
ns = {}; exec(compile(src, 'mix_v1', 'exec'), ns)
F, st, shots, PLATE, T, WHIPS = ns['F'], ns['st'], ns['shots'], ns['PLATE'], ns['T'], ns['WHIPS']
total = T

# ---- music: mood follows the story ----
render([(0.0, 'tension'), (F(79), 'dark'), (F(605), 'curious'), (F(1160), 'tension'), (F(1215), 'hope'),
        (F(1515), 'triumph'), (F(1611), 'wonder'), (F(1696), 'hope')], total, 'music_v2.wav', bpm=104, key='D',
       hits=[F(180), F(1215)])
M = Mix(total)
M.voice('../voice/voice_raw.wav')
M.music('music_v2.wav')

# ---- ambience beds (per location), quiet ----
def L(*xs):  # sum beds of slightly different lengths
    n = min(len(x) for x in xs); return sum(x[:n] for x in xs)
for sid, (a, b) in shots.items():
    p = PLATE[sid][0]; d = b - a
    if p == 'A': M.amb(L(ns['room'](d), ns['hum'](d) * 0.4), a, b, -2); M.amb(ns['pulse'](d), a, b, -4 if a < F(1382) else -8)
    elif p == 'D': M.amb(L(ns['wind'](d), ns['crickets'](d) * 0.6), a, b, 0)
    elif p == 'G': M.amb(L(ns['room'](d), ns['birds'](d) * 0.3), a, b, -3)
    elif p == 'L': M.amb(L(ns['room'](d), ns['hum'](d) * 0.3), a, b, -3)
    elif p == 'M': M.amb(L(ns['wind'](d) * 0.5, ns['birds'](d) * 0.5), a, b, -3)
    elif p == 'T': M.amb(ns['murmur'](d), a, b, 0)
    elif p == 'K': M.amb(L(ns['waves'](d), ns['gulls'](d) * 0.5), a, b, -1)

# ---- transitions: soft whoosh on every cut, hard ones on the (few) whips ----
for sid, (a, b) in shots.items():
    fr = round(a * 30)
    if sid > 1: M.put('whoosh-fast-hard' if fr in WHIPS else 'whoosh-medium-soft', a, -2 if fr in WHIPS else -9)

# ---- story beats with recorded SFX ----
M.put('cinematic-drum-big', st('Halloween')['e'] - 0.1, -6)
M.put('cinematic-thunder-big', F(79), 0); M.put('mechanical-switch-heavy', F(79), -2); M.put('bass-sub-drop-medium', F(80), -3)
M.put_wav(np.vstack([ns['powerdown']()] * 2) * 0.6, F(79), -4)
M.put('riser-1s-strong', F(180), -4); M.put('cinematic-slam-big', F(180), -2); M.put('mechanical-latch-light', F(181), -4)
M.put('impact-light-firm', st('Their leash')['s'], -6); M.put('foley-plastic-slide', F(322), -4)
M.put('impact-medium-firm', st('An extension')['s'], -6)
M.put('cinematic-thunder-big', F(392), -5); M.put_wav(np.vstack([ns['steps'](1.6, 2.4, 0.5)] * 2), F(392), -6)
M.put('cinematic-metal-big', st("I'm not losing")['e'] - 0.25, -4)
M.put('phone-ring-classic', F(608), 0); M.put('mechanical-latch-light', F(625), -3)
M.put('impact-light-soft', F(704), -6)
M.put('money-register', st('First month')['s'], -2); M.put('money-coin-drop', st('Eight dollars')['s'] + 0.1, -2)
M.put('foley-card-touch', F(944), -4); M.put('props-page-turn', F(996), -1); M.put('foley-paper-slide', F(1010), -4)
t = F(1063)
while t < F(1214): M.put('mechanical-switch-light', t, -5); t += 1 / 1.8   # the metronome
M.put('riser-2s-strong', F(1215), -3); M.put('shimmer-medium-bright', F(1216), -4); M.put('impact-light-firm', F(1215), -4)
M.put_wav(np.vstack([ns['bark']()] * 2), F(1340), -4); M.put_wav(np.vstack([ns['bark']()] * 2), F(1362), -7)
M.put('shimmer-short-soft', F(1384), -6); M.put('cinematic-drum-big', st("We're keeping")['e'] - 0.2, -6)
M.put('riser-1s-soft', F(1515), -5); M.put('whoosh-slow-hard', F(1517), -4)
M.put('cinematic-thunder-massive', F(1615), -2); M.put('cinematic-thunder-big', F(1660), -3); M.put('cinematic-slam-big', F(1662), -4)
M.put_wav(np.vstack([ns['heartbeat']()] * 2), F(1746), -2); M.put_wav(np.vstack([ns['heartbeat']()] * 2), F(1772), -3)
M.put('sting-warm-short', st('So, what')['s'], -6); M.put('impact-light-soft', st('Hours, or days')['s'], -7)
M.render('mix_v2.wav')
