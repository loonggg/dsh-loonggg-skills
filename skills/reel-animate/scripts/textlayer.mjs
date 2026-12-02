// textlayer.mjs <project> — 把文字层渲染成透明 PNG（一版表头 + 每句字幕一张），
// 交给 ffmpeg 用 enable=between() 叠在成片上。这个环境的 ffmpeg 没有 libass/drawtext，所以走这条路。
import fs from 'fs'; import path from 'path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } })();

const P = path.resolve(process.argv[2] || '.');
const cfg = JSON.parse(fs.readFileSync(path.join(P, 'config.json'), 'utf8'));
const tl = JSON.parse(fs.readFileSync(path.join(P, 'timeline.json'), 'utf8'));
const W = cfg.size[0], H = cfg.size[1], L = cfg.layout;
const outDir = path.join(P, 'layers'); fs.mkdirSync(outDir, { recursive: true });

const ROUND = 'Yuanti SC', SANS = 'Hiragino Sans GB';
const drawState = (kind, text) => `(() => {
  const c = document.getElementById('c'), x = c.getContext('2d');
  x.clearRect(0, 0, ${W}, ${H});
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const kind = ${JSON.stringify(kind)}, text = ${JSON.stringify(text)};
  if (kind === 'header') {
    x.globalAlpha = .82; x.fillStyle = '#1A1A1A';
    x.font = '700 ${L.accountPx ?? 40}px "${ROUND}"'; x.letterSpacing = '4px';
    x.fillText(${JSON.stringify(cfg.account)}, ${W / 2}, ${L.accountY});
    x.letterSpacing = '0.5px'; x.globalAlpha = .96; x.fillStyle = '#7B2026';
    x.font = '700 ${L.themePx ?? 40}px "${ROUND}"';
    x.fillText(${JSON.stringify(cfg.theme)}, ${W / 2}, ${L.themeY});
    x.globalAlpha = .82; x.fillStyle = '#1A1A1A';
    x.font = '400 ${L.pinyinPx ?? 36}px "${ROUND}"'; x.letterSpacing = '6px';
    x.fillText(${JSON.stringify(cfg.pinyin)}, ${W / 2}, ${L.pinyinY});
    x.letterSpacing = '2px'; x.globalAlpha = .55;
    x.font = '500 ${L.tagPx ?? 25}px "${SANS}"';
    x.fillText(${JSON.stringify(cfg.tags)}, ${W / 2}, ${L.tagY});
  } else {
    x.font = '700 ${L.subPx ?? 52}px "${SANS}"'; x.fillStyle = '#1A1A1A';
    const lines = (() => { const out = []; let cur = ''; for (const ch of text) { if (x.measureText(cur + ch).width > ${L.subMaxW ?? 900} && cur) { out.push(cur); cur = ch; } else cur += ch; } if (cur) out.push(cur); return out; })();
    const lh = ${L.subLh ?? 74}, y0 = ${L.subCy ?? 460} + (0 - (lines.length - 1) / 2) * lh + 18;
    lines.forEach((ln, i) => {
      x.save(); x.strokeStyle = 'rgba(255,255,255,.96)'; x.lineWidth = 12; x.lineJoin = 'round';
      x.strokeText(ln, ${W / 2}, y0 + i * lh); x.restore();
      x.fillText(ln, ${W / 2}, y0 + i * lh);
    });
  }
})()`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const shot = async (name, kind, text) => {
  await page.setContent(`<html><body style="margin:0;background:transparent"><canvas id="c" width="${W}" height="${H}"></canvas></body></html>`);
  await page.evaluate(drawState(kind, text));
  const f = path.join(outDir, name + '.png');
  const el = await page.$('#c');
  await el.screenshot({ path: f, omitBackground: true });
  return f;
};
const layers = [];
await shot('header', 'header', '');
layers.push({ file: 'header.png', t0: 0, t1: 9e9 });
tl.lines.forEach((l, i) => {
  shot(`sub${String(i).padStart(2, '0')}`, 'sub', l.text).then(() => {});
  layers.push({ file: `sub${String(i).padStart(2, '0')}.png`, t0: l.t0 - 0.06, t1: l.t1 + 0.55 });
});
await new Promise(r => setTimeout(r, Math.min(8000, 400 + tl.lines.length * 250)));
fs.writeFileSync(path.join(P, 'layers.json'), JSON.stringify(layers, null, 2));
await browser.close();
console.log(`layers → ${outDir} · ${layers.length} 张`);
