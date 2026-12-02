#!/usr/bin/python3
"""Frames of one page turn at a few moments, tiled into one strip per direction.

    /usr/bin/python3 check_turns.py PROJECT OUTDIR FROM TO "1.6,3.0,6.0"      # spreads as printed on the page

Both spreads are built first so the turn is the only thing happening. Look for: the turned page printed (not cream),
nothing standing through another piece mid-rise, the new spread complete at the end. Needs /usr/bin/python3
(Playwright), Chrome and ffmpeg (for the tile).
"""
import sys, threading, functools, http.server, socketserver, time, json, os, glob, subprocess
from playwright.sync_api import sync_playwright

project, outdir, frm, to = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
times = [float(t) for t in sys.argv[5].split(',')]
os.makedirs(outdir, exist_ok=True)
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=project))
httpd.RequestHandlerClass.log_message = lambda *a, **k: None
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
tag = f'turn_{frm}to{to}'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1600, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(f'http://127.0.0.1:{port}/index.html?capture&size=1600x900&page={frm - 1}')
    pg.wait_for_function('window.__papercraft && window.__papercraft.ready', timeout=90000)
    pg.evaluate(f'window.__book.go({to - 1}); window.__papercraft.restart(); window.__papercraft.step(3.2);')   # builds both
    pg.evaluate(f'window.__book.go({to - 1})')
    last = 0
    for i, t in enumerate(times):
        pg.evaluate(f'window.__papercraft.step({t - last})'); last = t
        time.sleep(0.2)
        path = f'{outdir}/{tag}_{i}.png'
        pg.screenshot(path=path)
        print(i, f'{t:.1f} s', json.dumps(pg.evaluate('(() => { const B = window.__book.book; return { anim: !!B.anim, cur: B.cur }; })()')), path)
    b.close()
httpd.shutdown()
for e in errs: print('PAGE ERROR', e)
strip = f'{outdir}/{tag}.png'
subprocess.run(['/opt/homebrew/bin/ffmpeg', '-y', '-loglevel', 'error', '-i', f'{outdir}/{tag}_%d.png', '-frames:v', '1', '-vf', f'scale=800:-1,tile={len(times)}x1', strip])
print('strip:', strip)
