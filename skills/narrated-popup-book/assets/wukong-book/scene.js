// scene.js — 《孙悟空拜师学艺》: a pop-up book lying open on a linen tablecloth, 13 spreads; each spread is a printed
// page (the text on the left, the scene on the right) whose pop-ups rise from their fold lines as the page opens, and
// the book is read by turning its leaves about the gutter. harness.js (as shipped) is the renderer, light, lens and
// clock; book.js is the physical book; spreads.js lays out every spread; art.js / figures.js cut and print its pieces.
//
// PAPER SPEC (references/SKILL.md section 3)
// BRIEF      a storybook for 3-6 year olds: Sun Wukong leaves the Flower-Fruit Mountain, finds a master, learns, turns
//            into a pine, is expelled and goes home. Coherent, rich, many pictures, strong visuals. No references given.
// SUBJECT    a Chinese pop-up book (立体书) in the manner of a hand-made paper theatre: cream card, vermilion and gold
//            accents, painted peaches and pines; the reader looks into each spread as the leaf settles.
// STOCK      cardstock 1.5 mm for the pages (0.07 units), 1.2 mm for the pieces (0.045), board covers 3 mm, linen table
// PALETTE    palette.js: page cream #f9f2e1 / #f0e6cf, ink #3a2616, vermilion #b5432c, moss #95a655, leaf #8ca050,
//            peach #f1aa68, blossom #f6bcb8, water #7fb9ba, stone #aab0a6, fur #e3aa4e, robe #a3b7cb, gold #e6b04a,
//            table #d6d3bd (pale, muted); the grade warms them, so the sky and water are written a step bluer.
// LIGHT      day: key #ffdcb2 from upper left (-0.8, 0.95, 0.55), fill 1/4, shadow amber #a0602c. Golden hour (the
//            sad evening, the sea crossing): key lower and warmer, lilac fill, amber leak. Night (the third watch): a
//            cool moon key, navy shadows, lanterns and glowing panes as practicals.
// LENS       fov 26, pitch 50, dist 80, target the middle of the spread; sharp band 0.34 of the frame over the text panel and the hero's
//            scene, blur to 16 px toward the camera only (farGain 0: the far rows, the backdrop and the sky stay sharp; a reader
//            reads a soft backdrop as a defect); the near edge of the book and its block overlap the bottom edge.
// FORMAT     1920x1080 frames (the view is authored for 16:9); an interactive page in the browser.
// GROUND     the table: a pale sage-grey linen with watercolour blotches and a fine weave, running past every edge.
// LAYOUT     the book 50 x 25 on the table, the gutter in the middle; per page a text panel (left, near) and a scene
//            (right): ground printed on the page, hill sails stepping back, a mountain backdrop at the far edge folding
//            forward, trees and figures standing between, sky things on stalks, the hero 3.4 high on the right page.
// MOTION     leaves turn about the gutter (1.45 s folding, 1.3 s turning, 0.3 s settling); pop-ups rise nearest first
//            with the spring (0.5 s stagger over the depth) and fall the reverse; trees sway in the wind.
// LIFE       peach petals and birds by day, mist at the falls and the immortal's mountain, motes in the cave hall,
//            fireflies at the third watch, spray at the sea.
// TYPES      cards (hills, waves, figures' parts), crosses (trees, lanterns, the stone egg halves), a prism (jars), a
//            platform with a level deck (the bed), a folded card (the cave gate), the printed page; the leaf as hinge.
// SOUND      a read-aloud voice on every spread (narrate.mjs: MiniMax's speech model → audio/), started once the spread has
//            settled; the book turns by itself when the page has been read. No other sound.
// BANNED     the tells of look.md section 12; no sky or horizon beyond the table, no gloss, no scaled or fading paper.
// QA         every spread at 1920x1080 after its rise (capture.py overview), mid-rise, the key alone (?diag=key), the
//            night and golden spreads in their moods, a close test frame of the hero; measure.py storybook profile.
import * as THREE from 'three';
import { PAPER_LIGHT } from 'papercraft/lib/paperkit-3d.js';
import { windSway } from 'papercraft/lib/paper-motion.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness } from './harness.js';
import { C } from './palette.js';
import { STORY, BOOK_TITLE, BOOK_SUBTITLE } from './story.js';
import { createBook } from './book.js';
import { layout, LIFE_OF, pagePrint } from './spreads.js';

