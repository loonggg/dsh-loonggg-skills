// film.js — 狐假虎威, a cut-paper film. 1080×1440, 24fps, deterministic: window.frame(t).
import * as P from './paper.js';
import * as A from './art.js';
import * as S from './stage.js';

const { W, H, PAL, rgba, clamp, lerp, smooth, easeInOut, mulberry32, grainFrame, vignette } = P;
const { drawFox, drawTiger, critters } = A;

// ------------------------------------------------------------------ timeline
import DUR from './timings.js';

import { SCENES, TEXT, FILM } from './story.js';


const timeline = [];
{
  let t = 0;
  for (const sc of SCENES) {
    sc.start = t;
    let c = t + sc.lead;
    sc.cues = [];
    for (const id of sc.lines) {
      const d = DUR[id] || 3;
      sc.cues.push({ id, start: c, dur: d });
      c += d + sc.gap;
    }
    sc.end = c - sc.gap + sc.tail;
    sc.dur = sc.end - sc.start;
    t = sc.end;
    timeline.push(sc);
  }
}
export const TOTAL = Math.round(timeline[timeline.length - 1].end * 100) / 100;

function sceneAt(t) {
  for (const sc of timeline) if (t >= sc.start && t < sc.end) return sc;
  return timeline[timeline.length - 1];
}
function currentLine(t) {
  for (const sc of timeline) for (const c of sc.cues) {
    if (t >= c.start - .12 && t <= c.start + c.dur + .42) return c;
  }
  return null;
}
function pulse(t, start, dur, a = 0, b = 1) {
  // a slow in/out envelope
  const u = clamp((t - start) / dur);
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(u * Math.PI);
}

// ------------------------------------------------------------------ the world
let world = null;
function build() {
  world = S.buildWorld();
  // the far sand band belongs to the mid layer, so trees stand on it
  const mid = world.mid;
  const g = mid.c.getContext('2d');
  g.save();
  g.beginPath(); g.moveTo(-80, 742);
  g.bezierCurveTo(500, 726, 900, 758, 1400, 740);
  g.bezierCurveTo(1900, 722, 2200, 752, 2480, 736);
  g.lineTo(2480, 1100); g.lineTo(-80, 1100); g.closePath();
  P.card(g, null, { box: [-80, 700, 2480, 1100], c1: '#e6d8b8', c2: '#cbb894', innerAmt: .2, rimW: 2.4 });
  g.restore();
}

const CLOUDS = [
  [120, 210, 1.0, 5], [560, 150, .78, 9], [880, 300, .62, 13], [1580, 190, .9, 17], [2050, 280, .7, 21],
];

function cloud(g, x, y, s, seed) {
  const r = mulberry32(seed * 3);
  const lobes = [[0, 2, 58], [-46, 12, 40], [46, 10, 42], [-88, 20, 26], [88, 18, 27], [12, -26, 38], [-22, -18, 30]];
  g.save(); g.translate(x, y); g.scale(s, s);
  for (const [lx, ly, lr] of lobes) {
    P.card(g, () => P.blobPath(g, lx, ly, lr, lr * .84, .05, seed + lx, 5),
      { box: [lx - lr - 8, ly - lr - 8, lx + lr + 8, ly + lr * .9], c1: '#fdf9ef', c2: '#f0e5cc', innerAmt: .13, rimW: 2.2, lineW: 1.5 });
  }
  g.restore();
}

function bird(g, x, y, s, ph) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const w = Math.sin(ph) * .5;
  g.strokeStyle = '#6b5a44'; g.lineWidth = 3.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-13, -w * 6); g.quadraticCurveTo(-5, -6 - w * 4, 0, 0);
  g.quadraticCurveTo(5, -6 - w * 4, 13, -w * 6); g.stroke();
  g.restore();
}

function leafBit(g, x, y, rot, s, col) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  P.patch(g, () => P.blobPath(g, 0, 0, 11, 6, .2, 3, 5), { c1: col, c2: 'rgba(120,96,52,.5)', box: [-14, -9, 14, 9], dx: 1, dy: 1 });
  g.restore();
}

// ------------------------------------------------------------------ drawing the stage
function drawBackdrop(g, cam, opts = {}) {
  g.drawImage(world.sky.c, 0, 0, W, H);
  // clouds sit in the sky, nearer ones slide faster
  for (let i = 0; i < CLOUDS.length; i++) {
    const [x, y, s, sd] = CLOUDS[i];
    const drift = ((opts.t || 0) * (3 + i * 1.4) + i * 90) % 2600 - 700;
    cloud(g, x + drift, y - (cam.y - 720) * .1, s * (1 + (cam.z - 1) * .1), sd);
  }
  S.drawLayer(g, world.far, cam, .28, -660, 170, 4);
  S.drawLayer(g, world.mid, cam, .6, -660, 240, 1.4);
  S.drawLayer(g, world.ground, cam, 1, -660, 620, 0);
}

