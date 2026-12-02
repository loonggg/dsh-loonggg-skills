// capture.mjs — deterministic frame grabber for the papercut film.
// node capture.mjs index.html --times 1,4,9 --out qa
// node capture.mjs index.html --frames 0:96:24 --out out/frames
// node capture.mjs test.html --shot qa/test.png
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const page_ = args[0] || 'index.html';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);
const out = path.resolve(ROOT, opt('out', 'qa'));
const W = parseInt(opt('w', '1080')), H = parseInt(opt('h', '1440'));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end('no'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(d);
  });
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--force-color-profile=srgb', '--font-render-hinting=none'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text()); } });
page.on('pageerror', e => { errors.push(String(e)); console.log('PAGEERR', e.stack || String(e)); });
await page.goto(`http://127.0.0.1:${port}/${page_}${opt('q', '') ? '?' + opt('q', '') : ''}`, { waitUntil: 'load' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });

fs.mkdirSync(out, { recursive: true });

async function grab(t) {
  const b64 = await page.evaluate((t) => {
    window.frame(t);
    return document.getElementById('c').toDataURL('image/png').split(',')[1];
  }, t);
  return Buffer.from(b64, 'base64');
}

if (has('shot')) {
  const t = parseFloat(opt('t', '0'));
  const f = path.join(out, opt('shot'));
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, await grab(t));
  console.log('shot', f);
} else if (opt('times')) {
  for (const t of opt('times').split(',').map(Number)) {
    const f = path.join(out, `t${String(t.toFixed(2)).padStart(6, '0')}.png`);
    fs.writeFileSync(f, await grab(t));
    console.log('frame', f);
  }
} else if (opt('frames')) {
  const [a, b, fps] = opt('frames').split(':').map(Number);
  const n = Math.round((b - a) * fps);
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const t = a + i / fps;
    fs.writeFileSync(path.join(out, `f${String(i).padStart(5, '0')}.png`), await grab(t));
    if (i % 48 === 0) console.log(`${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  console.log('done', n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
if (errors.length) console.log('PAGE ERRORS:\n' + errors.slice(0, 20).join('\n'));
await browser.close();
server.close();
