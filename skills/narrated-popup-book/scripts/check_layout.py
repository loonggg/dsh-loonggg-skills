#!/usr/bin/python3
"""Build every piece of every spread once and attribute console warnings to (spread, piece).

    /usr/bin/python3 check_layout.py PROJECT

No output means clean. Every fromDrawing warning ("runs off its box", "several disconnected parts") is a real
problem with that piece's outline or print; the hero self-clip warnings are listed too. Needs /usr/bin/python3
(Playwright) and Chrome; takes a minute or two (it prints every card of the book).
"""
import sys, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

project = sys.argv[1]
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=project))
httpd.RequestHandlerClass.log_message = lambda *a, **k: None
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
expr = r"""(async () => {
  const { layout } = await import('./spreads.js'); const { STORY } = await import('./story.js');
  const out = []; const orig = console.warn; let cur = '';
  console.warn = (...a) => { out.push(cur + ' :: ' + a.map(String).join(' ').slice(0, 200)); };
  for (let k = 0; k < STORY.length; k++) {
    for (const p of layout(k, { paper: window.__book.paper })) {
      cur = `${STORY[k].key}/${p.name}@${p.side}${p.x}`;
      try { p.make(); } catch (e) { out.push(cur + ' :: THROW ' + String(e).slice(0, 200)); }
    }
  }
  console.warn = orig; return out;
})()"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 800, 'height': 600})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(f'http://127.0.0.1:{port}/index.html?capture&size=800x600&page=0')
    pg.wait_for_function('window.__papercraft && window.__papercraft.ready', timeout=90000)
    for m in pg.evaluate(expr): print(m)
    b.close()
httpd.shutdown()
for e in errs: print('PAGE ERROR', e)
