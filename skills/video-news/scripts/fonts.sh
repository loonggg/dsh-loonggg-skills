#!/bin/sh
# Fonts for the film: Noto Sans SC (900/500) + Inter Tight (800/500), OFL, self-hosted.
# Downloads once into ~/.cache/video-news, then subsets Noto to the characters this film actually uses
# (the full variable font is 17 MB and slows every headless browser down; the subset is ~200 KB).
set -e
PROJ=$(pwd)                                  # run from the film project
CACHE="$HOME/.cache/video-news"
mkdir -p "$CACHE" "$PROJ/fonts"

[ -s "$CACHE/NotoSansSC.ttf" ] || curl -fsL --max-time 600 -o "$CACHE/NotoSansSC.ttf" \
  "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf"
[ -s "$CACHE/InterTight800.ttf" ] || curl -fsL --max-time 120 -o "$CACHE/InterTight800.ttf" \
  "https://fonts.gstatic.com/s/intertight/v9/NGSnv5HMAFg6IuGlBNMjxJEL2VmU3NS7Z2mjjwiqXA.ttf"
[ -s "$CACHE/InterTight500.ttf" ] || curl -fsL --max-time 120 -o "$CACHE/InterTight500.ttf" \
  "https://fonts.gstatic.com/s/intertight/v9/NGSnv5HMAFg6IuGlBNMjxJEL2VmU3NS7Z2mjPQ-qXA.ttf"

cp "$CACHE/InterTight800.ttf" "$CACHE/InterTight500.ttf" "$PROJ/fonts/"

# every character the page can draw: main.js strings + the film's own text
python3 - "$PROJ" <<'PY'
import json, os, sys
d = sys.argv[1]; chars = set()
for f in ('main.js', 'film.json'):
    p = os.path.join(d, f)
    if os.path.exists(p):
        chars |= set(open(p, encoding='utf-8').read())
chars = {c for c in chars if c.isprintable() or c == ' '}
open(os.path.join(d, 'fonts', 'chars.txt'), 'w', encoding='utf-8').write(''.join(sorted(chars)))
print(len(chars), 'characters')
PY

PYFT=$(command -v pyftsubset || echo "$HOME/lemo-opuscar/.venv/bin/pyftsubset")
"$PYFT" "$CACHE/NotoSansSC.ttf" --text-file="$PROJ/fonts/chars.txt" --output-file="$PROJ/fonts/NotoSansSC-sub.ttf" --no-hinting
ls -lh "$PROJ/fonts"