const Q = new URLSearchParams(location.search);
const START = Math.min(STORY.length - 1, Math.max(0, Number(Q.get('page')) || 0));
const FORCED_MOOD = Q.get('mood');
const AUTO_TURN = Q.has('turn');
const CAPTURE = Q.has('capture');   // clean frames: no tabs, no folio, no hint; the narration runs on the clock, silent
if (CAPTURE) document.body.classList.add('capture');
const HERO_H = 3.4, KEY_DIST = 120;

const POST_BASE = { exposure: 0.78, tint: [1.015, 1.0, 0.99], saturation: 0.98, contrast: 1.22, haze: '#d8bf8e', hazeStart: 60, hazeEnd: 150, hazeAmount: 0.12,
  vignette: 0.05, vignetteColor: '#2a170b', shadowTint: '#3a200c', shadowLift: 0.02 };
const MOODS = {
  day: { key: '#ffdcb2', ki: 3.0, dir: [-0.8, 0.95, 0.55], fill: '#f2dcc2', fi: 0.8, sky: '#fff0da', skyG: '#b39a78', si: 0.42, leak: '#a0602c', wrap: 0.3, lamp: 0, glow: 0.35, post: {} },
  golden: { key: '#ffd2a0', ki: 3.1, dir: [-0.85, 0.4, 0.5], fill: '#c6c8e2', fi: 1.0, sky: '#ffeccc', skyG: '#8a7a70', si: 0.4, leak: '#8f5034', wrap: 0.34, lamp: 1.8, glow: 1.0,
    post: { exposure: 0.86, tint: [1.015, 1.0, 0.99], saturation: 0.92, haze: '#e6c08a', shadowTint: '#4a2416' } },
  night: { key: '#c8d6ff', ki: 1.5, dir: [-0.6, 0.9, 0.3], fill: '#7890d0', fi: 0.7, sky: '#3a56b0', skyG: '#22243a', si: 0.8, leak: '#26368a', wrap: 0.42, lamp: 6, glow: 1.4,
    post: { exposure: 0.95, tint: [0.98, 0.98, 1.03], saturation: 1.1, haze: '#0e1a44', hazeStart: 40, hazeEnd: 130, hazeAmount: 0.25, vignette: 0.12, vignetteColor: '#0a0c24', shadowTint: '#141c48', shadowLift: 0.04 } },
};
for (const m of Object.values(MOODS)) m.post = { ...POST_BASE, ...m.post };

const H = createHarness({
  ground: C.table, bounds: { x0: -60, x1: 60, z0: -56, z1: 36 },
  view: { pitch: 50, dist: 80, target: [0, 6.5, -3] }, testView: { dist: 30, target: [10.5, 2.2, -1] },
  heroHeight: HERO_H, moods: MOODS, mood: 'day', focus: [10, 1.5, 2.0], stock: C.pageA,
  light: { shadowExtent: 48, distance: KEY_DIST, mapSize: 4096 },
  lens: { ...POST_BASE, focusBand: 0.34, ramp: 0.3, maxBlur: 18, farGain: 0 },   // farGain 0: nothing farther than the hero blurs
});
const { flags } = H;

