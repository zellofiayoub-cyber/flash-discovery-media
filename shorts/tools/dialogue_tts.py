# Dialogue voice track (owner 12-05): the narrator sets the scene, then the characters speak in their own voices.
# usage (inside shorts/<slug>/voice/):  python3 ../../tools/dialogue_tts.py ../SCRIPT.md
# SCRIPT.md needs two sections:
#   ## Cast voices                     one per line: NAME=voice@speed   (e.g. NARRATOR=am_michael@1.18, JAN=am_echo@1.08)
#   ## Dialogue                        one per line: NAME: text          (a line may hold several sentences)
# writes: voice_raw.wav (24 kHz mono), sentences.json [{text, spk, s, e}], words.json [{w, s, e, spk}],
#         mouth.json {spk: [0..1 per frame at 30 fps]}  -> then python3 ../../tools/mkwords.py <studio video dir>
# Voices: Kokoro v1.0 (local). English voices: af_* / am_* (US), bf_* / bm_* (UK). Pick clearly different timbres per
# character (age, gender, accent) and keep the narrator am_michael@1.18 (the channel's voice).
import re, json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from pedalboard import Pedalboard, PitchShift, LowpassFilter
# DELIVERY TAGS (owner 12-13: "the voices have no emotion"): start a sentence with one or more tags, e.g.
#   NARRATOR: [pause][whisper] And some children's hearts were plugged into the wall.
# speed x, pitch semitones, gain dB, extra pause before (s); a tag may stand anywhere before the words.
TAGS = {'whisper': (0.94, -0.3, -7.0, 0.0), 'serious': (0.93, -0.6, 0.0, 0.0), 'sad': (0.9, -0.9, -2.5, 0.0),
        'excited': (1.08, 0.8, 2.0, 0.0), 'shout': (1.04, 1.4, 3.5, 0.0), 'fast': (1.1, 0.0, 0.0, 0.0),
        'slow': (0.88, 0.0, 0.0, 0.0), 'tense': (0.97, -0.3, -1.0, 0.0), 'happy': (1.04, 0.6, 1.0, 0.0),
        'pause': (1.0, 0.0, 0.0, 0.45), 'beat': (1.0, 0.0, 0.0, 0.25)}
def perform(txt):
    tags = re.findall(r'\[(\w+)\]', txt); clean = re.sub(r'\s*\[\w+\]\s*', ' ', txt).strip()
    sp, pi, g, pre = 1.0, 0.0, 0.0, 0.0
    for t in tags:
        if t not in TAGS: sys.exit(f'unknown tag [{t}] - use one of {sorted(TAGS)}')
        a, b, c, d = TAGS[t]; sp *= a; pi += b; g += c; pre += d
    return clean, sp, pi, g, pre, tags

SR, FPS = 24000, 30
src = open(sys.argv[1]).read()
def section(name):
    m = re.search(r'^## ' + name + r'\s*\n(.*?)(?=^## |\Z)', src, re.S | re.M)
    if not m: sys.exit(f'missing section "## {name}"')
    return [l.strip() for l in m.group(1).strip().split('\n') if l.strip() and not l.strip().startswith('#')]
cast = {}
for l in section('Cast voices'):
    k, v = l.split('=', 1); voice, _, sp = v.strip().partition('@'); cast[k.strip().upper()] = (voice, float(sp or 1.1))
lines = []
for l in section('Dialogue'):
    spk, txt = l.split(':', 1); spk = spk.strip().upper()
    if spk not in cast: sys.exit(f'no voice for {spk}')
    lines.append((spk, txt.strip()))

