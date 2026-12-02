// patch-piece.mjs <project> — 把 piece 改成 900×640 的画板，时长对齐 timeline.json
import fs from 'fs'; import path from 'path';
const dir = path.resolve(process.argv[2] || '.');
const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
const tl = JSON.parse(fs.readFileSync(path.join(dir, 'timeline.json'), 'utf8'));
const { w, h } = cfg.band;
const f = ['piece/src/head.html', 'piece/src/head.js', 'piece/src/piece.js']
  .map(p => path.join(dir, p)).find(p => fs.existsSync(p));
if (!f) { console.error('找不到 piece 的 head（检查 piece/ 目录）'); process.exit(2); }
let s = fs.readFileSync(f, 'utf8');
s = s.replace(/const FORMATS = \{[^}]*\}/, `const FORMATS = { 'board': [${w}, ${h}] }`);
s = s.replace(/const FORMAT = [^;]+;/, `const FORMAT = 'board';`);
s = s.replace(/const DURATION = [\d.]+;/, `const DURATION = ${(tl.dur).toFixed(2)};`);
s = s.replace(/<canvas id="c" width="\d+" height="\d+">/, `<canvas id="c" width="${w}" height="${h}">`);
// 画板没有平台安全区，SAFE 归零，否则 SAFE['board'] 是 undefined
// SAFE：画板没有平台安全区，直接换成 board 的空安全区
s = s.replace(/const SAFE = \{[^\n]*\}\[FORMAT\];/, "const SAFE = { board: { top: 0, bottom: 0, right: 0 } }[FORMAT];");
fs.writeFileSync(f, s);
console.log(`patched ${path.relative(dir, f)} → ${w}×${h}, ${tl.dur.toFixed(1)}s`);
