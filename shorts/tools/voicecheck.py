# Voice energy check (owner 12-20: "the voice starts tired and slow, only gets lively in the middle - it must be fast
# and lively from the first word"). Run inside shorts/<slug>/voice after words.json + voice.wav exist:
#   python3 ../../tools/voicecheck.py
# Prints words/s and loudness per sentence and FAILS the hook if the first sentence(s) up to 5 s are slower than
# 2.9 words/s or quieter than the rest by more than 1 dB. Fix = re-script the hook (see DAILY rule 18), or as a cheap
# repair speed the opening up with ffmpeg atempo (pitch kept) before mkwords/mix - never ship a slow first 5 s.
import json, re, sys
import numpy as np, soundfile as sf
W = json.load(open('words.json')); y, sr = sf.read('voice.wav')
if y.ndim > 1: y = y.mean(1)
def db(a, b): s = y[int(a * sr):int(b * sr)]; return 20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-9)
sents, cur = [], []
for w in W:
    cur.append(w)
    if re.search(r'[.?!]["\u201d]?$', w['w']): sents.append(cur); cur = []
if cur: sents.append(cur)
whole = db(W[0]['s'], W[-1]['e'])
hook = [w for w in W if w['s'] < 5.0]; hr = len(hook) / max(0.1, hook[-1]['e'] - hook[0]['s']); hdb = db(hook[0]['s'], hook[-1]['e'])
for s in sents:
    d = s[-1]['e'] - s[0]['s']
    print(f"{s[0]['s']:5.2f}-{s[-1]['e']:5.2f}s {len(s) / d:4.2f} w/s {db(s[0]['s'], s[-1]['e']) - whole:+5.1f} dB  {' '.join(w['w'] for w in s)[:60]}")
print(f"first word at {W[0]['s']:.2f} s | hook (0-5 s): {hr:.2f} w/s, {hdb - whole:+.1f} dB vs whole | whole: {len(W) / (W[-1]['e'] - W[0]['s']):.2f} w/s")
bad = []
if W[0]['s'] > 0.3: bad.append('first word later than 0.3 s')
if hr < 2.9: bad.append(f'hook too slow ({hr:.2f} < 2.9 w/s)')
if hdb - whole < -1.0: bad.append(f'hook too quiet ({hdb - whole:+.1f} dB)')
print('HOOK OK' if not bad else 'HOOK FAIL: ' + '; '.join(bad)); sys.exit(1 if bad else 0)
