#!/bin/bash
# render the given plates (skip existing) - for running two queues in parallel
cd "$(dirname "$0")"; mkdir -p final
for p in "$@"; do
  [ -s final/$p.png ] && continue
  while pgrep -f "plates.py $p " > /dev/null; do sleep 5; done; [ -s final/$p.png ] && continue
  s=$(date +%s); python3 plates.py $p final/$p.png 100 32 > final/$p.log 2>&1; echo "$p $(( $(date +%s) - s ))s" >> final/times.txt
done
echo "QDONE $*" >> final/times.txt
