#!/usr/bin/env bash
# encode.sh [project-dir] — frames + voice track → out/film.mp4
set -euo pipefail
cd "${1:-.}"
[ -f out/voice_track.wav ] || { echo "missing out/voice_track.wav (run build_audio.py)" >&2; exit 1; }
n=$(ls out/frames/*.png | wc -l | tr -d ' ')
[ "$n" -gt 10 ] || { echo "only $n frames in out/frames" >&2; exit 1; }
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i out/voice_track.wav \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest -movflags +faststart out/film.mp4
printf 'out/film.mp4  %s frames  %s\n' "$n" "$(du -h out/film.mp4 | cut -f1)"
ffprobe -v error -show_entries format=duration -of csv=p=0 out/film.mp4
