// make_cues.mjs — read the timeline out of the film and write voice/cues.json + the frame count.
// node make_cues.mjs   →   voice/cues.json, prints TOTAL seconds and frames at 24 fps
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const { timeline, TOTAL } = await import('./src/film.js');
const cues = timeline.flatMap((s) => s.cues.map((c) => ({ ...c, scene: s.id })));
fs.writeFileSync(path.join(ROOT, 'voice/cues.json'),
  JSON.stringify({ total: Math.round(TOTAL * 100) / 100, cues }, null, 1));
const end = (Math.floor(TOTAL * 24) / 24).toFixed(2);
console.log(`TOTAL ${TOTAL.toFixed(2)}s · ${cues.length} cues`);
console.log(`render: node capture.mjs index.html --frames 0:${end}:24 --out out/frames`);
