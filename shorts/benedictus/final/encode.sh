#!/bin/bash
# EP10: composite (plates + character layer, push-ins) -> mux the mix -> burn captions -> append the branded outro
set -e
cd /home/claude/flash-discovery-media/shorts/benedictus/final
python3 composite.py picture.mp4
ffmpeg -y -loglevel error -i picture.mp4 -i ../audio/mix.wav -map 0:v:0 -map 1:a:0 -af "loudnorm=I=-14:TP=-1.5:LRA=11" \
  -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest clean.mp4
ffmpeg -y -loglevel error -i clean.mp4 -vf "ass=captions.ass:fontsdir=/usr/share/fonts/truetype/google-fonts" -c:v libx264 -preset veryfast -crf 18 -c:a copy final_captions.mp4
ffmpeg -y -loglevel error -i final_captions.mp4 -i ../../brand/outro.mp4 -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 18 -c:a aac -b:a 192k -ar 48000 video.mp4
ls -la video.mp4