// ---- the table: pale linen under the book, printed past every edge ------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd, washes }) => {
  washes(['#d9dbcd', '#d0d3c6', '#e0e1d5', '#d6d9cb']);
  const { x0, x1, z0, z1 } = H.bounds;
  g.strokeStyle = 'rgba(96,92,76,0.075)'; g.lineWidth = 0.028 * ppu;
  for (let x = x0, i = 0; x < x1; x += 0.26, i++) { g.beginPath(); g.moveTo(X(x), Z(z0)); g.lineTo(X(x + (i % 2) * 0.02), Z(z1)); g.stroke(); }
  for (let z = z0, i = 0; z < z1; z += 0.26, i++) { g.beginPath(); g.moveTo(X(x0), Z(z)); g.lineTo(X(x1), Z(z + (i % 2) * 0.02)); g.stroke(); }
  g.fillStyle = 'rgba(255,250,236,0.05)';
  for (let i = 0; i < 2400; i++) { g.fillRect(X(x0 + rnd() * (x1 - x0)), Z(z0 + rnd() * (z1 - z0)), 0.05 * ppu, 0.05 * ppu); }
});

// ---- the book --------------------------------------------------------------------------------------------------------------
const book = createBook(H, { pagePrint });
const ensure = (k) => (STORY[k].layout ??= [...layout(k, { paper: H.paper })]);
function buildNow(k) { ensure(k); const it = book.build(k); while (!it.next().done); }
buildNow(START);
// the harness wants a hero handle before it starts: the first spread's Wukong when it has one (the cover has not: he is
// still a stone), else an empty stand-in at the gutter
const heroOf = (k) => book.face(k, 'R').list.find((h) => h.name === 'hero');
const standIn = new THREE.Group(); standIn.add(new THREE.Group()); H.scene.add(standIn);
H.setHero(heroOf(START) ?? { group: standIn, pivot: standIn.children[0] });

// ---- the living world (one kind of each; a spread shows the ones it names) --------------------------------------------------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: HERO_H, seed: 41, wind: [0.94, 0.34], box: { w: 17, d: 12, h: 6 } });
const LIFE = {
  petals: life.fallers({ count: 26, cut: 'petal', colors: [C.blossom, '#f6d0c8', '#f9e0d8'], size: [0.15, 0.23], land: 6, ground: 1.0 }),
  birds: life.flock({ size: 5, every: 12, height: 3.8, span: 44, colors: ['#f6f1e6', '#e9e2d4', '#d8c8b0'] }),
  mist: life.mist({ count: 6, size: [4, 6], y: 0.9, alpha: 0.12, color: '#f1f0e6' }),
  motes: life.motes({ count: 30, colors: ['#f1dfb6'], size: [0.04, 0.07], height: [0.3, 2.5] }),
  fireflies: life.motes({ count: 22, glow: 1, colors: ['#ffe9a0'], size: [0.07, 0.11], height: [0.4, 2.6], speed: [0.15, 0.35] }),
  spray: life.fallers({ count: 20, cut: 'disc', colors: ['#f6f2e0', '#ffffff'], size: [0.07, 0.13], land: 1, ground: 1.0 }),
};
function showLife(k) { const on = LIFE_OF[STORY[k].key]; for (const [n, kind] of Object.entries(LIFE)) kind.day = kind.night = on.includes(n) ? 1 : 0; }

