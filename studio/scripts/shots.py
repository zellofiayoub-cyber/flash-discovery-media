import json,re,sys
W=json.loads(re.search(r'WORDS: .*? = (\[.*?\]);',open('src/videos/morgan/words.ts').read(),re.S).group(1))
src=open('src/videos/morgan/story.ts').read()
ids=[(int(a),int(b),int(c) if c else 2) for a,b,c in re.findall(r'\{ id: (\d+), set: "\w", light: "\w+", w: (\d+)(?:, lead: (\d+))?',src)]
A=[0 if i==0 else max(0,round(W[w]['s']*30)-l) for i,(sid,w,l) in enumerate(ids)]
end=round((W[-1]['e']+1.6)*30)
out=[]
for i,(sid,w,l) in enumerate(ids):
    b=A[i+1] if i+1<len(A) else end
    out.append((sid,A[i],b))
if len(sys.argv)>1 and sys.argv[1]=='mid': print(','.join(str((a+b)//2) for _,a,b in out))
else:
    for o in out: print(*o)
