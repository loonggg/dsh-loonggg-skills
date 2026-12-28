/**
 * Host half of dsh-loonggg-skills.
 *
 * The bundle patch registers the six bundled skills; this half owns the
 * shared result gallery behind the plugin's sidebar panel:
 *
 *  - `publish_result` is the agent tool a skill calls once its output is
 *    final. It copies the files into a per-user result store, makes a cover
 *    thumbnail when `sharp` is available, records metadata, and keeps every
 *    result; the panel paginates them 20 at a time.
 *  - `/loonggg-skills/*` serves that store to the browser half as read-only
 *    JSON plus image bytes, and accepts same-origin deletes.
 *
 * Results live outside the workspace on purpose: they are shared by every
 * workspace and survive session cleanup. The route is loopback-only and checks
 * `Sec-Fetch-Site` / `Origin`; it never serves HTML or PPTX bytes, only images.
 */
import { execFile, execFileSync } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const API_PREFIX = '/loonggg-skills';
const PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_FILES = 26;
const MAX_TITLE = 80;
const MAX_SUMMARY = 400;
const MAX_STYLE = 40;
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const MAX_TOTAL_BYTES = 500 * 1024 * 1024;
const MAX_BODY_BYTES = 64 * 1024;
const ID_PATTERN = /^\d{8}-\d{6}-[a-z0-9]{4}$/;

const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.dsh');
const RESULTS_DIR = join(DSH_HOME, 'loonggg-skills', 'results');
const INDEX_FILE = join(RESULTS_DIR, 'index.json');
const SESSIONS_DIR = join(DSH_HOME, 'sessions');
const WORKSPACE_STORE_FILE = join(DSH_HOME, 'storages', 'workspace.json');
const TASK_SCAN_LIMIT = 80;
const TASK_SCAN_DAYS = 90;
const TASK_CACHE_MS = 30000;
let hostContext = null;

const SKILL_IDS = [
  'html-slideshow-to-pptx',
  'chuizi-ppt',
  'ted-ppt',
  'ink-card',
  'redpage-card',
  'redpage',
  'xhs-poster',
  'minicharts',
  'moji',
  'magazine-poster',
  'video-news',
  'ganhuo-video',
  'reel-animate',
  'narrated-popup-book',
  'idiom-papercraft-film',
];

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const FILE_EXTS = new Set([...IMAGE_EXTS, '.pptx', '.html', '.pdf', '.mp4', '.srt']);

const CONTENT_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

// ------------------------------------------------------------------ helpers

function fail(code, message, status = 400) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