// ---- light by mood: the spread's own (day, golden hour, night), ?mood= forces one -----------------------------------------
let lights = null, glowK = 0.35, lampBase = 0;
const lampPool = Array.from({ length: 8 }, () => { const l = new THREE.PointLight('#ffb070', 0, 9, 1.0); l.visible = false; H.scene.add(l); return l; });
const moodOf = (k) => MOODS[FORCED_MOOD ?? STORY[k].mood] ?? MOODS.day;
function applyMood(k) {
  const M = moodOf(k);
  if (!lights) { const L = H.scene.children.filter((o) => o.isDirectionalLight || o.isHemisphereLight); lights = { key: L.find((o) => o.castShadow), fill: L.find((o) => !o.castShadow), sky: L.find((o) => o.isHemisphereLight) }; }
  lampBase = M.lamp;
  lights.key.color.set(M.key); lights.key.intensity = M.ki; lights.fill.color.set(M.fill); lights.fill.intensity = M.fi;
  lights.sky.color.set(M.sky); lights.sky.groundColor.set(M.skyG); lights.sky.intensity = M.si;
  lights.key.position.copy(lights.key.target.position).addScaledVector(new THREE.Vector3(...M.dir).normalize(), KEY_DIST);
  PAPER_LIGHT.leak.value.set(M.leak); PAPER_LIGHT.wrap.value = M.wrap;
  if (H.flags.DIAG === 'key') { lights.fill.intensity = 0; lights.sky.intensity = 0; PAPER_LIGHT.leak.value.set('#000000'); }   // ?diag=key: the key alone, in every mood
  glowK = M.glow; for (const g of book.glowers) g.traverse((o) => o.userData.setGlow?.(glowK));
  Object.assign(window.__papercraft.post.o, M.post); window.__papercraft.post.apply();
  placeLamps(k);
}
/** The practical lights (lanterns, lamp niches, the lit cave mouth) of the open spread: a fixed pool of point lights. */
function placeLamps(k) {
  const spots = [];
  H.scene.updateMatrixWorld(true);
  for (const side of ['L', 'R']) for (const h of book.face(k, side).list) {
    const list = h.lamp ? (Array.isArray(h.lamp) ? h.lamp : [h.lamp]) : [];
    for (const l of list) spots.push({ p: new THREE.Vector3(h.x + (l.dx || 0), l.y, h.z - 0.6).applyMatrix4(h.group.parent.matrixWorld), k: l.k, dist: l.dist });
  }
  lampPool.forEach((l, i) => { const s = spots[i]; l.visible = !!s; if (!s) return; l.position.copy(s.p); l.distance = s.dist; l.intensity = lampBase * s.k; });
}

// ---- the narration: one recorded voice per spread (audio/manifest.json, made by narrate.mjs). It starts once the spread
// has settled and, when it has read the page, the book turns by itself. A browser lets audio play only after a click, so
// the first click anywhere (the 听故事 tab) arms it; ?mute starts silent. In a capture nothing plays: the same timeline
// runs on the harness clock from the recorded lengths and the start times are logged for export_video.py.
const VOICE = { manifest: null, tracks: [], on: !Q.has('mute'), armed: false, k: -1, fresh: true, startT: 0, endT: 0, log: [], done: false, timer: 0 };
const VOICE_INTRO = 3.2, VOICE_DELAY = 1.2, VOICE_PAUSE = 0.8, VOICE_HOLD = 4;   // first spread at load / after a turn: the voice starts; after the voice: the turn; after the last: the end
let nowT = 0, turnAt = null, quietUntil = 2.6;   // quietUntil: no background printing on the harness clock before this time (a print stalls the frame, and the clock,
                                                 // which never regains the time, would make the turn that follows come late)
