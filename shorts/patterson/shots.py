import json,re
W=json.load(open('/home/claude/flash-discovery-media/shorts/patterson/voice/words.json'))
src=open('/root/studio/src/videos/patterson/story.ts').read()
sh=re.findall(r"\{ id: (\d+), set: \"(\w)\", light: \"(\w+)\", w: (\d+)(?:, lead: (\d+))?",src)
ws=lambda i: round(W[i]['s']*30)
A=[]
for k,(i,s,l,w,lead) in enumerate(sh):
    A.append(0 if k==0 else max(0,ws(int(w))-(int(lead) if lead else 2)))
T=int(-(-(W[-1]['e']+1.6)*30//1))
B=A[1:]+[T]
out=[]
for k,(i,s,l,w,lead) in enumerate(sh):
    out.append((int(i),A[k],B[k]))
import sys
mode=sys.argv[1] if len(sys.argv)>1 else 'mid'
if mode=='mid': print(','.join(str(a+int((b-a)*0.45)) for i,a,b in out))
elif mode=='txt': print('\n'.join(f'{i} {a} {b}' for i,a,b in out))
else: print(out, T)