function oneLine(value, max) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function inside(child, parent) {
  const rel = relative(resolve(parent), resolve(child));
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function makeId(date) {
  const stamp =
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${stamp}-${randomBytes(2).toString('hex')}`;
}

function safeFileName(name, index) {
  const raw = basename(String(name || '')).replace(/[\u0000-\u001f<>:"/\\|?*]/g, '-');
  const cleaned = raw.replace(/^\.+/, '').trim();
  return cleaned || `file-${index + 1}`;
}

function fileKind(ext) {
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (ext === '.pptx') return 'slides';
  if (ext === '.html') return 'html';
  if (ext === '.pdf') return 'pdf';
  if (ext === '.mp4') return 'video';
  if (ext === '.srt') return 'subtitle';
  return 'file';
}

async function readIndex() {
  try {
    const parsed = JSON.parse(await readFile(INDEX_FILE, 'utf8'));
    if (parsed && Array.isArray(parsed.items)) {
      return { version: 1, items: parsed.items };
    }
  } catch {
    /* missing or corrupt index: start empty instead of failing the panel */
  }
  return { version: 1, items: [] };
}

async function writeIndex(index) {
  await mkdir(RESULTS_DIR, { recursive: true });
  const tmp = `${INDEX_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(index, null, 2), 'utf8');
  await rename(tmp, INDEX_FILE);
}

async function readMeta(id) {
  if (!ID_PATTERN.test(String(id || ''))) return null;
  try {
    return JSON.parse(await readFile(join(RESULTS_DIR, id, 'meta.json'), 'utf8'));
  } catch {
    return null;
  }
}

// -------------------------------------------------------------- task board

let taskCache = { at: 0, value: null };

function execFileText(command, args, options) {
  return new Promise((resolvePromise, reject) => {
    execFile(command, args, options, (error, stdout) => {
      if (error) reject(error);
      else resolvePromise(String(stdout || ''));
    });
  });
}

function textOfContent(content) {
  if (!Array.isArray(content)) return '';
  return content
    .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('\n')
    .trim();
}

// The workspace store is the source of truth for archived sessions. It is
// rewritten whenever the user archives or restores a conversation, so it is
// read fresh on every scan instead of being cached with the task list.
async function readArchivedSessionIds() {
  const ids = new Set();
  try {
    const parsed = JSON.parse(await readFile(WORKSPACE_STORE_FILE, 'utf8'));
    const collect = (value) => {
      if (Array.isArray(value)) for (const id of value) if (typeof id === 'string' && id) ids.add(id);
    };
    if (parsed && parsed.global) collect(parsed.global.archivedSessionIds);
    const workspaces = parsed && parsed.tables && parsed.tables.workspaces;
    if (workspaces && typeof workspaces === 'object') {
      for (const workspace of Object.values(workspaces)) if (workspace) collect(workspace.archivedSessionIds);
    }
  } catch {
    /* no workspace store yet: nothing is archived */
  }
  return ids;
}

function taskStatusFromTodos(todos, lastTurn, deliverables, running) {
  const list = Array.isArray(todos) ? todos : [];
  const completed = list.filter((item) => item && item.status === 'completed').length;
  const inProgress = list.some((item) => item && item.status === 'in_progress');
  const blockedText = list
    .map((item) => String((item && item.content) || ''))
    .join(' ');
  const blocked =
    /(阻塞|卡住|卡在|等待|等你|无法继续|失败|报错|中断|blocked|blocker|failed)/i.test(blockedText) ||
    (lastTurn && lastTurn !== 'completed' && lastTurn !== 'unknown');
  if (running) return 'doing';
  if (blocked) return 'blocked';
  if (inProgress) return 'doing';
  // Finished work that produced deliverables waits for a human accept click;
  // finished work without deliverables is simply done.
  if (list.length > 0 && completed === list.length) {
    return deliverables.length > 0 ? 'review' : 'done';
  }
  if (list.length === 0 && lastTurn === 'completed') {
    return deliverables.length > 0 ? 'review' : 'done';
  }
  return list.length > 0 ? 'todo' : 'done';
}

function parseSessionLog(text, fileInfo) {
  const session = {
    sessionId: '',
    title: '',
    cwd: '',
    createdAt: fileInfo.mtimeMs,
    updatedAt: fileInfo.mtimeMs,
    firstUser: '',
    lastUser: '',
    manualId: '',
    manualTitle: '',
    todos: [],
    lastTurn: 'unknown',
    openTurn: false,
    deliverables: [],
    lastReplyAt: 0,
    lastAssistantAt: 0,
    lastTurnEndAt: 0,
    lastUserAt: 0,
    origin: '',
    delegationDepth: 0,
  };
  const seenDeliveries = new Set();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }
    const type = record && record.type;
    const data = (record && record.data) || {};
    if (type === 'session') {
      session.sessionId = String(record.id || data.id || '');
      session.cwd = String(record.cwd || data.cwd || '');
      session.origin = String(record.origin || data.origin || '');
      session.delegationDepth = Number(record.delegationDepth || data.delegationDepth || 0);
      if (typeof (record.createdAt || data.createdAt) === 'number') {
        session.createdAt = record.createdAt || data.createdAt;
      }
    } else if (type === 'session/title') {
      if (data.title) session.title = String(data.title);
    } else if (type === 'todo/write') {
      if (Array.isArray(data.todos)) {
        session.todos = data.todos
          .filter((item) => item && typeof item.content === 'string')
          .slice(0, 12)
          .map((item) => ({
            content: oneLine(item.content, 180),
            status: ['pending', 'in_progress', 'completed'].includes(item.status)
              ? item.status
              : 'pending',
          }));
      }
    } else if (type === 'deliverables/presented') {
      for (const file of data.files || []) {
        const target = file && typeof file.path === 'string' ? file.path : '';
        if (!target || seenDeliveries.has(target)) continue;
        seenDeliveries.add(target);
        session.deliverables.push({
          name: basename(target),
          path: target,
          description: oneLine(file.description, 120),
          kind: fileKind(extname(target).toLowerCase()),
        });
      }
      session.deliverables = session.deliverables.slice(0, 12);
    } else if (type === 'assistant/message') {
      // The last assistant text is the AI's latest visible feedback; tool-call
      // only steps do not count as a reply to the user.
      if (typeof record.time === 'number') {
        session.lastAssistantAt = record.time;
        const reply = textOfContent(data.message && data.message.content);
        if (reply) session.lastReplyAt = record.time;
      }
    } else if (type === 'turn/start') {
      session.openTurn = true;
    } else if (type === 'turn/end') {
      session.openTurn = false;
      session.lastTurn = String((data.reason && data.reason.kind) || 'unknown');
      if (typeof record.time === 'number') session.lastTurnEndAt = record.time;
    } else if (type === 'user/message') {
      if (typeof record.time === 'number') session.lastUserAt = record.time;
      const rawPart = textOfContent(data.content).trim();
      let promptPart = rawPart;
      const scheduled = rawPart.match(/reminder_prompt_json:\s*("(?:\\.|[^"\\])*")/);
      if (scheduled) {
        try {
          promptPart = JSON.parse(scheduled[1]);
        } catch {
          promptPart = rawPart;
        }
      }
      if (!session.manualId) {
        const marker =
          promptPart.match(/【任务ID】\s*([a-z0-9-]+)/i) ||
          promptPart.match(/loonggg-task:([a-z0-9-]+)/i);
        if (marker) session.manualId = marker[1];
      }
      if (session.manualId && !session.manualTitle) {
        const titleMatch =
          promptPart.match(/【任务】\s*\n?([^\n]+)/) ||
          promptPart.match(/^([^\n]+)/);
        if (titleMatch) session.manualTitle = oneLine(titleMatch[1], 68);
      }
      const textPart = promptPart.replace(/【任务ID】[^\n]*\n?/i, '').replace(/<!--\s*loonggg-task:[^>]*-->/gi, '').trim();
      const injected =
        /^<system-reminder>/i.test(textPart) ||
        /^<developer/i.test(textPart) ||
        textPart.includes('The available skill catalog changed');
      if (textPart && !injected) {
        const clean = oneLine(textPart, 260);
        if (!session.firstUser) session.firstUser = clean;
        session.lastUser = clean;
      }
    }
  }
  if (!session.sessionId) {
    session.sessionId = basename(dirname(fileInfo.file));
  }
  if (!session.openTurn && session.lastTurn === 'completed') {
    session.todos = session.todos.map((item) => ({ ...item, status: 'completed' }));
  }
  if (session.manualTitle) session.title = session.manualTitle;
  if (!session.title) session.title = session.lastUser || basename(dirname(fileInfo.file));
  session.title = oneLine(session.title, 68);
  const deliverables = session.deliverables || [];
  const completed = session.todos.filter((item) => item.status === 'completed').length;
  const blockedItems = session.todos
    .filter((item) => /(阻塞|卡住|卡在|等待|无法继续|失败|报错|中断|blocked|blocker|failed)/i.test(item.content))
    .map((item) => item.content);
  const status = taskStatusFromTodos(session.todos, session.lastTurn, deliverables, session.openTurn);
  const total = session.todos.length;
  if (status === 'blocked' && blockedItems.length === 0) {
    blockedItems.push(session.lastTurn && session.lastTurn !== 'unknown'
      ? `上一次执行未完成（${session.lastTurn}）`
      : '会话标记为阻塞，但没有留下具体原因');
  }
  const lastReplyAt = session.lastReplyAt || 0;
  const feedbackAt = lastReplyAt || session.lastTurnEndAt || session.lastAssistantAt || fileInfo.mtimeMs;
  return {
    id: 'session-' + session.sessionId.replace(/^session-/, ''),
    sessionId: session.sessionId,
    title: session.title,
    request: session.firstUser || session.lastUser,
    manualId: session.manualId,
    manualTitle: session.manualTitle,
    cwd: session.cwd,
    workspace: session.cwd ? basename(session.cwd) : '',
    status,
    lastTurn: session.lastTurn,
    running: Boolean(session.openTurn),
    todos: session.todos,
    total,
    completed,
    progress: total > 0 ? Math.round((completed / total) * 100) : status === 'done' ? 100 : 0,
    blockers: blockedItems.slice(0, 3),
    deliverables,
    deliverableCount: deliverables.length,
    updatedAt: session.updatedAt,
    createdAt: session.createdAt,
    lastReplyAt,
    feedbackAt,
    hasConversation: Boolean(session.firstUser || session.lastUser || session.manualId),
    subagent: session.origin === 'subagent' || session.delegationDepth > 0,
  };
}

