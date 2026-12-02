// narrate.mjs — the narration of every spread with MiniMax's speech model (T2A v2): audio/narration-NN.mp3 and
// audio/manifest.json (the file and the length of each), which scene.js plays and export_video.py lays on the video.
//
//   node narrate.mjs                       the spreads not recorded yet or whose text changed (the others are kept)
//   node narrate.mjs --force               record them all again
//   node narrate.mjs --only 3,9            just these spreads (n, as printed on the page); with --force even if their words did not change
//   node narrate.mjs --sample              a try-out of a few storytelling voices (first page, into audio/samples/)
//   node narrate.mjs --placeholder         a stand-in from macOS `say`, for trying the book and the export without a key
//   node narrate.mjs --print-text          just print what every spread reads (JSON), for a transcription check
//
//   --voice "Chinese (Mandarin)_Kind-hearted_Antie"   --model speech-2.8-hd   --speed 0.9
//   env MINIMAX_API_KEY (required)  MINIMAX_GROUP_ID (the China platform's account group id)  MINIMAX_API_BASE
//   (default: the China platform https://api.minimaxi.com, then the international https://api.minimax.io on an auth failure)
//
// The account allows about a dozen requests a minute: requests are spaced (GAP) and a refused one is asked again after a
// pause, so a book of any length records in one run. The manifest is written after every spread: an interrupted run
// resumes where it stopped.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { STORY, BOOK_TITLE, BOOK_SUBTITLE } from './story.js';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const has = (name) => args.includes(name);
const OUT = new URL('./audio/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const FFPROBE = '/opt/homebrew/bin/ffprobe', FFMPEG = '/opt/homebrew/bin/ffmpeg';
const GAP = 5.5;   // seconds from one request to the next: under the limit of about twelve a minute
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const digest = (text) => createHash('sha1').update(text).digest('hex').slice(0, 12);

/** What the voice reads: the page's lines as one paragraph, never the title (the reader asked for the story without it: a
 *  title before every page breaks the telling; it stays printed at the head of the text panel); a dash is a pause to the ear. */
const spoken = (sp) => sp.lines.join('').replace(/——/g, '……').replace(/\s+/g, '');
const seconds = (file) => Number(spawnSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.toString().trim());

async function minimax(text, voice, model, speed) {
  const key = process.env.MINIMAX_API_KEY;
  if (!key) throw new Error('MINIMAX_API_KEY is not set');
  const groupId = process.env.MINIMAX_GROUP_ID || '';
  const bases = process.env.MINIMAX_API_BASE ? [process.env.MINIMAX_API_BASE] : ['https://api.minimaxi.com', 'https://api.minimax.io'];
  const body = JSON.stringify({ model, text, stream: false, language_boost: 'Chinese',
    voice_setting: { voice_id: voice, speed, vol: 1, pitch: 0 }, audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 } });
  let last = null;
  for (let n = 0; n < 6; n++) {   // refused for rate: asked again after a pause (15 s, 30 s, …); anything else fails at once
    last = null;
    for (const base of bases) {
      const res = await fetch(`${base}/v1/t2a_v2${groupId ? `?GroupId=${encodeURIComponent(groupId)}` : ''}`, { method: 'POST', signal: AbortSignal.timeout(120_000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body });
      const j = await res.json().catch(() => ({}));
      const code = j.base_resp?.status_code;
      if (res.ok && code === 0) return { mp3: Buffer.from(j.data.audio, 'hex'), base };
      last = new Error(`MiniMax ${base}: HTTP ${res.status}${code != null ? ` status ${code} "${j.base_resp.status_msg}"` : ''}`);
      if (!(res.status === 401 || res.status === 403 || code === 1004 || res.status === 404)) break;   // only an auth failure is worth the other platform
    }
    if (!(last && (last.message.includes('rate limit') || /\b(1002|1039)\b/.test(last.message)))) break;
    if (n < 5) { console.log(`narrate: rate limit, asking again in ${15 * (n + 1)} s`); await sleep(15_000 * (n + 1)); }
  }
  throw last;
}

/** A stand-in voice from macOS `say` (AIFF → MP3), so the book and the export can be tried before any key is at hand. */
function placeholder(text, file) {
  const aiff = file.replace(/\.mp3$/, '.aiff');
  const voice = process.env.SAY_VOICE || 'Tingting';
  spawnSync('say', ['-v', voice, '-r', '170', '-o', aiff, text]);
  spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', aiff, '-ac', '1', '-ar', '32000', '-b:a', '128k', file]);
  spawnSync('rm', ['-f', aiff]);
}

const SAMPLE_VOICES = ['Chinese (Mandarin)_Kind-hearted_Antie', 'Chinese (Mandarin)_Humorous_Elder', 'Chinese (Mandarin)_Warm_Bestie', 'Chinese (Mandarin)_Gentleman'];
const model = opt('--model', 'speech-2.8-hd'), speed = Number(opt('--speed', '0.9'));
const voice = opt('--voice', SAMPLE_VOICES[0]);   // a warm storyteller; the try-outs below are the alternatives

if (has('--print-text')) { console.log(JSON.stringify(STORY.map((sp) => ({ n: sp.n, title: sp.title, text: spoken(sp) })))); process.exit(0); }

if (has('--sample')) {
  const text = spoken(STORY[0]).slice(0, 60);
  mkdirSync(OUT + 'samples', { recursive: true });
  try {
    for (const v of (has('--voice') ? [voice] : SAMPLE_VOICES)) {
      const file = `${OUT}samples/${v.replace(/[^\w]+/g, '_')}.mp3`;
      const r = await minimax(text, v, model, speed);
      writeFileSync(file, r.mp3);
      console.log(`sample ${v} -> ${file} (${seconds(file).toFixed(1)} s, via ${r.base})`);
    }
  } catch (e) { console.error(`narrate: ${e.message}`); process.exit(1); }
  process.exit(0);
}

const want = opt('--only') ? opt('--only').split(',').map(Number) : STORY.map((s) => s.n);
const manifestFile = `${OUT}manifest.json`;
const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : { spreads: [] };
const kind = has('--placeholder') ? 'placeholder' : 'minimax';
if (manifest.kind !== kind || manifest.model !== model || manifest.voice !== voice || manifest.speed !== speed) manifest.spreads = [];

let lastAsk = 0;
try {
  for (const sp of STORY.filter((s) => want.includes(s.n))) {
    const file = `${OUT}narration-${String(sp.n).padStart(2, '0')}.mp3`, rel = `narration-${String(sp.n).padStart(2, '0')}.mp3`;
    const text = spoken(sp), id = digest(text), had = manifest.spreads.find((s) => s.file === rel);
    if (!has('--force') && existsSync(file) && had && had.text === id) { console.log(`kept   ${rel}`); continue; }   // recorded from the same words
    if (kind === 'placeholder') placeholder(text, file);
    else { const wait = lastAsk + GAP * 1000 - Date.now(); if (wait > 0) await sleep(wait); lastAsk = Date.now(); writeFileSync(file, (await minimax(text, voice, model, speed)).mp3); }
    const sec = seconds(file);
    manifest.spreads = manifest.spreads.filter((s) => s.n !== sp.n).concat({ n: sp.n, key: sp.key, file: rel, seconds: Math.round(sec * 100) / 100, chars: text.length, text: id }).sort((a, b) => a.n - b.n);
    writeFileSync(manifestFile, JSON.stringify({ title: BOOK_TITLE + BOOK_SUBTITLE, kind, model, voice, speed, placeholder: kind === 'placeholder', spreads: manifest.spreads }, null, 1) + '\n');   // the book reads this; export_video.py names the film after it
    console.log(`voice  ${rel}  ${sec.toFixed(1)} s  ${text.length} chars  ${sp.title}`);
  }
} catch (e) { console.error(`narrate: ${e.message}`); process.exit(1); }
console.log(`${manifest.spreads.length} / ${STORY.length} spreads recorded, ${manifest.spreads.reduce((a, s) => a + s.seconds, 0).toFixed(0)} s in all`);