function drawNear(g, cam) {
  S.drawLayer(g, world.near, cam, 1.16, -660, 300, 3.6);
}

function drawForeground(g, cam) {
  S.drawLayer(g, world.fg, cam, 1.5, -660, 1010, 7.5);
}

function dust(g, x, y, u, n = 5, seed = 3) {
  if (u <= 0 || u >= 1) return;
  const r = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const a = 2.4 + r() * .9, sp = 40 + r() * 60;
    const px = x + Math.cos(a) * sp * u * 3, py = y + Math.sin(a) * sp * u * 1.2;
    g.fillStyle = `rgba(214,196,160,${.5 * (1 - u)})`;
    g.beginPath(); g.ellipse(px, py, 10 + r() * 12 * (1 + u), 5 + r() * 5 * (1 + u), 0, 0, 7); g.fill();
  }
}

function camAt(keys, u) {
  if (u <= keys[0].u) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i].u) {
      const a = keys[i - 1], b = keys[i];
      const k = easeInOut((u - a.u) / (b.u - a.u));
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
    }
  }
  return keys[keys.length - 1];
}

// a tiny living sway so the stage never looks frozen
function sway(cam, t) {
  return { x: cam.x + Math.sin(t * .41) * 2.2, y: cam.y + Math.cos(t * .33) * 1.6, z: cam.z };
}

function withCam(g, cam, fn) {
  g.save(); S.camTransform(g, cam, 1); fn(); g.restore();
}