k = Kokoro('/root/tts/kokoro-v1.0.onnx', '/root/tts/voices-v1.0.bin')
out = [np.zeros(int(0.25 * SR), np.float32)]; t = 0.25; segs = []; prev = None
for spk, txt in lines:
    if prev is not None and spk != prev: out.append(np.zeros(int(0.12 * SR), np.float32)); t += 0.12  # turn change
    voice, speed = cast[spk]
    for s in re.split(r'(?<=[\.\?\!])\s+(?=[A-Z"\[])', txt):
        s, sp, pi, g, pre, tags = perform(s)
        if pre: out.append(np.zeros(int(pre * SR), np.float32)); t += pre
        a, _ = k.create(s, voice=voice, speed=speed * sp, lang='en-gb' if voice[0] == 'b' else 'en-us')
        fx = ([PitchShift(semitones=pi)] if abs(pi) > 0.05 else []) + ([LowpassFilter(cutoff_frequency_hz=5200)] if 'whisper' in tags else [])
        if fx: a = Pedalboard(fx)(a.astype(np.float32)[None, :], SR)[0]
        a = a * 10 ** (g / 20)
        e = np.abs(a); idx = np.where(e > 0.01 * 10 ** (min(g, 0) / 20))[0]
        a = a[max(0, idx[0] - 240): idx[-1] + 480] if len(idx) else a
        segs.append({'text': s, 'spk': spk, 's': t, 'e': t + len(a) / SR, 'tags': tags})
        out.append(a.astype(np.float32)); t += len(a) / SR
        gap = 0.3 if s.endswith(('.', '?', '!')) else 0.18
        out.append(np.zeros(int(gap * SR), np.float32)); t += gap
    prev = spk
y = np.concatenate(out)
sf.write('voice_raw.wav', y, SR)
json.dump(segs, open('sentences.json', 'w'), indent=1)

# word times: syllable-weighted split of each sentence, inner boundaries snapped to energy minima (same as align.py)
hop = int(0.01 * SR)
env = np.array([np.sqrt(np.mean(y[i:i + hop] ** 2)) for i in range(0, len(y) - hop, hop)])
env = np.convolve(env, np.ones(3) / 3, 'same')
def syl(w):
    w = re.sub(r'[^a-z0-9]', '', w.lower())
    if w.isdigit(): return 4 if len(w) == 4 else len(w)
    n = len(re.findall(r'[aeiouy]+', w))
    if w.endswith('e') and n > 1: n -= 1
    return max(1, n)
words = []
for s in segs:
    toks = re.findall(r"[A-Za-z0-9'’\-\$]+[\.\,\?\:\!…\"]*", s['text'])
    wts = np.array([syl(x) + (0.6 if re.search(r'[,\.:\?]"?$', x) else 0) + 0.3 for x in toks], float)
    cum = np.concatenate([[0], np.cumsum(wts)]) / wts.sum()
    b = [s['s'] + c * (s['e'] - s['s']) for c in cum]
    for i in range(1, len(b) - 1):
        c = int(b[i] / 0.01); lo, hi = max(0, c - 8), min(len(env) - 1, c + 8)
        b[i] = (lo + int(np.argmin(env[lo:hi + 1]))) * 0.01
    for i, x in enumerate(toks):
        words.append({'w': x, 's': round(b[i], 3), 'e': round(max(b[i] + 0.05, b[i + 1] - 0.02), 3), 'spk': s['spk']})
json.dump(words, open('words.json', 'w'))

# mouth envelopes per speaker: RMS per frame, normalised per speaker, gated outside that speaker's sentences
nf = int(np.ceil(len(y) / SR * FPS)) + 1
fr = np.array([np.sqrt(np.mean(y[int(i * SR / FPS): int((i + 1) * SR / FPS)] ** 2)) if int(i * SR / FPS) < len(y) else 0 for i in range(nf)])
mouth = {}
for spk in cast:
    m = np.zeros(nf)
    for s in segs:
        if s['spk'] == spk: a, b = int(s['s'] * FPS), int(np.ceil(s['e'] * FPS)); m[a:b] = fr[a:b]
    if m.max() > 0: m = np.clip(m / np.percentile(m[m > 0], 90), 0, 1)
    mouth[spk] = [round(float(v), 2) for v in m]
json.dump(mouth, open('mouth.json', 'w'))
print(len(segs), 'sentences', len(words), 'words', round(len(y) / SR, 2), 's', {k: v[0] for k, v in cast.items()})