async function listSessionFiles(archivedIds = new Set()) {
  let rootEntries = [];
  try {
    rootEntries = await readdir(SESSIONS_DIR, { withFileTypes: true });
  } catch {
    return [];
  }
  const candidates = [];
  const cutoff = Date.now() - TASK_SCAN_DAYS * 24 * 60 * 60 * 1000;
  for (const workspace of rootEntries) {
    if (!workspace.isDirectory()) continue;
    const workspacePath = join(SESSIONS_DIR, workspace.name);
    let entries = [];
    try {
      entries = await readdir(workspacePath, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (archivedIds.has(entry.name)) continue;
      const sessionPath = join(workspacePath, entry.name);
      for (const fileName of ['session.v4.jsonl.zstd', 'session.jsonl.zstd']) {
        const file = join(sessionPath, fileName);
        let info;
        try {
          info = await stat(file);
        } catch {
          continue;
        }
        if (!info.isFile() || info.size === 0) continue;
        if (info.mtimeMs < cutoff) continue;
        candidates.push({ file, mtimeMs: info.mtimeMs, size: info.size });
        break;
      }
    }
  }
  return candidates
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, TASK_SCAN_LIMIT);
}

async function scanTasks() {
  if (taskCache.value && Date.now() - taskCache.at < TASK_CACHE_MS) return taskCache.value;
  const archivedIds = await readArchivedSessionIds();
  const files = await listSessionFiles(archivedIds);
  const tasks = [];
  const warnings = [];
  for (const fileInfo of files) {
    try {
      const text = await execFileText('zstd', ['-dc', fileInfo.file], {
        maxBuffer: 96 * 1024 * 1024,
        timeout: 12000,
      });
      const task = parseSessionLog(text, fileInfo);
      if (!task || !task.title) continue;
      // Subagent runs are implementation details of a parent conversation,
      // and empty shells never became a conversation. Neither is a task.
      if (task.subagent || !task.hasConversation) continue;
      tasks.push(task);
    } catch (error) {
      warnings.push(`无法读取 ${basename(dirname(fileInfo.file))}：${error && error.message ? error.message : '未知错误'}`);
    }
  }
  const weight = { blocked: 0, review: 1, doing: 2, todo: 3, done: 4 };
  const feedbackOf = (task) => Number(task.feedbackAt || task.updatedAt || 0);
  tasks.sort((a, b) => (weight[a.status] - weight[b.status]) || (feedbackOf(b) - feedbackOf(a)) || (b.updatedAt - a.updatedAt));
  const value = {
    tasks,
    scannedAt: Date.now(),
    sessionCount: files.length,
    warnings: warnings.slice(0, 3),
  };
  taskCache = { at: Date.now(), value };
  return value;
}