// ------------------------------------------------------------------ scenes
function S1(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 522, y: 706, z: 1.14 }, { u: .82, x: 588, y: 690, z: 1.25 }, { u: 1, x: 592, y: 689, z: 1.26 }], u), t);
  drawBackdrop(g, cam, { t });
  // birds crossing the sky
  for (let i = 0; i < 3; i++) {
    const bx = 120 + ((τ * 26 + i * 130) % 1100), by = 250 + i * 46 + Math.sin(τ * .8 + i) * 12;
    bird(g, bx, by, .9 + i * .08, τ * 6 + i);
  }
  withCam(g, cam, () => {
    const p = τ / sc.dur;
    // the tiger prowling across the middle distance
    const x = 200 + p * 1050, y = 894;
    const ph = τ * 1.7;
    drawTiger(g, x, y, .40, { parts: tigerParts(), bob: Math.abs(Math.sin(ph)) * -8, tilt: Math.sin(ph * 2) * .016, tail: Math.sin(ph * .9) * .16, head: Math.sin(ph * .8) * .03, blink: blinkAt(τ, x), walk: { phase: ph, gait: 1 } });
    dust(g, x - 60, y + 8, (τ * .5) % 1, 3, 9);
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  drawForeground(g, cam);
  drawTitlePlaque(g, τ);
  leaves(g, t, cam, 4);
}

let _tp = null; const tigerParts = () => (_tp || (_tp = A.buildTiger().parts));
let _fp = null; const foxParts = () => (_fp || (_fp = A.buildFox().parts));

function blinkAt(τ, seed) {
  const c = Math.sin(τ * 1.7 + (seed || 0) * .03);
  return c > .985 ? .12 : 0;
}

function leaves(g, t, cam, n = 6) {
  const r = mulberry32(11);
  for (let i = 0; i < n; i++) {
    const sp = 16 + r() * 26, ph = r() * 6.28;
    const yy = ((t * sp + i * 260 + r() * 200) % 1500) - 40;
    const xx = 60 + r() * 980 + Math.sin(t * .7 + ph) * 46;
    const col = ['#cfc08a', '#dcae8a', '#c4bb8c'][i % 3];
    leafBit(g, xx, yy, t * .9 + ph, .28 + r() * .18, col);
  }
}

function drawTitlePlaque(g, τ) {
  const a = clamp(τ / .8) * (1 - clamp((τ - 6.6) / .9));
  if (a <= .001) return;
  const rise = (1 - smooth(clamp(τ / .9))) * 40;
  g.save(); g.globalAlpha = a; g.translate(0, rise);
  const cw = 580, ch = 258, cx = W / 2, cy = H * .585;
  // the plaque, and its paper shadow on the world
  g.save(); g.shadowColor = 'rgba(92,60,32,.3)'; g.shadowBlur = 34; g.shadowOffsetY = 16;
  P.card(g, () => { g.beginPath(); P.roundRect ? P.roundRect(g, cx - cw / 2, cy - ch / 2, cw, ch, 10) : g.rect(cx - cw / 2, cy - ch / 2, cw, ch); },
    { box: [cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2], c1: '#f8f1de', c2: '#e6d8ba', rimW: 3, lineW: 2 });
  g.restore();
  // double rule
  g.strokeStyle = 'rgba(150,104,66,.55)'; g.lineWidth = 2.4;
  g.strokeRect(cx - cw / 2 + 22, cy - ch / 2 + 22, cw - 44, ch - 44);
  g.strokeStyle = 'rgba(150,104,66,.32)'; g.lineWidth = 1.6;
  g.strokeRect(cx - cw / 2 + 32, cy - ch / 2 + 32, cw - 64, ch - 64);
  // header rule + small characters
  g.fillStyle = 'rgba(120,86,52,.85)'; g.font = '500 30px "Songti SC", serif'; g.textAlign = 'center';
  g.fillText(FILM.kicker, cx, cy - 46);
  g.strokeStyle = 'rgba(150,104,66,.5)'; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(cx - 150, cy - 34); g.lineTo(cx - 34, cy - 34); g.stroke();
  g.beginPath(); g.moveTo(cx + 34, cy - 34); g.lineTo(cx + 150, cy - 34); g.stroke();
  // title
  g.fillStyle = '#4a2f1c'; g.font = '600 104px "Songti SC", "STSong", serif';
  g.fillText(FILM.title, cx, cy + 68);
  // seal
  g.save(); g.translate(cx + cw / 2 - 78, cy + ch / 2 - 66);
  P.card(g, () => { g.beginPath(); g.rect(-26, -26, 52, 52); }, { box: [-28, -28, 28, 28], c1: '#bd4a34', c2: '#9c3524', rimW: 1.6, inner: false });
  g.fillStyle = 'rgba(250,238,220,.92)'; g.font = '600 25px "Songti SC", serif'; g.textAlign = 'center';
  g.fillText(FILM.seal, 0, 9);
  g.restore();
  g.restore();
}

function drawCaption(g, t) {
  const line = currentLine(t);
  if (!line) return;
  const text = TEXT[line.id];
  const a = clamp((t - line.start + .12) / .28) * (1 - clamp((t - line.start - line.dur - .12) / .3));
  if (a <= .001) return;
  g.font = '500 40px "PingFang SC", "Songti SC", sans-serif';
  const tw = g.measureText(text).width;
  const padX = 34, w = tw + padX * 2, h = 74, x = (W - w) / 2, y = H - 152 + (1 - smooth(clamp((t - line.start + .12) / .3))) * 14;
  g.save(); g.globalAlpha = a;
  g.shadowColor = 'rgba(70,44,22,.22)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = 'rgba(250,246,232,.94)';
  g.beginPath(); g.roundRect(x, y, w, h, 37); g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(150,116,78,.3)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#4a2f1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, y + h / 2 + 1);
  g.restore();
}



// S2 — the pounce, tiger looms over the fox
function S2(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 584, y: 782, z: 1.32 }, { u: 1, x: 634, y: 766, z: 1.4 }], u), t);
  drawBackdrop(g, cam, { t });
  withCam(g, cam, () => {
    const lean = Math.sin(clamp(τ / .9) * Math.PI * .5);
    // the fox, pinned at the foot of the frame
    const foxX = 372 + τ * 3;
    drawFox(g, foxX, 1092, .56, { parts: foxParts(), tilt: -.06 + Math.sin(τ * 1.1) * .01, head: -.1, tail: -.35, blink: blinkAt(τ, 4), mouth: .12 });
    // the tiger overhead, leaning in
    drawTiger(g, 726, 984, .70, { parts: tigerParts(), tilt: -.03 - lean * .03, head: .1 + lean * .06, tail: Math.sin(τ * .8) * .12, mouth: .05 + lean * .12, blink: blinkAt(τ, 8) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 5);
}

// S3 — the fox pleads, the tiger listens
function S3(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 516, y: 808, z: 1.44 }, { u: 1, x: 508, y: 800, z: 1.46 }], u), t);
  drawBackdrop(g, cam, { t });
  const talk = talkAt(sc, τ, 's04') + talkAt(sc, τ, 's05');
  withCam(g, cam, () => {
    drawTiger(g, 742, 944, .56, { parts: tigerParts(), head: -.04 + Math.sin(τ * .7) * .02, tail: Math.sin(τ * .6 + 1) * .14, blink: blinkAt(τ, 12) });
    drawFox(g, 366, 1120, .62, { parts: foxParts(), tilt: Math.sin(τ * 1.2) * .012, head: -.14 + Math.sin(τ * 1.6) * .04, tail: Math.sin(τ * 1.1) * .2, mouth: talk > 0 ? .35 + .5 * Math.abs(Math.sin(τ * 9)) : 0, blink: blinkAt(τ, 2) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 5);
}

// a walk pose: phase from the distance covered, gait easing 0..1 at both ends
function walkPose(τ, speed = 2.2, gait = 1) {
  return { phase: τ * speed, gait: clamp(gait) };
}

// a footfall: two small paper-dust puffs that bloom and fade each time a foot lands
function footfall(g, x, y, ph, s = 1) {
  const k = (ph / Math.PI) % 1;                       // 0 at each planting
  const a = Math.max(0, 1 - k * 1.6);
  if (a <= 0) return;
  for (let i = 0; i < 2; i++) {
    const r = (7 + i * 5 + k * 13) * s;
    g.fillStyle = `rgba(232,220,190,${.36 * a})`;
    g.beginPath(); g.arc(x + (i - .5) * 13 * s + Math.sin(ph + i) * 3, y - 2 + i * 3, r, 0, 7); g.fill();
  }
}

// how much a character is talking on a given cue
function talkAt(sc, τ, id) {
  const c = sc.cues.find(c => c.id === id);
  if (!c) return 0;
  const local = sc.start + τ - c.start;
  if (local < -.1 || local > c.dur + .2) return 0;
  return 1;
}

// S4 — the tiger's doubt, close
function S4(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 698, y: 790, z: 1.46 }, { u: 1, x: 686, y: 780, z: 1.61 }], u), t);
  drawBackdrop(g, cam, { t });
  const talk = talkAt(sc, τ, 's06');
  withCam(g, cam, () => {
    drawTiger(g, 556, 1060, .66, { parts: tigerParts(), tilt: -.02, head: -.16 + Math.sin(τ * .8) * .03, tail: Math.sin(τ * .7) * .1, mouth: talk > 0 ? .3 + .45 * Math.abs(Math.sin(τ * 10)) : .06, blink: blinkAt(τ, 5) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  dust(g, 300, 1220, ((τ * .4) % 1), 2, 4);
  leaves(g, t, cam, 4);
}

// S5 — the fox lays out the plan
function S5(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 520, y: 800, z: 1.54 }, { u: 1, x: 566, y: 786, z: 1.42 }], u), t);
  drawBackdrop(g, cam, { t });
  const talk = talkAt(sc, τ, 's07') + talkAt(sc, τ, 's08');
  withCam(g, cam, () => {
    drawTiger(g, 772, 936, .54, { parts: tigerParts(), head: .04, tail: Math.sin(τ * .5) * .1, blink: blinkAt(τ, 14) });
    const step = smooth(clamp(τ / 1.2));
    drawFox(g, 396 - step * 26, 1104, .64, { parts: foxParts(), tilt: -.03 + Math.sin(τ * 1.4) * .014, head: -.2 + Math.sin(τ * 1.9) * .05, tail: Math.sin(τ * 1.3) * .24, mouth: talk > 0 ? .3 + .55 * Math.abs(Math.sin(τ * 8.5)) : .05, blink: blinkAt(τ, 6) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 5);
}

// S6 — the tiger agrees
function S6(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 646, y: 802, z: 1.4 }, { u: 1, x: 662, y: 790, z: 1.52 }], u), t);
  drawBackdrop(g, cam, { t });
  const talk = talkAt(sc, τ, 's09');
  const nod = Math.sin(clamp((τ - .3) / 2.4) * Math.PI * 2) * .05;
  withCam(g, cam, () => {
    drawTiger(g, 596, 1060, .66, { parts: tigerParts(), tilt: -.01 + nod, head: .06 + nod * .8, tail: Math.sin(τ * .9) * .12, mouth: talk > 0 ? .28 + .4 * Math.abs(Math.sin(τ * 9)) : .04, blink: blinkAt(τ, 7) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 4);
}

// S7 — the procession across the clearing
function S7(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 548, y: 802, z: 1.24 }, { u: .22, x: 600, y: 800, z: 1.22 }, { u: .8, x: 900, y: 794, z: 1.17 }, { u: 1, x: 950, y: 793, z: 1.16 }], u), t);
  drawBackdrop(g, cam, { t });
  withCam(g, cam, () => {
    const ph = τ * 2.2;
    const bx = cam.x + 230, tx = cam.x - 150;
    const gait = smooth(clamp(τ / .8)) * smooth(clamp((sc.dur - τ) / .8));
    footfall(g, tx + 20, 1012, ph);
    drawTiger(g, tx, 1012, .60, { parts: tigerParts(), bob: Math.abs(Math.sin(ph)) * -13, tilt: Math.sin(ph * 2) * .026, tail: Math.sin(ph * .8) * .2, head: Math.sin(ph) * .02, blink: blinkAt(τ, 3), walk: walkPose(ph / 2.2, 2.2, gait) });
    footfall(g, bx + 16, 1006, ph + 1.2, .85);
    drawFox(g, bx, 1006, .46, { parts: foxParts(), bob: Math.abs(Math.sin(ph + 1.2)) * -12, tilt: Math.sin(ph * 2 + 1) * .026, tail: Math.sin(ph * 1.4) * .26, head: .02, blink: blinkAt(τ, 9), walk: walkPose(ph / 2.2 + .9, 2.2, gait) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 6);
}

// S8 — the rabbit sees them and bolts
function S8(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 616, y: 852, z: 1.38 }, { u: 1, x: 646, y: 836, z: 1.52 }], u), t);
  drawBackdrop(g, cam, { t });
  const cr = critters();
  const bolt = sc.cues.find(c => c.id === 's12');
  const boltAt = (bolt ? bolt.start - sc.start : 2.6) + .15;
  const run = clamp((τ - boltAt) / .5);
  withCam(g, cam, () => {
    // rabbit sits in the grass, then vanishes into it
    const rx = 760 - Math.pow(run, 1.5) * 520, ry = 1130;
    if (run < 1 || rx > -80) {
      g.save(); g.translate(rx, ry);
      g.scale(1.15 * (1 + run * .5), 1.15 * (1 + run * .5));
      g.translate(-170, -262);
      g.drawImage(cr.rabbit.c, 0, 0, cr.rabbit.w, cr.rabbit.h);
      g.restore();
    }
    if (run > 0) dust(g, rx + 90, ry - 20, (run * 1.4) % 1, 6, 12);
    // a small printed exclamation, the paper way
    const ex = pulse(τ, boltAt - .5, 1.2);
    if (ex > 0) {
      g.save(); g.globalAlpha = ex; g.translate(rx + 20, ry - 300 - ex * 10);
      P.card(g, () => { g.beginPath(); g.roundRect(-14, -86, 28, 66, 8); }, { box: [-18, -90, 18, -16], c1: '#f6e7c8', c2: '#e2ca9e', rimW: 2, lineW: 1.4 });
      P.card(g, () => { g.beginPath(); g.arc(0, 4, 13, 0, 7); }, { box: [-16, -10, 16, 18], c1: '#f6e7c8', c2: '#e2ca9e', rimW: 2, lineW: 1.4 });
      g.restore();
    }
    // the fox and tiger, small, in the middle distance
    drawFox(g, 430, 950, .36, { parts: foxParts(), tilt: .02, tail: Math.sin(τ * 1.4) * .2, blink: blinkAt(τ, 11) });
    drawTiger(g, 322, 962, .44, { parts: tigerParts(), tilt: .01, tail: Math.sin(τ * 1) * .14, blink: blinkAt(τ, 13) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 6);
}

// S9 — the deer bolts
function S9(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 636, y: 862, z: 1.44 }, { u: 1, x: 664, y: 846, z: 1.58 }], u), t);
  drawBackdrop(g, cam, { t });
  const cr = critters();
  const run = clamp((τ - 1.7) / .45);
  withCam(g, cam, () => {
    const dx = 640 + Math.pow(run, 1.4) * 560, dy = 1112;
    g.save(); g.translate(dx, dy); g.scale(1.25, 1.25); g.translate(0, -262);
    g.drawImage(cr.deer.c, 0, 0, cr.deer.w, cr.deer.h);
    g.restore();
    if (run > 0) dust(g, dx - 110, dy - 12, (run * 1.3) % 1, 6, 21);
    drawTiger(g, 392, 928, .38, { parts: tigerParts(), tilt: .02, tail: Math.sin(τ * .9) * .14, head: .05, blink: blinkAt(τ, 15) });
    drawFox(g, 486, 922, .31, { parts: foxParts(), tail: Math.sin(τ * 1.1) * .2, blink: blinkAt(τ, 17) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 5);
}

// S10 — the boar snorts and turns
function S10(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 704, y: 882, z: 1.42 }, { u: 1, x: 686, y: 868, z: 1.56 }], u), t);
  drawBackdrop(g, cam, { t });
  const cr = critters();
  const run = clamp((τ - .9) / 2.7);
  withCam(g, cam, () => {
    const bx = 790 - Math.pow(run, 1.3) * 400, by = 1130;
    const fade = 1 - clamp((run - .82) / .18);
    g.save(); g.globalAlpha = fade; g.translate(bx, by); g.scale(1.02, 1.02); g.translate(0, -258);
    g.drawImage(cr.boar.c, 0, 0, cr.boar.w, cr.boar.h);
    g.restore();
    if (run > 0) dust(g, bx + 120, by - 14, (run * 1.3) % 1, 6, 24);
    // the snort, a small paper puff
    const p = pulse(τ, 1.2, 1.0);
    if (p > 0) {
      g.save(); g.globalAlpha = p * .7; g.fillStyle = 'rgba(238,228,204,.9)';
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.ellipse(bx + 40 + i * 18 * p, by - 210 - i * 10 * p, 10 + i * 5, 8 + i * 3, 0, 0, 7); g.fill();
      }
      g.restore();
    }
    drawTiger(g, 452, 930, .38, { parts: tigerParts(), tilt: .02, tail: Math.sin(τ * .8) * .12, blink: blinkAt(τ, 19) });
    drawFox(g, 356, 924, .31, { parts: foxParts(), tail: Math.sin(τ * 1.2) * .2, blink: blinkAt(τ, 21) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 5);
}

// S11 — the clearing empties, wide
function S11(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 636, y: 814, z: 1.22 }, { u: 1, x: 664, y: 798, z: 1.06 }], u), t);
  drawBackdrop(g, cam, { t });
  const cr = critters();
  withCam(g, cam, () => {
    const slots = [[cr.rabbit, 250, 946, .40, -150, 60], [cr.deer, 790, 966, .44, 170, 46], [cr.boar, 1010, 996, .42, 200, 22]];
    slots.forEach(([spr, x0, y0, s, vx, ph], i) => {
      const run = clamp((τ - .9 - i * .16) / .6);
      const x = x0 + vx * Math.pow(run, .7) * τ * .20;
      g.save(); g.translate(x, y0 + Math.sin(τ * 3 + ph) * 3); g.scale(s, s); g.translate(0, -262);
      if (vx > 0) { g.translate(spr.w, 0); g.scale(-1, 1); }
      g.drawImage(spr.c, 0, 0, spr.w, spr.h);
      g.restore();
      dust(g, x, y0 - 10, (τ * .7 + i * .3) % 1, 5, 30 + i);
    });
    // fox and tiger, small, standing in the middle of the empty ground
    drawFox(g, 486, 1010, .34, { parts: foxParts(), head: -.08, tail: Math.sin(τ * 1.3) * .22, blink: blinkAt(τ, 23) });
    drawTiger(g, 606, 1036, .46, { parts: tigerParts(), tilt: .01, head: .08 + Math.sin(τ * .7) * .04, tail: Math.sin(τ * .6) * .16, mouth: .12, blink: blinkAt(τ, 25) });
    // little printed flight marks, three pale streaks
    for (let i = 0; i < 3; i++) {
      const sx = [400, 900, 1080][i], sy = [930, 950, 980][i];
      g.strokeStyle = 'rgba(250,242,222,.75)'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + 26, sy - 8, sx + 54, sy - 4); g.stroke();
    }
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 7);
}

