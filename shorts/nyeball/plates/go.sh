#!/bin/bash
export EXPO=-1.0
( while pgrep -f "final/R1.png" >/dev/null; do sleep 2; done; ./rq2.sh R1 O1 C1 ) &
( while pgrep -f "final/S1.png" >/dev/null; do sleep 2; done; ./rq2.sh S1 S4 R2 ) &
( while pgrep -f "final/S2.png" >/dev/null; do sleep 2; done; ./rq2.sh S2 S3 M1 ) &
wait
