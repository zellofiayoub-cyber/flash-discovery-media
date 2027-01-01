#!/bin/bash
# usage: st_jupiter.sh <tag> <frames,comma> - character-layer stills at scale 0.5 -> out/jupiter/st/<tag>_NNNN.png
cd ~/studio; export TEMP=/root/rtmp TMP=/root/rtmp
CH=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | head -1)
for f in ${2//,/ }; do npx remotion still .rbundle_jupiter JupLayer out/jupiter/st/$1_$(printf %04d $f).png --frame=$f --scale=0.5 --image-format=png --browser-executable="$CH" --gl=swangle --log=error 2>&1 | tail -2; done
