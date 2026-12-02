// paper.js — cardstock rendering primitives for the 狐假虎威 cut-paper stage.
// Everything is a flat printed card: fibre sheet, layered print, cream cut edge, warm matte light.

export const W = 1080, H = 1440;

export const PAL = {
  skyTop: '#e9efdc', skyMid: '#dfe7d3', skyLow: '#f2e4c6',
  cloud: '#faf5e8', cloudShade: '#e8ddc6',
  ridge1: '#a8b795', ridge2: '#94a681', ridge3: '#83996f',
  forestFar: '#7e9463', forestMid: '#6f8659', forestNear: '#5d7449',
  leafA: '#84a050', leafB: '#9ab269', leafC: '#6f8b45', leafD: '#aec07e',
  trunk: '#7d5a3d', trunkDark: '#5f412c', trunkLight: '#967252',
  sand: '#d7c49a', sandLight: '#e8d8b2', sandDark: '#bda87c', path: '#cbb58a',
  moss: '#9aa86a', mossDark: '#84945a',
  ink: '#3b2a1c', shadow: '#5a3418', cream: '#f7efdc', paper: '#efe6d2',
  tiger: '#e08a3c', tigerDark: '#c56b28', tigerDeep: '#a8561f',
  tigerCream: '#f3e4c4', stripe: '#4a3222', tigerNose: '#b8624a',
  fox: '#d2703a', foxDark: '#b85526', foxCream: '#f2ddb6', foxTip: '#5c3a28',
  seal: '#b4432f', blossom: '#e7b4aa', blossomDeep: '#d9948c', blossomPale: '#f3d3c9',
  stone: '#bdb49c', stoneDark: '#9d947d', reeds: '#b8b070',
};

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, a = 0, b = 1) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smooth(t) { t = clamp(t); return t * t * (3 - 2 * t); }
export function easeOut(t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); }
export function easeInOut(t) { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
export function rgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return `#${((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0')}`;
}

// ---------------------------------------------------------------- fibre sheet
let _tile = null;
export function fibreTile() {
  if (_tile) return _tile;
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const r = mulberry32(11);
  // soft mottle
  for (let i = 0; i < 34; i++) {
    const x = r() * S, y = r() * S, rad = 30 + r() * 110;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > .45;
    gr.addColorStop(0, dark ? 'rgba(96,66,38,0.045)' : 'rgba(255,252,240,0.06)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // fibres — mostly near-horizontal, wrap-safe by drawing the tile 3x3 offsets
  for (let i = 0; i < 1500; i++) {
    const x = r() * S, y = r() * S, len = 8 + r() * 70, ang = (r() - .5) * .5 + (r() < .16 ? 1.4 : 0);
    const light = r() > .42;
    g.strokeStyle = light ? `rgba(255,250,236,${.04 + r() * .05})` : `rgba(92,62,34,${.03 + r() * .04})`;
    g.lineWidth = .55 + r() * .8;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(ang) * len * .5 + (r() - .5) * 3,
        y + oy + Math.sin(ang) * len * .5 + (r() - .5) * 3,
        x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len);
      g.stroke();
    }
  }
  _tile = c;
  return c;
}

