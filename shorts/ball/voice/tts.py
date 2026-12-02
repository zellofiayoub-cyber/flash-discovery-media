import re, json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro('/root/tts/kokoro-v1.0.onnx', '/root/tts/voices-v1.0.bin')
txt = open('../SCRIPT.md').read().split('## Narration')[1].split('\n',1)[1].strip()
# lines -> sentences
sents = []
for line in txt.split('\n'):
    for s in re.split(r'(?<=[\.\?\!])\s+(?=[A-Z])', line.strip()):
        if s: sents.append(s)
voice = sys.argv[1] if len(sys.argv) > 1 else 'am_michael'
speed = float(sys.argv[2]) if len(sys.argv) > 2 else 1.05
SR = 24000
out = []; segs = []; t = 0.25
out.append(np.zeros(int(0.25*SR), np.float32))
for s in sents:
    a, sr = k.create(s.replace('...', ',').replace('Chaulmoogra','Chawl-moogra').replace('chaulmoogra','chawl-moogra').replace('1915','nineteen fifteen'), voice=voice, speed=speed, lang='en-us')
    # trim silence
    e = np.abs(a); idx = np.where(e > 0.01)[0]
    a = a[max(0, idx[0]-240): idx[-1]+480] if len(idx) else a
    segs.append({'text': s, 's': t, 'e': t + len(a)/SR})
    out.append(a.astype(np.float32)); t += len(a)/SR
    gap = 0.3 if s.endswith(('.', '?', '!')) else 0.18
    if s.endswith('...') or '...' in s[-4:]: gap = 0.5
    out.append(np.zeros(int(gap*SR), np.float32)); t += gap
y = np.concatenate(out)
sf.write('voice_raw.wav', y, SR)
json.dump(segs, open('sentences.json', 'w'), indent=1)
print(len(sents), 'sentences', round(len(y)/SR, 2), 's')
