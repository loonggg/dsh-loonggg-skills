// main.js — skeleton for a ganhuo-video film.
//
// What is already done here: the clock, the camera, captions (one at a time), the world tag, the
// transition wipe, and the sound-event export. What you write: `chars.js` (your cast), `worlds.js`
// (one background per world) and the shots in this file — every shot places its beats on anchors.
//
// Never hand-time a beat. `A('03','n75')` is the moment the narration says that phrase; the timeline
// builder measured it. That is what keeps picture and voice together after any rewrite of the copy.
import { clamp, lerp, seg, ss, eo, ei, back, hash, TAU } from '/core/lib.js';
import * as T from './toon.js';
import { W as _W, H as _H, INK, init, frame, g, push, pop, translate, rotate, scale, shape, fillOnly, stroke, ell, arc, rr, rect, spline, dot, text, screenRect, reset } from './toon.js';
import * as Wd from './worlds.js';
import { CAST } from './chars.js';

init(document.getElementById('c'));
const TL = await (await fetch('timeline.json')).json();
const C = {}; TL.chapters.forEach(c => C[c.id] = c);
const A = (id, n) => (TL.anchors[id] || {})[n] ?? C[id].t0 + 2;
const DUR = TL.dur;
const q = t => Math.floor(t * 12 + 1e-6) / 12;          // characters step at 12 fps
const fo = fillOnly;

// ———————————————— camera ————————————————
function cam(cx, cy, z, rot = 0, shake = 0, t = 0) {
  reset(); translate(960, 540);
  if (shake) { const f = Math.floor(t * 24); translate((hash(f) - .5) * shake * 2, (hash(f + 77) - .5) * shake * 2); }
  scale(z); if (rot) rotate(rot); translate(-cx, -cy);
}
function scr(fn) { const m = T.getM(); reset(); fn(); T.setM(m); }
function mini(cx, cy, r, fn) {          // a world seen through a ring
  const m = T.getM();
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
  reset(); translate(cx, cy); scale(r / 620); translate(-960, -520);
  fn();
  g.restore(); T.setM(m);
}
const walk = (t, t0, t1, a, b) => lerp(a, b, ss(seg(t, t0, t1)));
const legs = (tq, on, amp = 20) => on
  ? [[Math.sin(tq * 12) * amp, -Math.max(0, Math.cos(tq * 12)) * 12],
     [-Math.sin(tq * 12) * amp, -Math.max(0, -Math.cos(tq * 12)) * 12]]
  : [[0, 0], [0, 0]];
const blinkAt = (t, list, d = .12) => list.some(b => t >= b && t < b + d);

// a plate that drops in on its word — the workhorse for numbers
function plate(x, y, txt, u, { sub = '', bg = '#ffb648', sh = '#cc8b1e', fg = '#1b1422', w = 250, fs = 72, rot = 0 } = {}) {
  if (u <= .001) return;
  const sc = back(clamp(clamp(u, 0, 1) * 2.2, 0, 1), 1.8);
  push(); translate(x, y - (1 - eo(clamp(u * 1.6, 0, 1))) * 360); rotate(rot); scale(sc);
  shape(rr(-w / 2, -60, w, 120, 12), { fill: bg, lw: 8, shade: () => fo(rect(-w / 2, 24, w, 36), sh, { boil: .3 }) });
  text(txt, 0, sub ? -10 : 4, { font: `800 ${fs}px "Baloo 2"`, fill: fg });
  if (sub) text(sub, 0, 42, { font: '900 24px "Noto Sans SC"', fill: fg });
  pop();
}

// ———————————————— shots ————————————————
// Each shot draws one moment. Keep the beats on anchors, keep faces out of the caption band
// (bottom ~170 px), and give every absurd image a reaction close-up after it.
const SH = {};

SH.title = (t) => {
  cam(960, 560, lerp(1.02, 1.08, seg(t, 0, C['01']?.t0 ?? 6)));
  Wd.main(t, { warm: 1 });
  CAST.k(t, { x: 700, look: [.3, 0] });
  CAST.m(t, { x: 940, nerv: .4, look: [.3, 0] });
  const u = seg(t, C['00'].t0, C['00'].t0 + .3), out = 1 - seg(t, C['00'].t1 - .25, C['00'].t1);
  if (u > 0 && out > 0) {
    const sc = back(clamp(u, 0, 1), 2.0);
    scr(() => {
      translate(960, 190); scale(sc * out, sc * out);
      text(CAST.title ?? '', 0, 0, { font: '900 104px "Noto Sans SC"', fill: '#f7f1e0', outlineW: 14 });
    });
  }
};

SH.wide = (t) => {
  const ch = C['01'];
  cam(960, 560, 1.0);
  Wd.main(t, { warm: 1, lit: .4 });
  CAST.k(t, { x: 700, look: [.2, 0] });
  CAST.m(t, { x: 940, nerv: .5, look: [.2, 0] });
};

SH.reaction = (t) => {
  cam(1080, 470, 1.95);
  Wd.main(t, { warm: 1, lit: .6 });
  CAST.m(t, { x: 1080, nerv: .8, look: [.1, 0], pupil: 4.2, mouth: { o: .15, sm: -.7 } });
};

