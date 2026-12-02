#!/bin/sh
# 一条命令：时间轴 → 事件 → 渲染 → 混音 → 混流 → 字幕 → 海报
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
LIB=${LIB:-}                                   # new_project.py 会写进来，或手动 export LIB=<lemo-opuscar>
[ -n "$LIB" ] || { echo "set LIB to the lemo-opuscar library folder (or re-run new_project.py)"; exit 1; }
PY="$LIB/.venv/bin/python"
SK=$(cat "$HERE/.skillpath")                   # new_project.py 写入：本 skill 的目录
NAME=$(basename "$HERE")
cd "$HERE"

[ -f audio/vo/dur.json ] || python3 "$SK/scripts/tts.py" .
python3 "$SK/scripts/build_timeline.py" .
cd "$LIB"
node core/render/events.mjs "$HERE"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
"$PY" "$HERE/audio/mix.py"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/$NAME.mp4" 24
"$PY" core/render/srt.py "$HERE/out/cues.json" "$HERE/$NAME.srt"
ffmpeg -v error -y -ss 3.2 -i "$HERE/$NAME.mp4" -frames:v 1 -q:v 2 "$HERE/poster.jpg"
echo "done: $HERE/$NAME.mp4"