// S12 — the tiger's bewilderment
function S12(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 662, y: 802, z: 1.44 }, { u: .7, x: 650, y: 792, z: 1.6 }, { u: 1, x: 646, y: 793, z: 1.66 }], u), t);
  drawBackdrop(g, cam, { t });
  withCam(g, cam, () => {
    drawTiger(g, 604, 1070, .70, { parts: tigerParts(), tilt: Math.sin(τ * .6) * .01, head: -.06, tail: Math.sin(τ * .5) * .08, blink: 0, mouth: .1 + Math.sin(τ * 1.4) * .03 });
    // a bead of paper sweat, printed
    const a = clamp((τ - 1.2) / .6);
    if (a > 0) {
      g.save(); g.globalAlpha = a; g.translate(770, 640 + Math.sqrt(τ) * 6);
      P.card(g, () => { g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-20, 4, -13, -20, 0, -26); g.bezierCurveTo(13, -20, 20, 4, 0, 24); g.closePath(); },
        { box: [-24, -30, 24, 26], c1: '#cfe3e0', c2: '#9dbfc4', rimW: 2, lineW: 1.4 });
      g.restore();
    }
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 4);
}

// S13 — the fox looks back, pleased with itself
function S13(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 482, y: 842, z: 1.46 }, { u: 1, x: 464, y: 832, z: 1.58 }], u), t);
  drawBackdrop(g, cam, { t });
  const smug = smooth(clamp((τ - .6) / 1.4));
  withCam(g, cam, () => {
    drawFox(g, 470, 1116, .62, { parts: foxParts(), tilt: -.02 - smug * .02, head: -.34 * smug, tail: Math.sin(τ * 1.5) * .3, mouth: .1 + .55 * smug, blink: blinkAt(τ, 27) });
    // the tiger, out of focus behind, still gawping
    g.save(); g.filter = 'blur(2.5px)';
    drawTiger(g, 1006, 1000, .56, { parts: tigerParts(), head: .1, mouth: .16, blink: 0, tail: Math.sin(τ * .5) * .1 });
    g.restore();
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 4);
}

