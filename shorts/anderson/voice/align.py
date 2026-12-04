import json, re, numpy as np, soundfile as sf
y, sr = sf.read('voice_raw.wav')
S = json.load(open('sentences.json'))
hop = int(0.01 * sr)
env = np.array([np.sqrt(np.mean(y[i:i+hop]**2)) for i in range(0, len(y)-hop, hop)])
env = np.convolve(env, np.ones(3)/3, 'same')
def syl(w):
    w = re.sub(r'[^a-z0-9]', '', w.lower())
    if w.isdigit(): return 4 if len(w) == 4 else len(w)
    n = len(re.findall(r'[aeiouy]+', w)); 
    if w.endswith('e') and n > 1: n -= 1
    return max(1, n)
words = []
for s in S:
    toks = re.findall(r"[A-Za-z0-9'’\-]+[\.\,\?\:\!…]*(?:\.\.\.)?", s['text'])
    wts = np.array([syl(t) + (0.6 if re.search(r'[,\.:\?]$', t) else 0) + 0.3 for t in toks], float)
    a, b = s['s'], s['e']
    cum = np.concatenate([[0], np.cumsum(wts)]) / wts.sum()
    bounds = [a + c * (b - a) for c in cum]
    # snap inner boundaries to local energy minima within +-80 ms
    for i in range(1, len(bounds)-1):
        c = int(bounds[i] / 0.01); lo, hi = max(0, c-8), min(len(env)-1, c+8)
        m = lo + int(np.argmin(env[lo:hi+1])); bounds[i] = m * 0.01
    for i, t in enumerate(toks):
        words.append({'w': t, 's': round(bounds[i], 3), 'e': round(max(bounds[i]+0.05, bounds[i+1]-0.02), 3)})
json.dump(words, open('words.json', 'w'))
print(len(words), words[-1])