const voiceTab = () => { const el = document.getElementById('voice'); if (el) el.textContent = VOICE.on ? '旁白：开' : '旁白：关'; };
const playVoice = (k) => { const a = VOICE.tracks[k]; if (!a) return; a.currentTime = 0; a.play().catch(() => {}); };
function startVoice(k) {
  const delay = VOICE.fresh ? VOICE_INTRO : VOICE_DELAY; VOICE.fresh = false;
  VOICE.k = k; turnAt = null; clearTimeout(VOICE.timer);
  const s = VOICE.on ? VOICE.manifest?.spreads.find((e) => e.n === k + 1) : null;
  if (!s) return;   // the narration is off, or a spread without a recording: it is only looked at
  VOICE.endT = nowT + delay + s.seconds; shot(k, delay + s.seconds);
  if (CAPTURE) {   // the silent timeline of the export: the voice's start on the harness clock, the turn after its length
    VOICE.startT = nowT + delay;
    VOICE.log = VOICE.log.filter((e) => e.k !== k).concat([{ k, startT: VOICE.startT, seconds: s.seconds }]);
    turnAt = VOICE.endT + VOICE_PAUSE; return;
  }
  VOICE.timer = setTimeout(() => { if (VOICE.armed && VOICE.on && VOICE.k === k && !book.anim) playVoice(k); }, delay * 1000);
}
function stopVoice() { clearTimeout(VOICE.timer); turnAt = null; quietUntil = 0; for (const a of VOICE.tracks) a.pause(); }
function arm(e) {   // the reader's first click or key: audio may play now; the current page is read from its start (a turn that
                  // follows at once cancels it in go()); under the page and voice tabs nothing starts
  if (VOICE.armed) return; VOICE.armed = true; document.body.classList.add('armed');   // follows at once cancels it in go())
  if (e?.type === 'click' && e.target instanceof Element && e.target.closest('#prev, #next, #voice')) return;
  clearTimeout(VOICE.timer); VOICE.timer = setTimeout(() => { if (VOICE.on && VOICE.k === book.cur && !book.anim) playVoice(book.cur); }, 0);
}
fetch('audio/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m) => {
  if (!m) return;
  VOICE.manifest = m;
  VOICE.tracks = [];
  for (const s of m.spreads) { const a = new Audio(`audio/${s.file}`); a.preload = CAPTURE ? 'none' : 'auto';   // indexed by spread
    a.addEventListener('ended', () => { if (VOICE.on && VOICE.k === s.n - 1) { VOICE.endT = nowT; turnAt = nowT + VOICE_PAUSE; quietUntil = Infinity; } }); VOICE.tracks[s.n - 1] = a; }   // read to the end: nothing prints until the turn is over
  document.body.classList.add('voiced'); voiceTab(); startVoice(book.cur);
}).catch(() => {});

// ---- the camera and the cards: one slow move per spread while it is read (a shot: a push-in, a pan, a slight pull-back, by
// turn) that eases back to the overview while the page folds; the book's title over the opening and 完 over the end. All on
// the harness clock, so the page and the export show the same film. ?still: a fixed camera and no cards.
const STILL = Q.has('still');
if (STILL) document.body.classList.add('still');
const VIEW0 = { dist: H.view.dist, x: H.target.x };
const SHOT = { from: VIEW0, to: null, t0: 0, t1: 0, back: null };
let titleOn = true;
const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const setView = (a, b, u) => { H.view.dist = a.dist + (b.dist - a.dist) * u; H.target.set(a.x + (b.x - a.x) * u, H.target.y, H.target.z); };
function shot(k, dur) {   // begins 0.6 s after the spread has settled and lasts about the reading
  const kind = k % 3;
  SHOT.from = { ...VIEW0 };
  SHOT.to = { dist: VIEW0.dist * (kind === 2 ? 1.03 : 0.94), x: VIEW0.x + (kind === 1 ? 2 : kind === 2 ? -2 : 0) };
  SHOT.t0 = nowT + 0.6; SHOT.t1 = SHOT.t0 + Math.max(6, dur); SHOT.back = null;
}
function cameraTick() {
  if (STILL) return;
  if (SHOT.back) { const u = ease((nowT - SHOT.back.t0) / SHOT.back.dur); setView(SHOT.back.from, VIEW0, u); if (u >= 1) SHOT.back = null; return; }
  if (SHOT.to) setView(SHOT.from, SHOT.to, ease((nowT - SHOT.t0) / (SHOT.t1 - SHOT.t0)));
}
const card = (id, o) => { const el = document.getElementById(id); if (el) { el.style.opacity = o; el.style.pointerEvents = o > 0.5 ? 'auto' : 'none'; } };
function cardsTick() {
  if (STILL) return;
  card('title', titleOn ? Math.min(ease((nowT - 0.3) / 0.7), 1 - ease((nowT - VOICE_INTRO + 0.3) / 0.6)) : 0);
  card('end', VOICE.endT && VOICE.k === STORY.length - 1 && nowT >= VOICE.endT ? ease((nowT - VOICE.endT) / 0.8) : 0);
}
document.getElementById('title-t')?.replaceChildren(BOOK_TITLE);
document.getElementById('title-s')?.replaceChildren(BOOK_SUBTITLE);
document.getElementById('again')?.addEventListener('click', () => window.__papercraft.restart());

