// composite.mjs <project> <board.mp4> <out.mp4>
// 白底 1080×1620 + 画板视频 + 透明文字层（enable=between 控制字幕出现）
import fs from 'fs'; import path from 'path'; import { spawnSync } from 'child_process';
const [proj, board, out] = process.argv.slice(2);
const P = path.resolve(proj);
const cfg = JSON.parse(fs.readFileSync(path.join(P, 'config.json'), 'utf8'));
const layers = JSON.parse(fs.readFileSync(path.join(P, 'layers.json'), 'utf8'));
const { x, y, w, h } = cfg.band;

const inputs = ['-f', 'lavfi', '-i', `color=c=white:s=${cfg.size[0]}x${cfg.size[1]}:r=24`, '-i', board];
if (fs.existsSync(path.join(P, 'out', 'mix.wav'))) inputs.push('-i', path.join(P, 'out', 'mix.wav'));

let chain = `[0:v][1:v]overlay=${x}:${y}:shortest=1[b0]`;
let last = 'b0';
layers.forEach((l, i) => {
  inputs.push('-i', path.join(P, 'layers', l.file));
  const idx = 2 + (fs.existsSync(path.join(P, 'out', 'mix.wav')) ? 1 : 0) + i;
  const enable = l.t1 > 1e8 ? null : `:enable='between(t,${l.t0.toFixed(2)},${l.t1.toFixed(2)})'`;
  chain += `;[${last}][${idx}:v]overlay=0:0${enable ?? ''}[b${i + 1}]`;
  last = `b${i + 1}`;
});
const hasAudio = fs.existsSync(path.join(P, 'out', 'mix.wav'));
const args = ['-y', '-v', 'error', ...inputs, '-filter_complex', chain,
  '-map', `[${last}]`, ...(hasAudio ? ['-map', '2:a'] : []),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '24',
  ...(hasAudio ? ['-c:a', 'aac', '-b:a', '192k'] : []), '-shortest', out];
const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
console.log(out);
