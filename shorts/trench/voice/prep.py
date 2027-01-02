import json,re,subprocess
R=json.load(open('words_raw.json')); W=[]
k=lambda w,*n: next(w[x] for x in n if x in w)
for w in R:
    t=str(k(w,'w','word','text')).strip()
    if not t or t.startswith('[') or t.endswith(']') : continue
    W.append(dict(w=t,s=float(k(w,'s','start','start_secs')),e=float(k(w,'e','end','end_secs'))))
cut=max(0,W[0]['s']-0.08); print('cut',cut)
for w in W: w['s']=round(w['s']-cut,3); w['e']=round(w['e']-cut,3)
json.dump(W,open('words.json','w')); subprocess.run(['ffmpeg','-y','-v','error','-ss',str(cut),'-i','el.mp3','-t',str(W[-1]['e']+0.25),'-ar','48000','voice.wav'])
print(' '.join(f"{w['w']}@{w['s']}" for w in W), W[-1]['e'])
