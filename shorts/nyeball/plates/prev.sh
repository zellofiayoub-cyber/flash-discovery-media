#!/bin/bash
# previews at 30 %, 12 samples: prev.sh <ids...>
cd "$(dirname "$0")"; mkdir -p prev
for p in "$@"; do s=$(date +%s); python3 plates.py $p prev/$p.png 30 12 > prev/$p.log 2>&1; echo "$p $(( $(date +%s) - s ))s $(tail -1 prev/$p.log | cut -c1-80)" >> prev/times.txt; done