// ———————————————— shot list ————————————————
// [startTime, shotName, world]. Spans are consecutive: each entry ends where the next begins.
const MK = [
  [0, 'title', 'main'],
  [C['01'].t0, 'wide', 'main'],
  [A('01', 'n1'), 'reaction', 'main'],
];
MK.sort((a, b) => a[0] - b[0]);
const SHOTS = MK.map((m, i) => [m[0], i + 1 < MK.length ? MK[i + 1][0] : DUR, m[1], m[2]]);
const shotAt = t => SHOTS.find(s => t >= s[0] && t < s[1]) || SHOTS[SHOTS.length - 1];
const WIPES = SHOTS.filter((s, i) => i > 0 && s[3] !== SHOTS[i - 1][3]).map(s => [s[0], .24]);

// ———————————————— overlays ————————————————
function wipe(t) {
  for (const [tc, hw] of WIPES) {
    const d = Math.abs(t - tc); if (d > hw) continue;
    const u = 1 - d / hw, R = 1500 * Math.pow(u, .55);
    reset(); screenRect('#ffb648', .18);
    Wd.ring?.(960, 540, R, t, { open: 1 });
  }
}
const TAGS = { main: ['WORLD 00', '主场景', '#ffb648', '#1b1422'] };
function tag(t) {
  const ch = TL.chapters.find(c => t >= c.t0 && t < c.t1);
  if (!ch) return;
  const u = t - ch.t0;
  if (u > ch.t1 - ch.t0 - .3) return;
  const T2 = TAGS[ch.world] || TAGS.main;
  const id = T2[0], desc = T2[1];
  const n = Math.floor(u * 26), s1 = id.slice(0, n), s2 = desc.slice(0, Math.max(0, n - id.length));
  scr(() => {
    translate(64, 56); scale(back(seg(t, ch.t0, ch.t0 + .2), 2.1));
    shape(rr(0, 0, Math.max(300, id.length * 26 + 60), 104, 10), { fill: T2[2], lw: 6 });
    text('▶ ' + s1 + (n < id.length && Math.floor(t * 6) % 2 ? '█' : ''), 20, 36, { font: '400 40px VT323', fill: T2[3], align: 'left' });
    text(s2, 22, 78, { font: '900 26px "Noto Sans SC"', fill: T2[3], align: 'left' });
  });
}
// captions: one at a time (build_timeline.py guarantees the times never overlap)
const SUBS = TL.subs;
function measure(str, font) { g.setTransform(1, 0, 0, 1, 0, 0); g.font = font; return g.measureText(str).width; }
function wrapSub(str) {
  const F1 = '900 50px "Noto Sans SC"';
  if (measure(str, F1) < 1240) return [str];
  const mid = str.length / 2; let best = -1;
  for (let i = 0; i < str.length; i++)
    if ('，。、；：？！'.includes(str[i]) && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  if (best < 0) best = Math.floor(mid);
  return [str.slice(0, best + 1), str.slice(best + 1)];
}
function subs(t) {
  const act = SUBS.filter(s => t >= s.t0 - .02 && t < s.t1).slice(-1);
  if (!act.length) return;
  const s = act[0], lines = wrapSub(s.text), F1 = '900 50px "Noto Sans SC"';
  const tw = Math.max(...lines.map(l => measure(l, F1)));
  const who = '旁白', nw = measure(who, '900 26px "Noto Sans SC"') + 34;
  const x0 = 960 - (nw + 20 + tw) / 2, y0 = 1080 - 84 - (lines.length - 1) * 66;
  const pop_ = back(seg(t, s.t0 - .02, s.t0 + .12), 2);
  scr(() => {
    g.globalAlpha = 1;
    push(); translate(x0 + nw / 2, y0 - 6); scale(pop_); translate(-nw / 2, 0);
    shape(rr(-nw / 2, -22, nw, 44, 14), { fill: '#ffb648', lw: 5 });
    text(who, 0, 2, { font: '900 26px "Noto Sans SC"', fill: INK });
    pop();
    lines.forEach((l, k) => text(l, x0 + nw + 20, y0 + k * 66, { font: F1, fill: '#fff', align: 'left', outlineW: 11 }));
  });
}

function render(t) {
  frame(t);
  screenRect('#000');
  const [, , name, world] = shotAt(t);
  (SH[name] || SH.wide)(t);
  Wd.front?.(t);                      // anything drawn in front of the actors (a desk, a rail)
  wipe(t);
  tag(t);
  subs(t);
}

// ———————————————— sound events ————————————————
function events() {
  const ev = [], add = (type, t, o = {}) => ev.push({ type, t: +t.toFixed(3), ...o });
  for (const c of TL.chapters) add('vo', c.t0, { id: c.id });
  let cur = null;
  for (const [a, b, , w] of SHOTS) {
    if (cur && cur.w === w && Math.abs(cur.b - a) < .01) cur.b = b;
    else { if (cur) add('amb', cur.a, { w: cur.w, d: +(cur.b - cur.a).toFixed(3) }); cur = { a, b, w }; }
  }
  if (cur) add('amb', cur.a, { w: cur.w, d: +(cur.b - cur.a).toFixed(3) });
  for (const [tc] of WIPES) add('portalWhoosh', tc - .18);   // one low swell at each world change
  for (const [ch, name] of (window.CUES || [])) if (A(ch, name)) add('plate', A(ch, name));
  return ev.sort((a, b) => a.t - b.t);
}

window.render = render; window.DUR = DUR; window.EV = events(); window.SUBS = SUBS;
window.TEXTS = () => [];      // captions are read with the voice; report nothing here
for (const f of ['900 50px "Noto Sans SC"', '800 72px "Baloo 2"', '400 40px VT323'])
  await document.fonts.load(f);
render(parseFloat(new URLSearchParams(location.search).get('t') ?? '1.5'));
window.READY = true;