// S14 — pull back, they walk away, the end card
function S14(g, sc, τ, u, t) {
  const cam = sway(camAt([{ u: 0, x: 540, y: 800, z: 1.3 }, { u: .62, x: 560, y: 760, z: 1.06 }, { u: 1, x: 566, y: 752, z: 1.03 }], u), t);
  drawBackdrop(g, cam, { t });
  withCam(g, cam, () => {
    const ph = τ * 2.0;
    const walk = Math.pow(smooth(clamp(τ / 6.5)), 1.2);
    const tx = 300 + walk * 620, ty = 1000 - walk * 150;
    const fx = 470 + walk * 620, fy = 996 - walk * 155;
    footfall(g, tx + 18, ty, ph);
    drawTiger(g, tx, ty, .58 - walk * .20, { parts: tigerParts(), bob: Math.abs(Math.sin(ph)) * -12, tilt: Math.sin(ph * 2) * .022, tail: Math.sin(ph * .8) * .18, blink: blinkAt(τ, 31), walk: walkPose(ph / 2.0, 2.0, .85) });
    footfall(g, fx + 14, fy, ph + 1.1, .85);
    drawFox(g, fx, fy, .46 - walk * .16, { parts: foxParts(), bob: Math.abs(Math.sin(ph + 1.1)) * -11, tilt: Math.sin(ph * 2 + 1) * .022, tail: Math.sin(ph * 1.3) * .24, blink: blinkAt(τ, 33), walk: walkPose(ph / 2.0 + .8, 2.0, .85) });
  });
  drawNear(g, cam);
  drawForeground(g, cam);
  leaves(g, t, cam, 7);
  // end card
  const a = clamp((τ - (sc.dur - 5.2)) / 1.1);
  if (a > 0) drawEndCard(g, a, τ);
}

