#!/bin/bash
# usage: render_chunks.sh <from> <to> <tag>   renders [from,to] in 60-frame chunks, skipping frames already on disk
cd ~/studio
CH=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | head -1)
for ((a=$1; a<=$2; a+=60)); do
  b=$((a+59)); [ $b -gt $2 ] && b=$2
  miss=0; for ((f=a; f<=b; f++)); do ls out/anderson/seq/element-*$f.jpeg 2>/dev/null | grep -qE "element-0*$f\.jpeg" || { miss=1; break; }; done
  [ $miss = 0 ] && continue
  npx remotion render .rbundle AndersonShort out/anderson/seq --sequence --image-format=jpeg --jpeg-quality=95 --frames=$a-$b --browser-executable="$CH" --gl=swangle --concurrency=1 --log=error >> out/anderson/render_$3.log 2>&1
  echo "$(date +%T) chunk $a-$b done" >> out/anderson/render_$3.log
done
echo ALLDONE >> out/anderson/render_$3.log
