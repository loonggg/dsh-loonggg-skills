#!/bin/sh
# 片子用到的字体：拉丁用 Baloo 2 800 / VT323，中文用 Noto Sans SC 900 子集（OFL，自托管）。
# 首次下载到 ~/.cache/ganhuo-video，之后只做子集：整份 Noto 有 17 MB，会让每次无头渲染变慢。
set -e
PROJ=$(pwd)
CACHE="$HOME/.cache/ganhuo-video"
mkdir -p "$CACHE" "$PROJ/fonts"

[ -s "$CACHE/NotoSansSC.ttf" ] || curl -fsL --max-time 600 -o "$CACHE/NotoSansSC.ttf" \
  "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf"

python3 - "$PROJ" "$CACHE" <<'PY'
import json, os, re, subprocess, sys, urllib.parse, urllib.request
proj, cache = sys.argv[1], sys.argv[2]
fonts = os.path.join(proj, 'fonts')
# 1 latin subsets: only the characters this film can draw
chars = set()
for f in ('main.js', 'chars.js', 'worlds.js', 'film.json'):
    p = os.path.join(proj, f)
    if os.path.exists(p):
        chars |= set(open(p, encoding='utf-8').read())
latin = ''.join(chr(c) for c in range(32, 127))
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36'}
def grab(fam, text, out):
    u = 'https://fonts.googleapis.com/css2?family=' + fam + '&text=' + urllib.parse.quote(text)
    css = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode()
    m = re.findall(r'url\((https://[^)]+)\)', css)
    if not m:
        print('no font url for', fam); return
    open(os.path.join(fonts, out), 'wb').write(
        urllib.request.urlopen(urllib.request.Request(m[-1], headers=UA), timeout=60).read())
grab('Baloo+2:wght@800', latin, 'baloo2-800.woff2')
grab('VT323', latin, 'vt323.woff2')
# 2 Noto Sans SC: instance at weight 900, subset to the characters used
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
src = os.path.join(cache, 'NotoSansSC.ttf')
inst = instantiateVariableFont(TTFont(src), {'wght': 900}, inplace=True, updateFontNames=True)
pre = os.path.join(cache, 'noto900.ttf'); inst.save(pre)
opts = subset.Options(); opts.layout_features = ['*']; opts.name_IDs = ['*']; opts.notdef_outline = True
font = subset.load_font(pre, opts)
keep = {c for c in chars if ord(c) >= 0x20 and not c.isspace()} | set(latin) | set('，。、：；？！“”‘’—…·％（）')
s = subset.Subsetter(options=opts); s.populate(text=''.join(sorted(keep))); s.subset(font)
subset.save_font(font, os.path.join(fonts, 'noto900.ttf'), opts)
print(len(keep), 'characters →', os.path.getsize(os.path.join(fonts, 'noto900.ttf')) // 1024, 'KB')
# 3 the page loads fonts/fonts.css, so write it next to the font files
open(os.path.join(fonts, 'fonts.css'), 'w', encoding='utf-8').write("""
@font-face { font-family: 'Baloo 2'; font-weight: 800; font-display: block; src: url(baloo2-800.woff2) format('woff2'); }
@font-face { font-family: 'VT323'; font-weight: 400; font-display: block; src: url(vt323.woff2) format('woff2'); }
@font-face { font-family: 'Noto Sans SC'; font-weight: 900; font-display: block; src: url(noto900.ttf) format('truetype'); }
""")
PY
