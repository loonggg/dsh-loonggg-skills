// init.mjs <project> --account .. --pinyin .. --theme .. --tags .. [--style cut-paper]
// 建一个 reel 项目：动画部分用 animate 的 piece 结构，文字层由 ASS 叠在上面。
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const ANIM = path.join(ROOT, 'vendor', 'animate');
const args = process.argv.slice(2);
const dir = path.resolve(args[0] || '');
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const REQ = ['--account', '--pinyin', '--theme', '--tags', '--style'];
const miss = REQ.filter(k => !opt(k));
if (!dir || miss.length) {
  console.error('缺少用户输入：' + miss.join(' '));
  console.error('这五项必须由用户本次确认，不能默认、也不能沿用上一个项目。');
  console.error('风格从这 7 个里让他挑（先发 assets/previews/animate-styles.jpg 给他看）：');
  console.error('  cut-paper 剪纸 / crosshatch 交叉排线 / riso 瑞索 / sketchbook 铅笔 / math 数学 / pixel 像素 / isometric 等距');
  process.exit(3);
}
const STYLES = ['cut-paper', 'crosshatch', 'riso', 'sketchbook', 'math', 'pixel', 'isometric'];
if (!STYLES.includes(opt('--style'))) {
  console.error(`未知风格：${opt('--style')}。可选：${STYLES.join(' / ')}`);
  process.exit(3);
}

const cfg = {
  size: [1080, 1620],
  band: { x: 90, y: 810, w: 900, h: 640 },
  style: opt('--style'),
  account: opt('--account'), pinyin: opt('--pinyin'), theme: opt('--theme'), tags: opt('--tags'),
  layout: { accountY: 180, themeY: 312, pinyinY: 625, tagY: 1522, subCy: 460 },
};
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(cfg, null, 2));
fs.writeFileSync(path.join(dir, 'lines.json'), JSON.stringify({ voice: { model: 'speech-02-hd', voice_id: 'audiobook_male_1' }, lines: [] }, null, 2));
fs.writeFileSync(path.join(dir, 'brief.json'), JSON.stringify({ confirmedAt: new Date().toISOString(), confirmedBy: 'user', ...cfg }, null, 2));

// 动画：拷 animate 的 piece 模板
const tpl = path.join(ANIM, 'templates', 'piece');
fs.cpSync(tpl, path.join(dir, 'piece'), { recursive: true });
console.log(`scaffolded ${dir}\n  config.json  lines.json  piece/（animate 分镜）`);
console.log('动画风格：' + cfg.style + '（见 vendor/animate/styles/）');
