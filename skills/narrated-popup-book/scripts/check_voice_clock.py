#!/usr/bin/python3
"""The book live and narrated: the reader's click starts the first voice, and each voice that ends turns the page.
Prints, per spread, how long after its voice ended the leaf began to turn (VOICE_PAUSE: 0.8 s). A turn that comes
seconds late means a print stalled the page while the other spreads were being built (SKILL.md section 7).

    /usr/bin/python3 check_voice_clock.py PROJECT [SECS]        # watch SECS of reading (default 60: the first 2-3 spreads)

Needs /usr/bin/python3 (Playwright) and Chrome.
"""
import sys, threading, functools, http.server, socketserver, time
from playwright.sync_api import sync_playwright

project = sys.argv[1]
secs = float(sys.argv[2]) if len(sys.argv) > 2 else 60.0
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=project))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
errors, late = [], 0
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1440, 'height': 810})
    pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
    pg.goto(f'http://127.0.0.1:{port}/index.html', wait_until='commit')
    pg.wait_for_function('window.__book && window.__book.voice.tracks.length >= window.__book.story.length && window.__papercraft && window.__papercraft.ready', timeout=120000)
    time.sleep(1.5)
    pg.click('#listen')
    rows = pg.evaluate('''async (secs) => { const out = []; let last = ''; const t0 = performance.now();
        await new Promise((res) => { const f = () => { const B = window.__book, V = B.voice, t = (performance.now() - t0) / 1000, a = V.tracks[B.book.cur];
            const s = [B.book.cur, !!B.book.anim, !!(a && !a.paused && !a.ended && a.currentTime > 0), !!(a && a.ended)];
            const key = s.join('|'); if (key !== last) { out.push([+t.toFixed(2), ...s.map(Number)]); last = key; }
            if (t < secs) setTimeout(f, 40); else res(); }; f(); });
      return out; }''', secs)
    b.close()
httpd.shutdown()

spread, settled, vstart, vend, turn = None, None, None, None, None
results = []
def report():
    global late
    if spread is None: return
    if vstart is None: line = f'spread {spread + 1}: no voice started'
    else:
        first = spread == rows[0][1]   # the spread the book opened at: its voice starts with the click
        how = f'voice {vstart:.2f} s after the click' if first else f'voice {vstart - settled:.2f} s after the spread settled'
        if vend is None: what = ' | voice still reading at the end'
        elif turn is None: what = ' | no turn seen'
        else:
            what = f' | turned {turn - vend:.2f} s after the voice ended'
            if turn - vend >= 1.3: what += '   <- LATE'; late += 1
        line = f'spread {spread + 1}: {how}{what}'
    results.append(line); print(line)
for t, cur, anim, playing, ended in rows:
    if cur != spread:
        report()
        spread, settled, vstart, vend, turn = cur, (0.0 if cur == rows[0][1] else (None if anim else t)), None, None, None
    elif settled is None and not anim: settled = t
    if playing and vstart is None: vstart = t
    if ended and vend is None: vend = t
    if anim and vend is not None and turn is None: turn = t
report()
for e in errors: print('PAGE ERROR', e)
print(f'{len(results)} spreads watched, {late} late turn(s)')
