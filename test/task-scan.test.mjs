// Task-board scanner regression tests.
// Run: node --test test/
// Needs zstd on PATH (used by the scanner itself).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function rec(type, time, data, extra) { return JSON.stringify({ type, time, data, ...(extra || {}) }); }

async function writeSession(home, id, lines) {
  const dir = join(home, 'sessions', '--ws--', id);
  await mkdir(dir, { recursive: true });
  const plain = join(dir, 'session.jsonl');
  await writeFile(plain, lines.join('\n') + '\n');
  const z = join(dir, 'session.v4.jsonl.zstd');
  execFileSync('zstd', ['-q', '-f', plain, '-o', z]);
  await rm(plain);
}

function sessionLines(id, opts) {
  const { createdAt = 1000, origin, parent, userAt = 2000, replies = [], turns = [], todos, deliveries } = opts || {};
  const lines = [JSON.stringify({ type: 'session', version: 4, id, createdAt, cwd: '/tmp/proj', ...(origin ? { origin, parentSession: parent, delegationDepth: 1 } : {}) })];
  if (userAt) lines.push(rec('user/message', userAt, { content: [{ type: 'text', text: '帮我看下这个任务' }] }));
  for (const [t, text] of replies) lines.push(rec('assistant/message', t, { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text }] } }));
  for (const t of turns) lines.push(rec('turn/end', t, { turn: 1, reason: { kind: 'completed' } }));
  if (todos) lines.push(rec('todo/write', 3000, { todos }));
  if (deliveries) lines.push(rec('deliverables/presented', 3001, { files: deliveries }));
  return lines;
}

async function loadRoutes(home) {
  process.env.DSH_HOME = home;
  const mod = await import(pathToFileURL(join(ROOT, 'index.js')).href + '?t=' + Date.now());
  const routes = [];
  mod.apply({
    inject(names, cb) {
      cb({
        get(name) {
          if (name === 'webServer') return { register(route) { routes.push(route); return () => {}; } };
          if (name === 'tools') return { register() { return () => {}; } };
        },
        effect(fn) { return fn(); },
      });
    },
  });
  return routes;
}

function get(routes, url) {
  return new Promise((resolve) => {
    const route = routes[0];
    const req = { method: 'GET', url, headers: { host: '127.0.0.1:1234', origin: 'http://127.0.0.1:1234', 'sec-fetch-site': 'same-origin' } };
    const res = {
      statusCode: 0, headers: {}, body: '',
      setHeader() {}, writeHead(code) { this.statusCode = code; },
      end(chunk) { if (chunk) this.body += chunk; resolve(JSON.parse(this.body)); },
    };
    route.handler(req, res);
  });
}

test('task board excludes archived, subagent and empty sessions, and orders by AI feedback', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-llg-'));
  try {
    await writeSession(home, 'session-a', sessionLines('session-a', { userAt: 1000, replies: [[10000, '我完成了 A']], turns: [10001], deliveries: [{ path: '/tmp/proj/out.md' }] }));
    await writeSession(home, 'session-b', sessionLines('session-b', { userAt: 1000, replies: [[15000, '我完成了 B']], turns: [15001] }));
    await writeSession(home, 'session-c', sessionLines('session-c', { userAt: 1000, replies: [[99999, '归档的 C']], turns: [100000] }));
    await writeSession(home, 'session-d', sessionLines('session-d', { origin: 'subagent', parent: 'session-a', userAt: 1000, replies: [[50000, '子任务']], turns: [50001] }));
    await writeSession(home, 'session-e', [JSON.stringify({ type: 'session', version: 4, id: 'session-e', createdAt: 1000, cwd: '/tmp/proj' })]);
    await writeSession(home, 'session-f', sessionLines('session-f', { userAt: 1000, replies: [[12000, 'F 完成']], turns: [12001], todos: [{ content: '步骤一', status: 'completed' }, { content: '步骤二', status: 'completed' }], deliveries: [{ path: '/tmp/proj/f.png' }] }));
    const g = sessionLines('session-g', { userAt: 1000, replies: [[13000, '处理中']], turns: [13001] });
    g.push(rec('turn/start', 14000, { turn: 2 }));
    await writeSession(home, 'session-g', g);
    await mkdir(join(home, 'storages'), { recursive: true });
    await writeFile(join(home, 'storages', 'workspace.json'), JSON.stringify({ unit: { name: 'workspace', version: 3 }, global: { archivedSessionIds: ['session-c'] }, tables: { workspaces: {} } }));
    const routes = await loadRoutes(home);
    const data = await get(routes, '/loonggg-skills/tasks?refresh=1');
    const tasks = data.value.tasks;
    const ids = tasks.map((t) => t.sessionId);
    assert.equal(data.ok, true);
    assert.ok(!ids.includes('session-c'), 'archived session must be excluded');
    assert.ok(!ids.includes('session-d'), 'subagent session must be excluded');
    assert.ok(!ids.includes('session-e'), 'empty session must be excluded');
    assert.equal(tasks.find((t) => t.sessionId === 'session-a').status, 'review', 'completed work with deliverables waits for acceptance');
    assert.equal(tasks.find((t) => t.sessionId === 'session-f').status, 'review', 'completed todos with deliverables wait for acceptance');
    assert.equal(tasks.find((t) => t.sessionId === 'session-a').feedbackAt, 10000, 'feedbackAt is the last assistant text reply');
    assert.equal(tasks.find((t) => t.sessionId === 'session-g').status, 'doing');
    assert.deepEqual(tasks.filter((t) => t.status === 'done').map((t) => t.sessionId), ['session-b'], 'done without deliverables goes straight to done');
    assert.deepEqual(tasks.filter((t) => t.status === 'review').map((t) => t.sessionId), ['session-f', 'session-a'], 'review group ordered by feedbackAt desc');
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
