#!/bin/bash
# stills check: char stills (scale 0.5, ~/studio/out/nyeball/st/<tag>_NNNN.png) over plates -> composited sheet
# usage: bash stills.sh <tag> <platesdir> <frames,comma>
T=$1; P=$2; F=$3; D=/tmp/nyeballst_$T; rm -rf $D; mkdir -p $D
python3 - "$T" "$D" <<'PY'
import sys, os, re
from PIL import Image
t, d = sys.argv[1], sys.argv[2]; src = os.path.expanduser('~/studio/out/nyeball/st')
for fn in os.listdir(src):
    m = re.match(t + r'_(\d+)\.png$', fn)
    if m: Image.open(os.path.join(src, fn)).resize((1440, 2560), Image.LANCZOS).save(f'{d}/element-{int(m.group(1))}.png')
PY
SEQ=$D PLATES_DIR=$P python3 composite.py /tmp/nyeballst_${T}_c $F 2> /tmp/nyeballst_grade.txt
python3 - "$T" "$F" <<'PY'
import sys
from PIL import Image
t, fr = sys.argv[1], [int(x) for x in sys.argv[2].split(',')]
ims = [Image.open(f'/tmp/nyeballst_{t}_c_{f:04d}.png').resize((360, 640)) for f in fr]
cols = min(7, len(ims)); rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * 364, rows * 644), 'black')
for i, im in enumerate(ims): S.paste(im, ((i % cols) * 364, (i // cols) * 644))
S.save(f'/tmp/nyeballst_{t}_sheet.jpg', quality=88); print('sheet', S.size)
PY
