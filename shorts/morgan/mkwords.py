import json,sys
src=sys.argv[1]; W=json.load(open(src))
end=W[-1]["e"]+1.6
open('/root/studio/src/videos/morgan/words.ts','w').write("// generated from %s\nexport const WORDS: {w:string;s:number;e:number}[] = %s;\nexport const AUDIO_END = %.3f;\n"%(src,json.dumps(W),end))
print(len(W),end)
