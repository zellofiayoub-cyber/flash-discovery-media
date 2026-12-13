#!/bin/bash
# final plates (1440x2560, 24 samples + denoise), skip existing - run two queues in parallel
cd "$(dirname "$0")"; mkdir -p final
for p in "$@"; do
  [ -s final/$p.png ] && continue
  s=$(date +%s); python3 plates.py $p final/$p.png 100 24 > final/$p.log 2>&1; echo "$p $(( $(date +%s) - s ))s" >> final/times.txt
done
echo "QDONE $*" >> final/times.txt
