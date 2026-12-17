#!/bin/bash
# 2026-12-17 LOOP FORMAT encode (replaces final/encode.sh's outro concat). Run inside shorts/<slug>/final:
#   bash ../../tools/encode_loop.sh
# composite (plates + character layer + camera moves) -> mix -> captions -> corner watermark. NO outro: the last frame
# must cut straight back into the first (the Short loops), so video.mp4 = the story only.
set -e
python3 composite.py picture.mp4
ffmpeg -y -loglevel error -i picture.mp4 -i ../audio/mix.wav -map 0:v:0 -map 1:a:0 -af "loudnorm=I=-14:TP=-1.5:LRA=11" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest clean.mp4
ffmpeg -y -loglevel error -i clean.mp4 -i ../../brand/watermark.png -filter_complex \
  "[0:v]ass=captions.ass:fontsdir=/usr/share/fonts/truetype/google-fonts[c];[c][1:v]overlay=40:150:format=auto[v]" \
  -map "[v]" -map 0:a -c:v libx264 -preset veryfast -crf 18 -c:a copy video.mp4
ls -la video.mp4