function drawEndCard(g, a, τ) {
  g.save(); g.globalAlpha = a;
  g.translate(0, (1 - smooth(clamp((a - .0) / .9))) * 26);
  const cx = W / 2;
  // a cream plaque, the whole page
  P.card(g, () => { g.beginPath(); g.rect(-4, -4, W + 8, H + 8); }, { box: [0, 0, W, H], c1: '#f8f2e0', c2: '#e4d5b4', innerAmt: .14, edge: false, line: false, rimW: 0 });
  g.strokeStyle = 'rgba(150,104,66,.4)'; g.lineWidth = 2.4;
  g.strokeRect(54, 54, W - 108, H - 108);
  g.strokeStyle = 'rgba(150,104,66,.24)'; g.lineWidth = 1.4;
  g.strokeRect(68, 68, W - 136, H - 136);
  g.textAlign = 'center';
  // printed fibre on the page, quiet
  g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = .5;
  g.fillStyle = P.fibrePattern(g); g.fillRect(0, 0, W, H); g.restore();
  g.fillStyle = 'rgba(120,86,52,.8)'; g.font = '500 32px "Songti SC", serif';
  g.fillText(FILM.kicker, cx, H * .34);
  g.fillStyle = '#4a2f1c'; g.font = '600 108px "Songti SC", "STSong", serif';
  g.fillText(FILM.title, cx, H * .47);
  g.strokeStyle = 'rgba(150,104,66,.45)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx - 210, H * .53); g.lineTo(cx + 210, H * .53); g.stroke();
  g.fillStyle = 'rgba(74,47,28,.9)'; g.font = '400 44px "Songti SC", serif';
  g.fillText(FILM.lines[0], cx, H * .60);
  g.fillStyle = 'rgba(74,47,28,.68)'; g.font = '400 34px "Songti SC", serif';
  g.fillText(FILM.lines[1], cx, H * .655);
  g.fillStyle = 'rgba(120,86,52,.6)'; g.font = '400 26px "Songti SC", serif';
  g.fillText(FILM.quote, cx, H * .73);
  // seal
  g.save(); g.translate(cx + 296, H * .468); g.scale(.94, .94);
  P.card(g, () => { g.beginPath(); g.roundRect(-38, -38, 76, 76, 6); }, { box: [-42, -42, 42, 42], c1: '#bd4a34', c2: '#9c3524', rimW: 1.8, inner: false });
  g.fillStyle = 'rgba(250,238,220,.95)'; g.font = '600 38px "Songti SC", serif'; g.textAlign = 'center';
  g.fillText(FILM.seal, 0, 14);
  g.restore();
  g.restore();
}

