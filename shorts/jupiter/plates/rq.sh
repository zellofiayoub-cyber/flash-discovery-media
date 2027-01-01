#!/bin/bash
cd "$(dirname "$0")"; mkdir -p final
for p in "$@"; do [ -s final/$p.png ] && continue; s=$(date +%s); python3 plates.py $p final/$p.png 55 12 > final/$p.log 2>&1; echo "$p $(( $(date +%s) - s ))s" >> final/times.txt; done
echo "QDONE $*" >> final/times.txt
