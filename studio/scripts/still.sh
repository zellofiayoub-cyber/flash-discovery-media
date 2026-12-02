#!/bin/bash
# usage: still.sh <comp> <frame> <out.jpg> [scale]
cd ~/studio
CH=$(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell | head -1)
npx remotion still src/index.ts "$1" "$3" --frame="$2" --scale="${4:-0.5}" --browser-executable="$CH" --gl=swangle --log=error ${BUNDLE:+--bundle-cache=true} 2>&1 | tail -5