const SHOTS = { S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14 };

// ------------------------------------------------------------------ frame
let grainTile = null;

export function init() { build(); }

// a printed sheet that slides off the frame, its torn edge leading: a cut made of paper, not a fade
function sheetWipe(ctx, p, seed = 3) {
  const r = mulberry32(seed);
  const y = H * 1.06 - p * H * 1.4;             // the sheet's bottom edge, travelling up out of frame
  const edge = [];
  for (let x = -40; x <= W + 40; x += 26) edge.push([x, y + Math.sin(x * .05 + seed) * 7 + (r() - .5) * 13]);
  ctx.save();
  // the sheet's shadow falls on the scene below it
  ctx.save();
  const sh = ctx.createLinearGradient(0, y - 6, 0, y + 90);
  sh.addColorStop(0, 'rgba(70,44,22,.34)'); sh.addColorStop(1, 'rgba(70,44,22,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.moveTo(-40, y - 20);
  edge.forEach(([x, yy]) => ctx.lineTo(x, yy)); ctx.lineTo(W + 40, y + 96); ctx.lineTo(-40, y + 96); ctx.closePath(); ctx.fill();
  ctx.restore();
  // the sheet itself: cream stock, its own printed edge and fibre
  ctx.beginPath(); ctx.moveTo(-40, -H); ctx.lineTo(W + 40, -H);
  for (let i = edge.length - 1; i >= 0; i--) ctx.lineTo(edge[i][0], edge[i][1]);
  ctx.closePath();
  ctx.fillStyle = '#f2e8d2'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .5;
  ctx.fillStyle = ctx.createPattern(grainTile || (grainTile = P.fibreTile()), 'repeat'); ctx.fillRect(-40, -H, W + 80, H + 200);
  ctx.restore();
  ctx.strokeStyle = 'rgba(122,84,51,.5)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); edge.forEach(([x, yy], i) => i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy)); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,226,.8)'; ctx.lineWidth = 3.2;
  ctx.beginPath(); edge.forEach(([x, yy], i) => i ? ctx.lineTo(x, yy + 5) : ctx.moveTo(x, yy + 5)); ctx.stroke();
  ctx.restore();
}

export function renderFrame(ctx, t) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const sc = sceneAt(t);
  const τ = t - sc.start;
  const u = clamp(τ / sc.dur);
  const shot = SHOTS[sc.alias || sc.id];
  if (!shot) throw new Error(`no staging for shot ${sc.id} (alias ${sc.alias || 'none'})`);
  shot(ctx, sc, τ, u, t);
  if (sc.wipe && τ < .42) sheetWipe(ctx, smooth(clamp(τ / .42)), sc.id === 'S8' ? 3 : 8);
  // print grain and a soft vignette, the way a photographed page falls off
  // painted gouache unevenness, so nothing reads as a flat vector fill
  const paint = P.paintTile();
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .5;
  ctx.fillStyle = ctx.createPattern(paint, 'repeat'); ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (!grainTile) grainTile = P.fibreTile();
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .26;
  const pat = ctx.createPattern(grainTile, 'repeat');
  ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore();
  // a warm late-light grade: ochre in the light, cool olive in the shade
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .3;
  const grade = ctx.createLinearGradient(0, 0, W * .2, H);
  grade.addColorStop(0, '#ffeec2'); grade.addColorStop(.55, '#f6e6bd'); grade.addColorStop(1, '#cdd4ac');
  ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H); ctx.restore();
  // contrast + a warm key bloom: the print reads richer without a colour fog
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .18;
  const cg = ctx.createLinearGradient(0, 0, W * .6, H);
  cg.addColorStop(0, '#fff2cf'); cg.addColorStop(.5, '#9c8f74'); cg.addColorStop(1, '#5f5a46');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, W, H); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .5;
  const bloom = ctx.createRadialGradient(W * .24, H * .12, 0, W * .24, H * .12, W * 1.05);
  bloom.addColorStop(0, 'rgba(255,238,198,.9)'); bloom.addColorStop(.55, 'rgba(255,232,190,0)');
  ctx.fillStyle = bloom; ctx.fillRect(0, 0, W, H); ctx.restore();
  vignette(ctx, .3);
  // caption sits above everything
  drawCaption(ctx, t);
  ctx.restore();
}

export { timeline, TEXT };