let _paint = null;
export function paintTile() {
  if (_paint) return _paint;
  const S = 900;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const r = mulberry32(97);
  g.fillStyle = 'rgba(128,128,128,1)';
  g.fillRect(0, 0, S, S);
  // broad washes of warm and cool, like uneven gouache
  for (let i = 0; i < 90; i++) {
    const x = r() * S, y = r() * S, rad = 60 + r() * 220;
    const warm = r() > .45;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, warm ? 'rgba(255,246,224,.5)' : 'rgba(214,224,206,.5)');
    gr.addColorStop(1, 'rgba(128,128,128,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // soft horizontal brush streaks
  for (let i = 0; i < 340; i++) {
    const x = r() * S, y = r() * S, len = 30 + r() * 260, h = 1 + r() * 5;
    g.fillStyle = r() > .5 ? 'rgba(255,250,236,.14)' : 'rgba(190,198,186,.14)';
    g.beginPath(); g.ellipse(x, y, len, h, (r() - .5) * .12, 0, 7); g.fill();
  }
  _paint = c;
  return c;
}

let _pat = null;
export function fibrePattern(g) {
  if (!_pat) _pat = g.createPattern(fibreTile(), 'repeat');
  return _pat;
}

function runPath(g, p) {
  if (typeof p === 'function') { g.beginPath(); p(g); }
  else g.beginPath();
  if (p instanceof Path2D) { /* path already built */ }
}

function applyPath(g, p) {
  if (typeof p === 'function') { g.beginPath(); p(g); }
  else if (p instanceof Path2D) { /* nothing */ }
}

// A printed card: gradient ink, paper fibre, directional modelling, cream cut edge + ink line.
// A lobed paper blob: rx/ry radii, wob the outline wobble, lobes the number of bumps.
export function blobPath(g, cx, cy, rx, ry, wob = .16, seed = 1, lobes = 8) {
  const r = mulberry32(seed * 31 + 7);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const pts = [];
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2;
    const k = 1 + Math.sin(a * lobes + ph[0]) * wob + Math.sin(a * (lobes + 2) + ph[1]) * wob * .45 + Math.sin(a * 3 + ph[2]) * wob * .3;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1], p1 = pts[i];
    g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  }
  g.closePath();
}

export function blob(g, cx, cy, rx, ry, wob = .16, seed = 1, lobes = 8) {
  blobPath(g, cx, cy, rx, ry, wob, seed, lobes);
}

export function card(g, path, o = {}) {
  const box = o.box || [0, 0, 100, 100];
  const c1 = o.c1 || '#e8dcc2', c2 = o.c2 || c1;
  const tex = o.tex == null ? 1 : o.tex;
  const edge = o.edge !== false;
  const push = o.push !== false;
  const bw = box[2] - box[0], bh = box[3] - box[1];
  if (push) { g.save(); applyPath(g, path); g.clip(); }
  // ink
  const gr = g.createLinearGradient(box[0], box[1], box[0] + bw * .3, box[1] + bh);
  gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.fillRect(-20000, -20000, 40000, 40000);
  // fibre, two scales: the sheet underneath and the tooth of the print on top
  if (tex > 0) {
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = .92 * tex;
    g.fillStyle = fibrePattern(g);
    g.fillRect(-20000, -20000, 40000, 40000);
    g.globalAlpha = .3 * tex;
    g.save(); g.scale(.34, .34); g.translate(1200, 900);
    g.fillStyle = fibrePattern(g); g.fillRect(-20000, -20000, 40000, 40000); g.restore();
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // speckle: tiny uneven flecks in the sheet, only inside the cut
  if (tex > 0 && o.speckle !== false) {
    g.save(); applyPath(g, path); g.clip();
    const r = mulberry32((o.seed || 7) * 977 + 13);
    g.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 26; i++) {
      const px = box[0] + r() * bw, py = box[1] + r() * bh, rr = .8 + r() * 2.6;
      g.globalAlpha = .05 + r() * .07; g.fillStyle = '#6a4a2a';
      g.beginPath(); g.arc(px, py, rr, 0, 7); g.fill();
    }
    g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // modelling: warm light from the upper left, shadow lower right
  if (o.inner !== false) {
    const amt = o.innerAmt == null ? .3 : o.innerAmt;
    const lg = g.createRadialGradient(box[0] + bw * .18, box[1] + bh * .1, 0, box[0] + bw * .2, box[1] + bh * .16, Math.max(bw, bh) * 1.05);
    lg.addColorStop(0, `rgba(255,248,228,${.2 * amt / .3})`);
    lg.addColorStop(.42, 'rgba(255,248,228,0)');
    lg.addColorStop(1, rgba(o.shade || PAL.shadow, amt * .5));
    g.fillStyle = lg; g.fillRect(-20000, -20000, 40000, 40000);
    // contact darkening at the base
    const vg = g.createLinearGradient(0, box[1] + bh * .55, 0, box[3]);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, rgba('#5a3418', amt * .55));
    g.globalCompositeOperation = 'multiply'; g.fillStyle = vg;
    g.fillRect(-20000, -20000, 40000, 40000);
    g.globalCompositeOperation = 'source-over';
    if (o.thick !== false) {
      g.save(); applyPath(g, path); g.clip();
      g.translate(-3.2, -4.2); applyPath(g, path);
      g.strokeStyle = rgba(o.shade || PAL.shadow, .3); g.lineWidth = 7; g.lineJoin = 'round'; g.stroke();
      g.restore();
    }
  }
  if (push) g.restore();
  if (edge) cutEdge(g, path, o);
}

