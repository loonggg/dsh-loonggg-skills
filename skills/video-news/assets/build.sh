#!/bin/sh
# video-news · one-command build for a caption-news film
# narration (MiniMax) → timeline → picture → score/foley/voice mix → master → subtitles → poster
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
SKILL=$(cat "$HERE/.skillpath" 2>/dev/null || echo "$HOME/.dsh/skills/video-news")
LIB=${LIB:-$HOME/lemo-opuscar}
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the lemo-opuscar library"; exit 1; }
PY="$LIB/.venv/bin/python"
NAME=$(python3 -c "import json;print(json.load(open('$HERE/film.json'))['slug'])")

cd "$HERE"
[ -f audio/vo/dur.json ] || python3 "$SKILL/scripts/tts.py"
python3 "$SKILL/scripts/build_timeline.py"
node "$LIB/core/render/readcheck.mjs" "$HERE" --step 0.1 || true
"$PY" audio/mix.py
cd "$LIB"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/$NAME.mp4" 24 1
"$PY" core/render/srt.py "$HERE/audio/cues.json" "$HERE/$NAME.srt"
cd "$HERE"
POSTER=$(python3 -c "import json;d=json.load(open('$HERE/timeline.json'));print(round(d['dur']*0.42,1))")
node "$LIB/core/render/still.mjs" "$HERE" "$POSTER" --out "$HERE/stills" --prefix poster_ || true
cp "stills/poster_$POSTER.jpg" poster.jpg 2>/dev/null || true
echo "done: $HERE/$NAME.mp4"
