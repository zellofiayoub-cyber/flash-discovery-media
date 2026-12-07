#!/bin/bash
# usage: rc_cochrane.sh <from> <to> <tag>  - character layer (transparent PNG) in 60-frame chunks, resumable
cd ~/studio; export TEMP=/root/rtmp TMP=/root/rtmp
CH=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | head -1)
for ((a=$1; a<=$2; a+=60)); do
  b=$((a+59)); [ $b -gt $2 ] && b=$2
  miss=0; for ((f=a; f<=b; f++)); do ls out/cochrane/seq/ 2>/dev/null | grep -qE "^element-0*$f\.png$" || { miss=1; break; }; done
  [ $miss = 0 ] && continue
  npx remotion render .rbundle CochraneLayer out/cochrane/seq --sequence --image-format=png --frames=$a-$b --browser-executable="$CH" --gl=swangle --concurrency=1 --log=error >> out/cochrane/render_$3.log 2>&1
  echo "$(date +%T) chunk $a-$b done" >> out/cochrane/render_$3.log
done
echo ALLDONE >> out/cochrane/render_$3.log
