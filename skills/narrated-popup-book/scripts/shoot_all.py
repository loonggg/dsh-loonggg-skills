#!/usr/bin/python3
"""A still of every spread once it has settled, and 2x2 contact sheets of them.

    /usr/bin/python3 shoot_all.py PROJECT OUTDIR ["0-49"] [extra query] [size]
    /usr/bin/python3 shoot_all.py book /tmp/stills "0-49" "" 1920x1080      # the review stills at full size

One browser walks the book: for every spread N (0-based; the folio printed on the page is N + 1) it turns there, steps the
harness clock 6.5 s (env WAIT to change) and saves OUTDIR/N.png; ffmpeg then tiles them into OUTDIR/sheet_01-04.png, ...
It prints page errors and the kit's warnings (once each), then per shot the spread the book is really on.

Why it waits: a turn takes 3.05 s of the clock before anything rises; the farthest pieces start up at 4.2 s and stand by
5 s. A shot at 3.5 s shows them still flat: a backdrop as a big sheet of the paper's back, figures as if they lay down.
The pages are shot with ?mute, so no recording can turn the page under the camera.

Needs /usr/bin/python3 (Playwright), Chrome and ffmpeg (/opt/homebrew/bin/ffmpeg).
"""
import sys, os, threading, functools, http.server, socketserver, time, subprocess, shutil
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
if len(args) < 2:
    sys.exit(__doc__)
project, outdir = args[0], args[1]
spec = args[2] if len(args) > 2 else '0-49'
extra = args[3] if len(args) > 3 else ''
size = args[4] if len(args) > 4 else '1600x900'
wait = float(os.environ.get('WAIT', '6.5'))
if '--sheets' in sys.argv: k = sys.argv.index('--sheets'); tile = sys.argv[k + 1]
else: tile = '1000x563'
W, H = (int(v) for v in size.split('x'))
TW, TH = (int(v) for v in tile.split('x'))


def expand(s):
    out = []
    for part in s.split(','):
        if '-' in part:
            a, b = part.split('-'); out += list(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return out


pages = expand(spec)
os.makedirs(outdir, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass


httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=project))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
port = httpd.server_address[1]
errors, seen = [], set()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': W, 'height': H})
    pg.on('pageerror', lambda e: errors.append('PAGE ERROR ' + str(getattr(e, 'stack', e))[:600]))
    pg.on('console', lambda m: seen.add(m.text[:300]) if m.type in ('warning', 'error') and 'manifest' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{port}/index.html?capture&still&mute&size={size}&page={pages[0]}' + (f'&{extra}' if extra else ''), wait_until='commit')
    pg.wait_for_function('window.__papercraft && window.__papercraft.ready', timeout=90000)
    for n in pages:
        pg.evaluate(f'window.__book.go({n}); window.__papercraft.step(0.05)')
        for i in range(int(wait / 0.05)): pg.evaluate('window.__papercraft.step(0.05)')
        time.sleep(0.3)
        st = pg.evaluate('[window.__book.book.cur, !!window.__book.book.anim]')
        pg.screenshot(path=f'{outdir}/{n}.png')
        if st[0] != n or st[1]: print(f'shot {n}: the book is on {st[0]}, anim {st[1]}')
    b.close()
httpd.shutdown()
for e in errors[:12]: print(e)
for s in sorted(seen)[:25]: print('console:', s)
print('shots', len(pages), '->', outdir)

ffmpeg = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
per, made = 4, []
for s0 in range(0, len(pages), per):
    ns = [n for n in pages[s0:s0 + per] if os.path.exists(f'{outdir}/{n}.png')]
    if len(ns) < 2: continue
    cmd = [ffmpeg, '-y', '-loglevel', 'error']
    for n in ns: cmd += ['-i', f'{outdir}/{n}.png']
    filt = ';'.join(f'[{i}:v]scale={TW}:{TH}[v{i}]' for i in range(len(ns)))
    lay = '|'.join('|'.join(f'{c * TW}_{r * TH}' for c in range(2) if r * 2 + c < len(ns)) for r in range(2) if r * 2 < len(ns))
    name = f'{outdir}/sheet_{ns[0] + 1:02d}-{ns[-1] + 1:02d}.png'
    r = subprocess.run(cmd + ['-filter_complex', f'{filt};{"".join(f"[v{i}]" for i in range(len(ns)))}xstack=inputs={len(ns)}:layout={lay}', name], capture_output=True, text=True)
    if r.returncode: print(r.stderr[:400])
    else: made.append(name)
print('sheets', ' '.join(made))