export function cutEdge(g, path, o = {}) {
  const rim = o.rim || '#f4e8cf', line = o.line || '#7a5433';
  const w1 = o.rimW == null ? 2.6 : o.rimW;
  const w2 = o.lineW == null ? 1.5 : o.lineW;
  const a1 = o.rimA == null ? .8 : o.rimA;
  // pale cut edge, biased to the lit side
  g.save();
  applyPath(g, path); g.clip();
  g.save();
  g.translate(1.1, -1.1);
  applyPath(g, path);
  g.strokeStyle = rgba(rim, a1); g.lineWidth = w1 * 2; g.lineJoin = 'round'; g.stroke();
  g.restore();
  g.restore();
  applyPath(g, path);
  g.strokeStyle = rgba(line, .82); g.lineWidth = w2; g.lineJoin = 'round'; g.stroke();
}

// internal printed layer: soft drop shadow + pale lip, no cut edge
export function patch(g, path, o = {}) {
  const color = o.c1 || PAL.cream;
  const box = o.box || [0, 0, 100, 100];
  if (o.shadow !== false) {
    g.save(); applyPath(g, path);
    g.translate(o.dx == null ? 1.5 : o.dx, o.dy == null ? 2.5 : o.dy);
    g.filter = `blur(${o.blur == null ? 2.5 : o.blur}px)`;
    g.fillStyle = rgba(o.shade || PAL.shadow, o.amt == null ? .28 : o.amt);
    g.fill(); g.restore();
  }
  g.save(); applyPath(g, path); g.clip();
  const gr = g.createLinearGradient(box[0], box[1], box[0] + (box[2] - box[0]) * .3, box[3]);
  gr.addColorStop(0, o.c1 || color); gr.addColorStop(1, o.c2 || color);
  g.fillStyle = gr; g.fillRect(-20000, -20000, 40000, 40000);
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .5;
  g.fillStyle = fibrePattern(g); g.fillRect(-20000, -20000, 40000, 40000);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (o.lip !== false) {
    applyPath(g, path); g.strokeStyle = rgba(o.lipc || '#fff8e6', .45); g.lineWidth = o.lipW || 2; g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- sprites
export function sprite(w, h, draw, ss = 2) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * ss)); c.height = Math.max(1, Math.round(h * ss));
  const g = c.getContext('2d'); g.scale(ss, ss);
  g.lineJoin = 'round'; g.lineCap = 'round';
  draw(g);
  return { c, w, h, ss };
}

export function blit(g, s, x, y, o = {}) {
  const sx = o.sx == null ? 1 : o.sx, sy = o.sy == null ? 1 : o.sy;
  g.save();
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  g.scale((o.flip ? -1 : 1) * sx, sy);
  g.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h);
  g.restore();
}

export function blitPivot(g, s, px, py, x, y, o = {}) {
  // draw sprite so its local point (px,py) lands at (x,y)
  g.save();
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  g.scale((o.flip ? -1 : 1) * (o.s || 1), o.s || 1);
  g.drawImage(s.c, -px, -py, s.w, s.h);
  g.restore();
}

// ---------------------------------------------------------------- misc
export function softShadow(g, x, y, rx, ry, o = {}) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  const c = o.color || PAL.shadow;
  gr.addColorStop(0, rgba(c, o.a == null ? .33 : o.a));
  gr.addColorStop(.55, rgba(c, (o.a == null ? .33 : o.a) * .55));
  gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
  g.restore();
}

export function grainFrame(g, amount = 0.05) {
  const tile = fibreTile();
  g.save();
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = amount;
  const p = g.createPattern(tile, 'repeat');
  g.fillStyle = p; g.fillRect(0, 0, W, H);
  g.restore();
}

export function vignette(g, a = .16) {
  const gr = g.createRadialGradient(W * .5, H * .46, H * .18, W * .5, H * .5, H * .78);
  gr.addColorStop(0, 'rgba(60,38,20,0)');
  gr.addColorStop(1, `rgba(58,34,18,${a})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
