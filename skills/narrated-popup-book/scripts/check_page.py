#!/usr/bin/python3
"""Load the book once and report console warnings, page errors, the harness state and a screenshot.

    /usr/bin/python3 check_page.py PROJECT OUT.png ["query=string"] [seconds]

`seconds` is stepped on the harness clock before the screenshot (3.2 = a spread fully risen). The query is appended
to the URL: "page=3", "page=3&mood=night", "capture", "page=0&diag=key". Needs the python that has Playwright
(/usr/bin/python3) and Chrome. papercraft's own capture.py waits five minutes on a page error; this fails fast.
"""
import sys, threading, functools, http.server, socketserver, time, json
from playwright.sync_api import sync_playwright

project, out = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '')
query = sys.argv[3] if len(sys.argv) > 3 else ''
secs = float(sys.argv[4]) if len(sys.argv) > 4 else 3.2
size = '1600x900'
for part in query.split('&'):
    if part.startswith('size='): size = part[5:]
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=project)
class Server(socketserver.TCPServer):
    allow_reuse_address = True
httpd = Server(('127.0.0.1', 0), Handler)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
errors, logs = [], []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': int(size.split('x')[0]), 'height': int(size.split('x')[1])})
    pg.on('pageerror', lambda e: errors.append(str(getattr(e, 'stack', e))))
    pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    t0 = time.time()
    pg.goto(f'http://127.0.0.1:{port}/index.html?capture&size={size}&{query}')
    try:
        pg.wait_for_function('window.__papercraft && window.__papercraft.ready', timeout=90000)
        print(f'ready in {time.time() - t0:.1f} s')
    except Exception as e:
        print('NOT READY:', str(e)[:200])
    if out:
        pg.evaluate(f'window.__papercraft && window.__papercraft.restart && window.__papercraft.restart(); window.__papercraft && window.__papercraft.step({secs})')
        time.sleep(0.5)
        pg.screenshot(path=out)
        info = pg.evaluate('(() => { const P = window.__papercraft; return P ? { pieces: P.pieces, cards: P.cards(), buildMs: P.buildMs, time: P.step(0) } : null; })()')
        print(json.dumps(info), '->', out)
    b.close()
httpd.shutdown()
for e in errors: print('PAGE ERROR', e[:500])
for l in logs:
    if not l.startswith('log: ') and 'willReadFrequently' not in l: print(l[:400])
sys.exit(1 if errors else 0)
