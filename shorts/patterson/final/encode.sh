#!/bin/bash
set -e
cd /home/claude/flash-discovery-media/shorts/patterson/final
SEQ=~/studio/out/patterson/seq; N=$1
rm -rf lnk && mkdir lnk
python3 - "$SEQ" "$N" <<'PY'
import os,re,sys
seq,N=sys.argv[1],int(sys.argv[2]); best={}
for f in os.listdir(seq):
    m=re.match(r'element-0*(\d+)\.jpeg$',f)
    if m:
        i=int(m.group(1)); p=os.path.join(seq,f)
        if i not in best or os.path.getmtime(p)>os.path.getmtime(best[i]): best[i]=p
miss=[i for i in range(N) if i not in best]
if miss: print('MISSING',len(miss),miss[:10]); sys.exit(1)
for i in range(N): os.symlink(best[i],f'lnk/f{i:04d}.jpg')
print('ok',N)
PY
ffmpeg -y -loglevel error -framerate 30 -i lnk/f%04d.jpg -i ../audio/mix.wav -map 0:v:0 -map 1:a:0 \
  -vf "scale=1440:2560:flags=lanczos,curves=all='0/0 0.12/0.15 0.3/0.38 0.6/0.68 1/1',format=yuv420p" \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:v libx264 -preset veryfast -crf 17 -c:a aac -b:a 192k -ar 48000 -shortest clean.mp4
ffmpeg -y -loglevel error -i clean.mp4 -vf "ass=captions.ass:fontsdir=/usr/share/fonts/truetype/google-fonts" -c:v libx264 -preset veryfast -crf 18 -c:a copy final_captions.mp4
ls -la clean.mp4 final_captions.mp4
# branded outro (shorts/brand/outro.mp4): appended after the captioned film -> video.mp4 is the upload file
ffmpeg -y -loglevel error -i final_captions.mp4 -i ../../brand/outro.mp4 -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 18 -c:a aac -b:a 192k -ar 48000 video.mp4
ls -la video.mp4
