#!/bin/bash
# renders every plate once (skips ones on disk) - 1080x1920, 32 samples + denoise
cd "$(dirname "$0")"; mkdir -p final
for p in A1 A2 A3 B1 B2 B3 C1 H1 D1 D2 E1; do
  [ -s final/$p.png ] && continue
  s=$(date +%s); python3 plates.py $p final/$p.png 100 32 > final/$p.log 2>&1; echo "$p $(( $(date +%s) - s ))s" >> final/times.txt
done
echo ALLDONE >> final/times.txt