// ---- reading: open a spread (its light and life), turn its leaf, build the next ones while it is open ----------------------
let turning = false, lastTurn = -99;
function opened(k) { applyMood(k); showLife(k); ui(k); startVoice(k); }
function go(to) {
  if (book.anim || to === book.cur || to < 0 || to >= STORY.length) return;
  if (!book.isBuilt(to)) buildNow(to);
  titleOn = false; VOICE.endT = 0;
  if (!STILL && SHOT.to) SHOT.back = { t0: nowT, from: { dist: H.view.dist, x: H.target.x }, dur: 1.5 };   // the overview again while the page folds
  stopVoice(); turning = true; book.turn(to);
}
let gen = null;
function pump() {
  for (;;) {
    if (!gen) {
      const k = [book.cur, book.cur + 1, book.cur - 1, ...STORY.keys()].find((k) => k >= 0 && k < STORY.length && !book.isBuilt(k));
      if (k == null) return;
      ensure(k); gen = book.build(k);
    }
    if (gen.next().done) { gen = null; continue; }   // one piece per step: the page never stalls
    return;
  }
}
function ui(k) { const el = document.getElementById('folio'); if (el) el.textContent = `${STORY[k].n} / ${STORY.length}`; }

H.onStep((t, dt) => {
  nowT = t;
  book.tick(dt); book.tock(dt);
  for (const h of book.hinges) { h.update(dt); h.sway = h.swayAmp ? windSway(t, h.x, h.z, { amp: 1.4 * h.swayAmp, heroHeight: HERO_H }) : 0; }
  life.update(dt, H.target);
  if (!book.anim && t >= quietUntil) pump();   // never while a leaf turns or its pieces rise: a print would make them jump
  if (turning && !book.anim) { turning = false; opened(book.cur); quietUntil = t + 1.5; }
  if (AUTO_TURN && !book.anim && t - lastTurn > 7.5 && book.cur < STORY.length - 1) { lastTurn = t; go(book.cur + 1); }
  cameraTick(); cardsTick();
  if (turnAt != null && t >= turnAt && !book.anim) { turnAt = null; const e = VOICE.log.find((e) => e.k === book.cur); if (e) e.turnT = t; go(book.cur + 1); quietUntil = t + 1.5; }   // the page has been read: turn it
  if (CAPTURE && VOICE.k === STORY.length - 1 && turnAt == null && VOICE.endT && t >= VOICE.endT + VOICE_HOLD) VOICE.done = true;   // the export's last frame
});
H.onRestart(() => { book.flat(); book.show(START); book.rise(START); turning = false; lastTurn = -99; gen = null; life.reset(H.target); stopVoice(); quietUntil = 2.6; VOICE.fresh = true; VOICE.endT = 0; SHOT.to = null; SHOT.back = null; titleOn = true; nowT = 0; opened(START); });

book.flat(); book.show(START); book.rise(START);
H.start();
opened(START);
for (const g of book.glowers) g.traverse((o) => o.userData.setGlow?.(glowK));

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') go(book.cur + 1);
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(book.cur - 1);
});
addEventListener('click', arm, true); addEventListener('keydown', arm, true);
for (const [id, dir] of [['next', 1], ['prev', -1]]) document.getElementById(id)?.addEventListener('click', () => go(book.cur + dir));
document.getElementById('voice')?.addEventListener('click', () => {   // the narration on or off; on again reads the current page from its start
  VOICE.on = !VOICE.on; voiceTab(); if (!VOICE.on) { stopVoice(); return; }
  clearTimeout(VOICE.timer); if (!book.anim) playVoice(book.cur);
});

window.__book = { book, go, opened, story: STORY, applyMood, showLife, life: LIFE, start: START, paper: H.paper, voice: VOICE };