// ------------------------------------------------------------- thumbnails

let sharpModule;

function loadSharp() {
  if (sharpModule !== undefined) return sharpModule;
  const require = createRequire(import.meta.url);
  try {
    sharpModule = require('sharp');
    return sharpModule;
  } catch {
    /* fall through to the global install */
  }
  try {
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const root = execFileSync(npm, ['root', '-g'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
    if (root) {
      sharpModule = require(join(root, 'sharp'));
      return sharpModule;
    }
  } catch {
    /* optional: the list falls back to a type tile */
  }
  sharpModule = null;
  return null;
}

async function makeThumb(source, target) {
  const sharp = loadSharp();
  if (!sharp) return false;
  try {
    await sharp(source)
      .rotate()
      .resize({ width: 480, withoutEnlargement: true })
      .jpeg({ quality: 72 })
      .toFile(target);
    return true;
  } catch {
    return false;
  }
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) || '';
}

async function makeHtmlThumb(source, target) {
  const chrome = findChrome();
  if (!chrome) return false;
  try {
    await execFileText(chrome, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-sandbox',
      '--window-size=1200,900',
      '--virtual-time-budget=4000',
      '--run-all-compositor-stages-before-draw',
      `--screenshot=${target}`,
      pathToFileURL(source).href,
    ], { timeout: 25000, maxBuffer: 8 * 1024 * 1024 });
    const info = await stat(target);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

async function backfillHtmlThumbs() {
  const index = await readIndex();
  let changed = false;
  for (const meta of index.items) {
    const html = (meta.files || []).find((file) => file.ext === '.html' && !file.thumb);
    if (!html) continue;
    const thumbName = 'cover-html.png';
    const ok = await makeHtmlThumb(
      join(RESULTS_DIR, meta.id, html.name),
      join(RESULTS_DIR, meta.id, thumbName),
    );
    if (!ok) continue;
    html.thumb = thumbName;
    if (!meta.cover) meta.cover = { name: html.name, thumb: thumbName };
    await writeFile(join(RESULTS_DIR, meta.id, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    changed = true;
  }
  if (changed) await writeIndex(index);
}

// ------------------------------------------------------------ result store

let writeQueue = Promise.resolve();

function serialize(operation) {
  const run = writeQueue.then(operation, operation);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function publishUnsafe(input) {
  const skill = String((input && input.skill) || '').trim();
  if (!SKILL_IDS.includes(skill)) {
    throw fail('invalid-skill', `skill 必须是：${SKILL_IDS.join(' / ')}`);
  }
  const title = oneLine(input && input.title, MAX_TITLE);
  if (!title) throw fail('invalid-title', 'title 不能为空。');
  const summary = oneLine(input && input.summary, MAX_SUMMARY);
  const style = oneLine(input && input.style, MAX_STYLE);
  const requested = Array.isArray(input && input.files) ? input.files : [];
  if (requested.length === 0) throw fail('invalid-files', 'files 至少需要一个文件路径。');
  if (requested.length > MAX_FILES) {
    throw fail('invalid-files', `一次最多登记 ${MAX_FILES} 个文件。`);
  }

  const files = [];
  const seen = new Set();
  let totalBytes = 0;
  for (const value of requested) {
    const path = String(value || '').trim();
    if (!path) continue;
    if (!isAbsolute(path)) throw fail('invalid-path', `必须是绝对路径：${path}`);
    let info;
    try {
      info = await stat(path);
    } catch {
      throw fail('missing-file', `找不到文件：${path}`);
    }
    if (!info.isFile()) throw fail('missing-file', `不是文件：${path}`);
    const ext = extname(path).toLowerCase();
    if (!FILE_EXTS.has(ext)) {
      throw fail(
        'invalid-type',
        `不支持的类型：${ext || path}（支持 PNG / JPG / WebP / GIF / PPTX / HTML / PDF / MP4 / SRT）`,
      );
    }
    if (info.size > MAX_FILE_BYTES) throw fail('too-large', `单个文件超过 200MB：${basename(path)}`);
    totalBytes += info.size;
    if (totalBytes > MAX_TOTAL_BYTES) throw fail('too-large', '本次登记的文件合计超过 500MB。');
    const real = resolve(path);
    if (seen.has(real)) continue;
    seen.add(real);
    files.push({ path: real, ext, size: info.size, kind: fileKind(ext) });
  }
  if (files.length === 0) throw fail('invalid-files', '没有可登记的文件。');

  const now = new Date();
  let id = makeId(now);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await stat(join(RESULTS_DIR, id));
      id = makeId(now);
    } catch {
      break;
    }
  }
  const dir = join(RESULTS_DIR, id);
  await mkdir(dir, { recursive: true });

  const stored = [];
  const names = new Set();
  try {
    for (const [index, file] of files.entries()) {
      let name = safeFileName(basename(file.path), index);
      let suffix = 1;
      while (names.has(name)) {
        const ext = extname(name);
        name = `${basename(name, ext)}-${suffix}${ext}`;
        suffix += 1;
      }
      names.add(name);
      const target = join(dir, name);
      await copyFile(file.path, target);
      const item = {
        name,
        ext: file.ext,
        kind: file.kind,
        size: file.size,
        source: file.path,
      };
      if (file.kind === 'image' || file.ext === '.html') {
        const thumbName = file.kind === 'image' ? `thumb-${index + 1}.jpg` : `thumb-${index + 1}.png`;
        const ok = file.kind === 'image'
          ? await makeThumb(target, join(dir, thumbName))
          : await makeHtmlThumb(target, join(dir, thumbName));
        if (ok) item.thumb = thumbName;
        if (!stored.cover) stored.cover = { name, thumb: item.thumb || null };
      }
      stored.push(item);
    }

    const meta = {
      id,
      skill,
      title,
      summary,
      style,
      createdAt: now.toISOString(),
      totalBytes,
      cover: stored.cover || null,
      files: stored,
    };
    await writeFile(join(dir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');

    const index = await readIndex();
    index.items = [meta, ...index.items.filter((item) => item.id !== id)];
    await writeIndex(index);

    const keep = new Set(index.items.map((item) => item.id));
    let entries = [];
    try {
      entries = await readdir(RESULTS_DIR, { withFileTypes: true });
    } catch {
      entries = [];
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !ID_PATTERN.test(entry.name) || keep.has(entry.name)) continue;
      await rm(join(RESULTS_DIR, entry.name), { recursive: true, force: true }).catch(() => {});
    }

    return { id, title, count: meta.files.length, total: index.items.length, meta };
  } catch (error) {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

function publish(input) {
  return serialize(() => publishUnsafe(input));
}

function removeResult(id) {
  if (!ID_PATTERN.test(String(id || ''))) throw fail('invalid-id', '结果 id 不合法。', 400);
  return serialize(async () => {
    const index = await readIndex();
    const next = index.items.filter((item) => item.id !== id);
    await writeIndex({ version: 1, items: next });
    await rm(join(RESULTS_DIR, id), { recursive: true, force: true }).catch(() => {});
    return { id, total: next.length };
  });
}

// --------------------------------------------------------------- HTTP API

function sendJson(res, status, body) {
  if (res.writableEnded) return;
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendError(res, error) {
  const status = error && typeof error.status === 'number' ? error.status : 500;
  sendJson(res, status, {
    ok: false,
    error: {
      code: (error && error.code) || 'internal',
      message: (error && error.message) || '操作失败。',
    },
  });
}

function requestAllowed(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const host = req.headers.host;
  if (!host) return false;
  const origin = req.headers.origin;
  if (origin === undefined || origin === 'dsh-app://app') return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readJsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw fail('too-large', '请求内容过大。', 413);
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw fail('invalid-json', '请求内容不是合法 JSON。', 400);
  }
}

async function serveImage(res, id, name) {
  const meta = await readMeta(id);
  if (!meta) throw fail('not-found', '结果不存在。', 404);
  const files = Array.isArray(meta.files) ? meta.files : [];
  const item = files.find((file) => file.name === name);
  const thumbOwner = files.find((file) => file.thumb === name);
  if (!(item && item.kind === 'image') && !thumbOwner) {
    throw fail('forbidden', '只能预览图片。', 403);
  }
  const path = join(RESULTS_DIR, id, name);
  if (!inside(path, join(RESULTS_DIR, id))) throw fail('forbidden', '路径不合法。', 403);
  let info;
  try {
    info = await stat(path);
  } catch {
    throw fail('not-found', '文件不存在。', 404);
  }
  const type = CONTENT_TYPES[extname(name).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'content-type': type,
    'content-length': info.size,
    'cache-control': 'private, max-age=86400',
  });
  await new Promise((done) => {
    const stream = createReadStream(path);
    stream.on('error', () => {
      res.destroy();
      done();
    });
    stream.on('end', done);
    stream.pipe(res);
  });
}


async function revealResult(id, name) {
  const meta = await readMeta(id);
  if (!meta) throw fail('not-found', '结果不存在。', 404);
  const files = Array.isArray(meta.files) ? meta.files : [];
  const file = (name && files.find((entry) => entry.name === name)) || files[0];
  if (!file) throw fail('not-found', '结果里没有文件。', 404);

  let target = file.source || join(RESULTS_DIR, id, file.name);
  let info;
  try {
    info = await stat(target);
  } catch {
    target = join(RESULTS_DIR, id, file.name);
    try {
      info = await stat(target);
    } catch {
      throw fail('missing-file', '文件已不存在。', 404);
    }
  }

  const directory = info.isDirectory() ? target : dirname(target);
  await new Promise((resolvePromise, reject) => {
    const done = (error) => (error ? reject(fail('reveal-failed', '打开文件夹失败。', 500)) : resolvePromise());
    if (process.platform === 'darwin') {
      execFile('open', info.isDirectory() ? [target] : ['-R', target], { timeout: 5000 }, done);
    } else if (process.platform === 'win32') {
      execFile('explorer.exe', info.isDirectory() ? [target] : ['/select,', target], { timeout: 5000 }, done);
    } else {
      execFile('xdg-open', [directory], { timeout: 5000 }, done);
    }
  });
  return { id, path: target };
}

async function revealPath(value) {
  const raw = String(value || '').trim();
  if (!raw || !isAbsolute(raw)) throw fail('invalid-path', '必须提供绝对路径。', 400);
  const target = resolve(raw);
  let info;
  try {
    info = await stat(target);
  } catch {
    throw fail('missing-file', '文件或文件夹已不存在。', 404);
  }
  const directory = info.isDirectory() ? target : dirname(target);
  await new Promise((resolvePromise, reject) => {
    const done = (error) => (error ? reject(fail('reveal-failed', '打开文件夹失败。', 500)) : resolvePromise());
    if (process.platform === 'darwin') {
      execFile('open', info.isDirectory() ? [target] : ['-R', target], { timeout: 5000 }, done);
    } else if (process.platform === 'win32') {
      execFile('explorer.exe', info.isDirectory() ? [target] : ['/select,', target], { timeout: 5000 }, done);
    } else {
      execFile('xdg-open', [directory], { timeout: 5000 }, done);
    }
  });
  return { path: target, directory };
}

async function handleRequest(req, res) {
  try {
    if (!requestAllowed(req)) throw fail('forbidden', '请求来源不被允许。', 403);
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname !== API_PREFIX && !url.pathname.startsWith(`${API_PREFIX}/`)) {
      throw fail('not-found', '接口不存在。', 404);
    }
    const endpoint = url.pathname.slice(API_PREFIX.length).replace(/^\//, '');

    if (endpoint === 'tasks' && req.method === 'GET') {
      if (url.searchParams.get('refresh') === '1') taskCache = { at: 0, value: null };
      const value = await scanTasks();
      sendJson(res, 200, { ok: true, value });
      return;
    }

    if (endpoint === 'results' && req.method === 'GET') {
      const index = await readIndex();
      const total = index.items.length;
      const rawLimit = Number.parseInt(url.searchParams.get('limit') || '', 10);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(MAX_PAGE_SIZE, Math.max(1, rawLimit))
        : PAGE_SIZE;
      const pages = Math.max(1, Math.ceil(total / limit));
      const rawPage = Number.parseInt(url.searchParams.get('page') || '', 10);
      const page = Math.min(Math.max(1, Number.isFinite(rawPage) ? rawPage : 1), pages);
      const start = (page - 1) * limit;
      sendJson(res, 200, {
        ok: true,
        value: {
          items: index.items.slice(start, start + limit),
          total,
          page,
          pages,
          limit,
        },
      });
      return;
    }

    if (endpoint === 'file' && req.method === 'GET') {
      await serveImage(
        res,
        String(url.searchParams.get('result') || ''),
        String(url.searchParams.get('name') || ''),
      );
      return;
    }

    if (endpoint === 'delete' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const value = await removeResult(payload && payload.id);
      sendJson(res, 200, { ok: true, value });
      return;
    }

    if (endpoint === 'reveal' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const value = await revealResult(payload && payload.id, payload && payload.name);
      sendJson(res, 200, { ok: true, value });
      return;
    }

    if (endpoint === 'reveal-path' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const value = await revealPath(payload && payload.path);
      sendJson(res, 200, { ok: true, value });
      return;
    }

    if (endpoint === 'schedule' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const schedule = hostContext && (typeof hostContext.get === 'function' ? hostContext.get('schedule') : hostContext.schedule);
      if (!schedule || typeof schedule.create !== 'function') throw fail('unavailable', '定时服务不可用。', 503);
      const title = String((payload && payload.title) || '').trim();
      const prompt = String((payload && payload.prompt) || '').trim();
      const timing = payload && payload.timing;
      if (!title || !prompt || !timing || typeof timing !== 'object') {
        throw fail('invalid-schedule', '定时任务缺少标题、提示词或时间。', 400);
      }
      const wd = hostContext && (typeof hostContext.get === 'function' ? hostContext.get('workingDirectory') : hostContext.workingDirectory);
      const available = (await scanTasks()).tasks;
      const cwdCounts = new Map();
      for (const task of available) {
        if (!task.cwd) continue;
        cwdCounts.set(task.cwd, (cwdCounts.get(task.cwd) || 0) + 1);
      }
      const preferred = [...cwdCounts.entries()]
        .sort((a, b) => b[1] - a[1])[0];
      const recent = available
        .slice()
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .find((task) => task.cwd);
      const cwd = String((payload && payload.cwd) || '').trim()
        || (preferred && preferred[0])
        || (recent && recent.cwd)
        || (wd && wd.defaultDirectory)
        || process.cwd();
      const entry = await schedule.create({
        title: title.slice(0, 120),
        prompt,
        timing,
        target: { kind: 'new', create: { cwd } },
      });
      sendJson(res, 200, { ok: true, value: entry });
      return;
    }

    if (endpoint === 'storm' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const schedule = hostContext && (typeof hostContext.get === 'function' ? hostContext.get('schedule') : hostContext.schedule);
      if (!schedule || typeof schedule.create !== 'function') throw fail('unavailable', '定时服务不可用。', 503);
      const topic = String((payload && payload.topic) || '').trim().slice(0, 120);
      if (!topic) throw fail('invalid-topic', '请输入要风暴的话题。', 400);
      const available = (await scanTasks()).tasks;
      const cwdCounts = new Map();
      for (const task of available) {
        if (!task.cwd) continue;
        cwdCounts.set(task.cwd, (cwdCounts.get(task.cwd) || 0) + 1);
      }
      const preferred = [...cwdCounts.entries()].sort((a, b) => b[1] - a[1])[0];
      const wd = hostContext && (typeof hostContext.get === 'function' ? hostContext.get('workingDirectory') : hostContext.workingDirectory);
      const cwd = (preferred && preferred[0]) || (wd && wd.defaultDirectory) || process.cwd();
      const prompt = [
        '你是「灵感风暴」的研究员和创意总监。围绕主题「' + topic + '」完成一次完整风暴，不要停在计划。',
        '',
        '【研究要求】',
        '1. 用 web_search 至少 6 组不同角度的查询，找最近 48 小时内的新闻、评论、研究报告或访谈。',
        '2. 至少收集 20 个不同来源的有效链接，记录标题、来源、发布时间和 URL；时间不明就明确标注。',
        '3. 对核心链接用 web_fetch 读取正文，不要只看标题；每条链接都要写出「这篇文章到底说了什么」的通俗摘要。',
        '4. 若 48 小时内不足 20 条，继续用不同关键词补足，并明确区分“48 小时内”和“背景材料”。',
        '5. 不要编造链接、数据、引语；无法验证的内容必须标注。',
        '',
        '【表达标准：必须通俗】',
        '1. 所有主旨和观点都要让没有背景知识的读者看懂，不靠上下文。',
        '2. 少用“底层逻辑、范式、重构、时代、本质、赋能”这类大词；如果必须用，下一句立刻用大白话解释。',
        '3. 每条观点要有具体对象、具体动作、具体后果，最好带一个生活化例子或一个数字。',
        '4. 不写“看似深刻但不知道在说什么”的句子；写完自检：一个普通读者能否只读这一条就明白。',
        '',
        '【创作要求】',
        '1. 先按链接归纳 8–12 条事实和观点，每条用一句大白话 + 一条依据。',
        '2. 再头脑风暴：寻找主流叙事之外的解释、被忽略的成本、反直觉的因果、跨领域类比。',
        '3. 最终写出至少 5 条独立、反套路、有启发性的观点。每条固定结构：',
        '   - 一句大白话标题（不超过 18 个字）',
        '   - 80–150 字解释，说清楚“谁、做了什么、为什么会这样、对我们有什么影响”',
        '   - 一个具体例子或数字',
        '   - 与主流说法不同的地方，以及需要验证的部分',
        '4. 推文：所有内容完成后，围绕这个话题写一段 300–500 个中文字符的微博/推文。',
        '   - 像真人说话，可以第一人称、可以有情绪，但不要装深沉',
        '   - 用 2–3 个事实 + 1–2 条你自己的判断',
        '   - 一段到三段短句，不要小标题、不要条目编号、不要 Markdown',
        '   - 结尾可以留一个问题，但不要喊口号',
        '5. 长文：推文之后，围绕同一个话题再写一篇 1000–1500 字的科技评论文章。',
        '   - 主题围绕用户输入的话题，结合搜到的内容和数据，不要写成新闻汇总',
        '   - 要有独立观点和观察角度，但个人视角只体现在判断、取舍和反问上，不写个人经历',
        '   - 禁止写个人故事：不要用“我曾经”“我有一个朋友”“几年前我”开头，不要结尾回到自己的故事',
        '   - 开头直接给一个反常识的观察、一个冲突事实或一个具体问题，不要用叙事引入',
        '   - 中间按“现象 → 机制 → 影响 → 反方 → 判断”展开，用 2–3 个搜到的事实支撑',
        '   - 结尾给明确判断，或留一个仍未被回答的问题；不要煽情、不要回到个人经历',
        '   - 高中生能读懂：解释术语、短句、少用抽象名词，不堆概念',
        '   - 结构：一个标题 + 4–6 段自然段，不用小标题和编号列表',
        '',
        '【交付物】',
        '用单文件 HTML 做成一个漂亮的「灵感风暴」专题页，模块化展示：',
        '封面、48 小时信号地图、20+ 链接清单（每条带通俗摘要）、观点卡片、5 条启发、推文成稿、1000–1500 字长文、反方与风险、行动启发。',
        '推文模块要显示完整 300–500 字，并提供一键复制按钮；长文模块放在推文下面，显示标题和全文。',
        '要求：高级编辑设计、留白克制、响应式、内联 CSS/JS，不依赖外部 CDN；链接可点击；观点之间视觉上完全独立。',
        '把 HTML 保存到当前工作区根目录，文件名用「灵感风暴-<主题短名>-<YYYYMMDD-HHmm>.html」。',
        '保存后调用 publish_result 工具登记：skill 用 redpage，title 写「灵感风暴 · ' + topic + '」，style 写「灵感风暴」，files 传这个 HTML 的绝对路径。',
      ].join('\n');
      const entry = await schedule.create({
        title: '灵感风暴 · ' + topic,
        prompt,
        timing: { kind: 'after', after_seconds: 2 },
        target: { kind: 'new', create: { cwd } },
      });
      sendJson(res, 200, { ok: true, value: entry });
      return;
    }

    if (endpoint === 'schedule-delete' && req.method === 'POST') {
      const payload = await readJsonBody(req);
      const schedule = hostContext && (typeof hostContext.get === 'function' ? hostContext.get('schedule') : hostContext.schedule);
      if (!schedule || typeof schedule.edit !== 'function') throw fail('unavailable', '定时服务不可用。', 503);
      const id = String((payload && payload.id) || '').trim();
      if (id) {
        const value = await schedule.edit({ id, action: 'delete' });
        sendJson(res, 200, { ok: true, value });
        return;
      }
      const title = String((payload && payload.title) || '').trim();
      const cwd = String((payload && payload.cwd) || '').trim();
      if (!title) throw fail('invalid-schedule', '缺少定时任务 ID 或标题。', 400);
      const catalog = typeof schedule.catalog === 'function' ? await schedule.catalog() : [];
      const matches = catalog.filter((entry) =>
        entry
        && entry.status === 'active'
        && String(entry.title || '').trim() === title
        && (!cwd || (entry.target && entry.target.create && entry.target.create.cwd === cwd)),
      );
      for (const entry of matches) await schedule.edit({ id: entry.id, action: 'delete' });
      sendJson(res, 200, { ok: true, value: { deleted: matches.length } });
      return;
    }

    throw fail('not-found', '接口不存在。', 404);
  } catch (error) {
    sendError(res, error);
  }
}

// ---------------------------------------------------------------- plugin

function defineTool() {
  return {
    name: 'publish_result',
    description:
      '把刚生成好的产物登记到「创作工坊」的成果库：复制文件、生成缩略图，全部保留。' +
      '「创作工坊」内置的技能在产物完成后调用一次，只登记最终产物，不登记中间文件。',
    parameters: {
      type: 'object',
      properties: {
        skill: { type: 'string', enum: SKILL_IDS, description: '生成该结果的技能 id。' },
        title: { type: 'string', description: `结果标题，尽量短（最多 ${MAX_TITLE} 字）。` },
        summary: { type: 'string', description: '一句话说明结果内容（可选）。' },
        style: {
          type: 'string',
          description: '风格或变体，例如墨图 / 活力图 / 赤图 / 杂志图（可选）。',
        },
        files: {
          type: 'array',
          items: { type: 'string' },
          description: `最终产物的绝对路径，1–${MAX_FILES} 个。支持 PNG / JPG / WebP / GIF / PPTX / HTML / PDF / MP4 / SRT。`,
        },
      },
      required: ['skill', 'title', 'files'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: true,
        properties: {
          ok: { type: 'boolean' },
          text: { type: 'string' },
        },
      },
      render: (args, value) => {
        const text =
          value && typeof value === 'object' && typeof value.text === 'string'
            ? value.text
            : JSON.stringify(value, null, 2);
        return [{ type: 'text', text }];
      },
    },
    execute: async (args) => {
      const input = args && typeof args === 'object' ? args : {};
      try {
        const result = await publish(input);
        return {
          ok: true,
          id: result.id,
          total: result.total,
          text:
            `已登记「${result.title}」，共 ${result.count} 个文件。` +
            `成果库现有 ${result.total} 条，可在侧边栏「创作工坊」的「成果」页查看。`,
        };
      } catch (error) {
        return {
          ok: false,
          text: `登记失败：${error && error.message ? error.message : '未知错误'}`,
        };
      }
    },
    isConcurrencySafe: () => false,
  };
}

export function apply(ctx) {
  hostContext = ctx;
  setTimeout(() => void backfillHtmlThumbs().catch(() => {}), 5000);
  // DSH may activate this bundle before the web server and tools services bind
  // (the 0.2.2 desktop build does). Waiting through ctx.inject keeps both
  // registrations lazy instead of silently skipping them when ctx.get misses.
  const waitFor = (names, install) => {
    if (typeof ctx.inject === 'function') {
      ctx.inject(names, (scope) => install(scope));
      return;
    }
    install(ctx);
  };

  waitFor(['webServer'], (scope) => {
    const webServer = typeof scope.get === 'function' ? scope.get('webServer') : scope.webServer;
    if (!webServer || typeof webServer.register !== 'function') return;
    scope.effect(
      () =>
        webServer.register({
          kind: 'prefix',
          path: API_PREFIX,
          handler: (req, res) => void handleRequest(req, res),
        }),
      'loonggg-skills: results api',
    );
  });

  waitFor(['tools'], (scope) => {
    const tools = typeof scope.get === 'function' ? scope.get('tools') : scope.tools;
    if (!tools || typeof tools.register !== 'function') return;
    scope.effect(() => tools.register(defineTool()), 'loonggg-skills: publish_result tool');
  });
}