#!/usr/bin/env bash
# new_film.sh <target-dir> — scaffold a new idiom film project from the template.
set -euo pipefail

SK="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="${1:-}"
if [ -z "$DEST" ]; then
  echo "usage: new_film.sh <target-dir>" >&2
  exit 1
fi
if [ -e "$DEST" ] && [ -n "$(ls -A "$DEST" 2>/dev/null)" ]; then
  echo "refusing to write into non-empty $DEST" >&2
  exit 1
fi

mkdir -p "$DEST"
cp -R "$SK/assets/film-template/." "$DEST/"
cd "$DEST"

# renderer needs playwright; point at the machine's global install instead of downloading a browser
NM="$(npm root -g 2>/dev/null || true)"
for cand in "$NM" /Users/loonggg/.nvm/versions/node/v22.21.1/lib/node_modules "$(dirname "$(command -v node)")/../lib/node_modules"; do
  if [ -d "$cand/playwright" ]; then NM="$cand"; break; fi
done
if [ -d "$NM/playwright" ]; then
  mkdir -p node_modules
  ln -sfn "$NM/playwright" node_modules/playwright
  [ -d "$NM/playwright-core" ] && ln -sfn "$NM/playwright-core" node_modules/playwright-core
  echo "linked playwright from $NM"
else
  echo "warning: playwright not found; run: npm i -g playwright" >&2
fi

mkdir -p qa out/frames
[ -f SPEC.md.example ] && [ ! -f SPEC.md ] && cp SPEC.md.example SPEC.md
rm -f out/frames/*.png voice/cues.json

cat <<EOF

$(basename "$DEST") ready.

  1. edit  voice/lines.json  +  voice/voices.json
  2. python3 gen_voice.py           # MiniMax → voice/*.mp3, dur.json, src/timings.js
  3. edit  src/story.js             # SCENES / TEXT / FILM
  4. edit  src/art.js  src/stage.js # characters, world
  5. node make_cues.mjs             # → voice/cues.json, prints TOTAL
  6. node capture.mjs index.html --times 3,20,46 --out qa/check
  7. python3 build_audio.py
  8. node capture.mjs index.html --frames 0:<TOTAL>:24 --out out/frames
  9. bash $SK/scripts/encode.sh .
EOF
