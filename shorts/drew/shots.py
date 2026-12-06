# prints shot frame ranges + mid frames for the Drew short (mirror of story.ts SHOTS w indices)
import json, math, re, sys, os
W = json.load(open(os.path.join(os.path.dirname(__file__), 'voice/words.json')))
src = open(os.path.expanduser('~/studio/src/videos/drew/story.ts')).read()
ws_ = [int(m) for m in re.findall(r'\{ id: \d+, set: "\w", light: "\w+", w: (\d+)', src)]
leads = [int(m) if m else None for m in re.findall(r'\{ id: \d+, set: "\w", light: "\w+", w: \d+(?:, lead: (\d+))?', src)]
ws = lambda i: round(W[min(i, len(W)-1)]['s'] * 30)
TOTAL = math.ceil((W[-1]['e'] + 0.7) * 30)
A = [0 if k == 0 else max(0, ws(w) - (leads[k] if leads[k] is not None else 2)) for k, w in enumerate(ws_)]
B = A[1:] + [TOTAL]
for k, (a, b) in enumerate(zip(A, B)): print(k + 1, a, b, (a + b) // 2)
print('TOTAL', TOTAL)
if len(sys.argv) > 1: print(','.join(str((a + b) // 2) for a, b in zip(A, B)))
