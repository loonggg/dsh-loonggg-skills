// art.js — the scenery of this book, every piece designed for its subject as a layered paper collage (SKILL.md law 4):
// a chunky cut silhouette, 3-5 inks in 3+ value steps, fat motifs that say what the thing is, one or two accents that
// contrast with the base, a lit-side lip and a short shadow on every glued layer. Each factory returns a card (a
// THREE.Mesh) or a construction (a THREE.Group) standing in the XY plane on y = 0, for the book's put().
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, crossCard, fanCard, prismFold, platform, clipHalf } from 'papercraft/lib/paperkit-3d.js';
import { C } from './palette.js';
import { textBlock, blit } from './text.js';

const { shape, rng, shade, mix, rgba, fillLeaf, fillLimb, drawnPiece, draw2: D, fromDrawing } = P2;
const PI = Math.PI, TAU = PI * 2;
export const T = 0.06, EDGE = 0.055;          // card thickness (1.8 % of the hero), the cut edge at its widest
const base = (paper, seed, px = 36, extra = {}) => ({ paper, seed, thickness: T, edgeWidth: EDGE, pxPerUnit: px, effects: 1, contact: { amount: 0.22, height: 0.5 }, ...extra });
/** A wide backdrop prints once: the first call with a key prints it, later calls with the same key cut their shape from that
 *  print (makeCard's `materials`). Backdrops print at full resolution because the reader sees them sharp (the lens no longer
 *  blurs the far rows), and one costs about half a second, which the page's clock cannot spare once per spread. */
const SHARED = new Map();
function sharedCard(key, make) {
  const proto = SHARED.get(key), m = make(proto?.material);
  if (proto) m.userData.setGlow = proto.userData.setGlow; else SHARED.set(key, m);
  return m;
}
const speck = (P, c) => { P.marks('dot', { color: shade(c, -0.45), alpha: 0.26, size: 0.028, density: 0.5 }); P.marks('dot', { color: shade(c, 0.45), alpha: 0.3, size: 0.024, density: 0.3 }); };
const flower = (g, x, y, s, petal, heart) => {
  g.fillStyle = petal;
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.52, s * 0.38, a, 0, TAU); g.fill(); }
  if (heart) { g.fillStyle = heart; g.beginPath(); g.arc(x, y, s * 0.22, 0, TAU); g.fill(); }
};
const arcPts = (cx, cy, rx, ry, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a0 + (a1 - a0) * i / n) * rx, cy + Math.sin(a0 + (a1 - a0) * i / n) * ry]);
const rrect = (x, y, w, h, k) => [...arcPts(x + w - k, y + k, k, k, -PI / 2, 0, 5), ...arcPts(x + w - k, y + h - k, k, k, 0, PI / 2, 5), ...arcPts(x + k, y + h - k, k, k, PI / 2, PI, 5), ...arcPts(x + k, y + k, k, k, PI, 1.5 * PI, 5)];
const ngon = (n, r) => Array.from({ length: n }, (_, k) => [r * Math.cos(TAU * k / n), r * Math.sin(TAU * k / n)]);
/** Stone courses as glued layers: rounded blocks in three tones, pale mortar, near the corners and the base first. */
function stones(P, region, c, { rows = 5, seedR = P.r } = {}) {
  const { x0, y0, x1, y1 } = region, rh = (y1 - y0) / rows, tones = [shade(c, -0.16), shade(c, 0.1), c];
  for (let k = 0; k < rows; k++) {
    const n = Math.max(2, Math.round((x1 - x0) / (rh * 2.1))), off = (k % 2) * 0.5;
    P.layer((g) => { for (let i = -1; i <= n; i++) { const bx = x0 + (i + off) * (x1 - x0) / n, bw = (x1 - x0) / n * 0.94; g.fillStyle = tones[(i + k + 9) % 3]; g.beginPath(); g.roundRect(bx + 0.04, y0 + k * rh + 0.05, bw, rh * 0.88, Math.min(0.22, rh * 0.3)); g.fill(); } }, tones[0], { lip: 0.6, shadow: 0.9, shade: 0.4, depth: 0.8 });
  }
}

// ---- plants ---------------------------------------------------------------------------------------------------------------
function paintPeach(seed, { h, w, fruit = 7, blossom = 5 }) {
  const r = rng(seed);
  return (P) => {
    const { box } = P, leaf = C.leafLight;
    const cy0 = box.y0 + h * 0.2, cx = (box.x0 + box.x1) / 2, rx = box.w / 2, ry = (box.y1 - cy0) / 2, cy = cy0 + ry;
    const Tt = Math.min(box.w * 0.15, w * 0.15);
    P.gradient(shade(leaf, 0.1), shade(C.leaf, -0.02), 0.6); P.felt(1); speck(P, leaf);
    const tips = [], sx = cx + (r() - 0.5) * Tt * 0.4, sy = cy0 + ry * 0.32;
    P.layer((g) => {                                                     // the trunk and its limbs: one cut layer
      fillLimb(g, cx, box.y0 - 0.05, cx, (box.y0 + sy) / 2, sx, sy, Tt * 1.2, Tt * 0.58);
      for (let i = 0; i < 5; i++) {
        const a = (i / 4 - 0.5) * 2.3 + (r() - 0.5) * 0.3, len = 0.7 + r() * 0.14;
        const ex = sx + Math.sin(a) * rx * len, ey = sy + Math.cos(a) * (cy + ry * 0.72 - sy) * len, mx = sx + (ex - sx) * 0.3, my = sy + (ey - sy) * 0.7;
        fillLimb(g, sx, sy, mx, my, ex, ey, Tt * 0.42, Tt * 0.13); tips.push([ex, ey, Math.atan2(ey - my, ex - mx)]);
      }
    }, C.bark, { lip: 0.8 });
    const Lb = box.w * 0.15, placed = tips.map(([x, y, a]) => ({ x, y, a: a + (r() - 0.5) * 0.5, L: Lb * (0.9 + r() * 0.25), t: 0 }));
    for (let guard = 0; placed.length < 20 && guard < 900; guard++) {    // big fat leaves spread to the rim
      const ang = r() * TAU, rr = Math.sqrt(r()) * 0.88, x = cx + Math.cos(ang) * rx * rr, y = cy0 + ry * 0.04 + Math.sin(ang) * ry * rr * 0.94;
      if (Math.abs(x - cx) < Tt * 0.8 && y < sy + ry * 0.2) continue;
      if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < Lb * 0.95)) continue;
      placed.push({ x, y, a: Math.atan2(y - sy, x - sx) + (r() - 0.5) * 1.4, L: Lb * (0.85 + r() * 0.3), t: r() < 0.3 ? 1 : 0 });
    }
    P.layer((g) => { for (const q of placed) if (!q.t) fillLeaf(g, q.x, q.y, q.L, q.a); }, C.leaf, { lip: 0.7, depth: 0.85 });
    P.layer((g) => { for (const q of placed) if (q.t) fillLeaf(g, q.x, q.y, q.L, q.a); }, C.leafDark, { lip: 0.7, depth: 0.85 });
    P.draw((g) => { g.lineWidth = Lb * 0.035; g.lineCap = 'round'; g.strokeStyle = rgba(shade(C.leafDark, -0.3), 0.45);
      for (const q of placed) { const c = Math.cos(q.a), s = Math.sin(q.a); g.beginPath(); g.moveTo(q.x + c * q.L * 0.1, q.y + s * q.L * 0.1); g.lineTo(q.x + c * q.L * 0.72, q.y + s * q.L * 0.72); g.stroke(); } });
    const fr = [], fl = [];
    for (let i = 0; i < fruit; i++) { const ang = r() * TAU, rr = 0.3 + r() * 0.55; fr.push([cx + Math.cos(ang) * rx * rr, cy0 + ry * 0.12 + Math.sin(ang) * ry * rr * 0.9, Lb * (0.44 + r() * 0.1)]); }
    for (let i = 0; i < blossom; i++) { const ang = r() * TAU, rr = 0.45 + r() * 0.48; fl.push([cx + Math.cos(ang) * rx * rr, cy0 + ry * 0.2 + Math.sin(ang) * ry * rr * 0.85, Lb * (0.3 + r() * 0.07)]); }
    P.layer((g) => { for (const [x, y, s] of fr) { g.beginPath(); g.arc(x - s * 0.36, y, s * 0.76, 0, TAU); g.arc(x + s * 0.36, y, s * 0.76, 0, TAU); g.fill(); } }, C.peach, { lip: 0.9, depth: 0.6 });
    P.draw((g) => { for (const [x, y, s] of fr) {
      g.fillStyle = rgba(C.peachRed, 0.45); g.beginPath(); g.ellipse(x - s * 0.45, y - s * 0.15, s * 0.4, s * 0.5, 0.3, 0, TAU); g.fill();
      g.strokeStyle = rgba(C.peachDeep, 0.5); g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y + s * 0.72); g.quadraticCurveTo(x - s * 0.12, y + s * 0.2, x + s * 0.04, y - s * 0.5); g.stroke();
      g.fillStyle = C.leafDark; fillLeaf(g, x + s * 0.25, y + s * 0.85, s * 0.95, 0.45); } });
    P.layer((g) => { for (const [x, y, s] of fl) flower(g, x, y, s, C.blossom, null); }, C.blossom, { lip: 0.7, depth: 0.6 });
    P.draw((g) => { g.fillStyle = C.blossomHeart; for (const [x, y, s] of fl) { g.beginPath(); g.arc(x, y, s * 0.22, 0, TAU); g.fill(); } });
    P.innerShade(shade(C.leaf, -0.6), { alpha: 0.28, blurPx: 12 });
  };
}
/** Peach tree: a slotted cross (mechanisms.md 5). The crown is one mottled sheet; trunk + 5 limbs one cut layer; ~20 fat
 *  leaves in two greens; peaches and blossoms are the accents that contrast with the green (palettes.md rule 10). */
export function peachTree(seed, paper, { h = 8, w = 7, fruit = 7, blossom = 5, own = false } = {}) {
  const r = rng(seed);
  const pts = shape.radial(r, { cx: 0, cy: h * 0.59, rx: w / 2, ry: h * 0.41, lobes: 6, depth: 0.13, wobble: 0.05, stalk: { w: w * 0.15, base: 0 } });
  return crossCard(pts, { ...base(paper, seed), paint: paintPeach(seed * 3 + 1, { h, w, fruit, blossom }),
    second: own ? { paint: paintPeach(seed * 7 + 2, { h, w, fruit, blossom }) } : undefined });
}

function pineTiers(r, h, w, tiers) {
  const out = [];
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, yb = h * (0.12 + 0.72 * f), hw = (w / 2) * Math.pow(1 - f, 0.8) * (0.94 + r() * 0.12) + 0.04 * w;
    out.push({ yb, hw, top: k === tiers - 1 ? h : yb + (h * 0.72 / tiers) * (1.7 + r() * 0.2) });
  }
  return out;
}
function pineOutline(tr, h, w) {
  return fromDrawing((g) => {
    D.rect(g, -w * 0.075, 0, w * 0.15, h * 0.3);
    for (const { yb, hw, top } of tr) {
      g.beginPath(); g.moveTo(-hw, yb);
      const n = Math.max(2, Math.round(hw * 2 / (w * 0.14))), sw = hw * 2 / n, dep = Math.min(sw * 0.3, h * 0.03);
      for (let i = 0; i < n; i++) { const x0 = -hw + i * sw; g.quadraticCurveTo(x0 + sw / 2, yb - dep, x0 + sw, yb); }
      g.lineTo(hw * 0.3, top - (top - yb) * 0.12); g.quadraticCurveTo(0, top + h * 0.02, -hw * 0.3, top - (top - yb) * 0.12); g.closePath(); g.fill();
    }
  }, { w: w + 0.8, h: h + 0.3 });
}
/** Pine / fir: a cross of stacked tiers; every tier its own layer from the bottom up, a pale cut edge under each
 *  scalloped hem, needle strokes in a pale and a dark green, a bark stub. face: Sun Wukong changed into a pine
 *  (spreads 11 and 12): his face printed on the lowest tier. */
export function pine(seed, paper, { h = 9, w = 5, tiers = 5, face = false } = {}) {
  const r = rng(seed), tr = pineTiers(r, h, w, tiers), c = C.pine;
  const tones = [shade(c, -0.12), mix(c, C.pineLight, 0.2)];
  const paint = (P) => {
    const { box, r } = P, cx = (box.x0 + box.x1) / 2, pale = mix(c, '#f0eaa8', 0.6), dark = shade(c, -0.42);
    P.fill(shade(c, -0.2)); P.felt(1);
    P.layer((g) => g.fillRect(cx - w * 0.09, box.y0 - 1, w * 0.18, tr[0].yb - box.y0 + h * 0.08), C.bark, { lip: 0.6 });
    tr.forEach(({ yb, hw, top }, k) => {
      const n = Math.max(2, Math.round(hw * 2 / (w * 0.14))), sw = hw * 2 / n, dep = Math.min(sw * 0.3, h * 0.03);
      P.layer((g) => {
        g.beginPath(); g.moveTo(-hw * 1.02, yb);
        for (let i = 0; i < n; i++) { const x0 = -hw * 1.02 + i * sw * 1.02; g.quadraticCurveTo(x0 + sw * 0.51, yb - dep, x0 + sw * 1.02, yb); }
        g.lineTo(hw * 0.3, Math.min(top, box.y1 + 1) - 0.02 * h); g.quadraticCurveTo(0, Math.min(top, box.y1 + 1) + h * 0.02, -hw * 0.3, Math.min(top, box.y1 + 1) - 0.02 * h); g.closePath(); g.fill();
      }, tones[k % 2], { rim: 1, lip: 0.7, depth: 1 });
      const nh = (Math.min(top, box.y1) - yb) * 0.6;
      P.draw((g) => { for (const [col, m] of [[pale, 5 + Math.round(hw / box.w * 8)], [dark, 3 + Math.round(hw / box.w * 6)]]) { g.fillStyle = col;
        for (let i = 0; i < m; i++) { const u = (r() - 0.5) * 1.5; fillLeaf(g, cx + u * hw * 0.8, yb + dep * 1.5 + r() * nh * 0.7, nh * (0.32 + r() * 0.14), -PI / 2 + u * 0.55 + (r() - 0.5) * 0.25, 0.2); } } });
    });
    if (face) { const t0 = tr[0], fy = t0.yb + (t0.top - t0.yb) * 0.46, fs = Math.min(w * 0.3, (t0.top - t0.yb) * 0.46);   // the monkey in the tree
      P.layer((g) => { g.beginPath(); g.ellipse(cx, fy, fs * 0.78, fs, 0, 0, TAU); g.fill(); }, C.fur, { rim: 0.8, lip: 0.8, shadow: 0.9 });
      P.layer((g) => { g.beginPath(); g.ellipse(cx - fs * 0.26, fy - fs * 0.1, fs * 0.3, fs * 0.42, 0.2, 0, TAU); g.ellipse(cx + fs * 0.26, fy - fs * 0.1, fs * 0.3, fs * 0.42, -0.2, 0, TAU); g.ellipse(cx, fy - fs * 0.36, fs * 0.34, fs * 0.3, 0, 0, TAU); g.fill(); }, C.face, { lip: 0.5, shadow: 0.4, depth: 0.5 });
      P.draw((g) => { g.fillStyle = C.ink; g.beginPath(); g.ellipse(cx - fs * 0.24, fy - fs * 0.12, fs * 0.07, fs * 0.1, 0, 0, TAU); g.ellipse(cx + fs * 0.24, fy - fs * 0.12, fs * 0.07, fs * 0.1, 0, 0, TAU); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = fs * 0.06; g.lineCap = 'round'; g.beginPath(); g.arc(cx, fy + fs * 0.02, fs * 0.24, 1.15 * PI, 1.85 * PI); g.stroke();
        g.fillStyle = rgba(C.peachRed, 0.5); g.beginPath(); g.ellipse(cx - fs * 0.4, fy + fs * 0.18, fs * 0.12, fs * 0.08, 0, 0, TAU); g.ellipse(cx + fs * 0.4, fy + fs * 0.18, fs * 0.12, fs * 0.08, 0, 0, TAU); g.fill(); }); }
    P.innerShade(shade(c, -0.6), { alpha: 0.32, blurPx: 10 });
  };
  return crossCard(pineOutline(tr, h, w), { ...base(paper, seed), paint });
}

/** Bamboo clump: a cross of three fat canes with node rings and fat leaves. */
export function bamboo(seed, paper, { h = 9.5, w = 4.2 } = {}) {
  const r = rng(seed), canes = [[-w * 0.3, 0.74, -0.07], [0.05 * w, 1, 0.02], [w * 0.33, 0.84, 0.09]].map(([x, f, lean]) => ({ x, top: h * f, lean, bw: 0.36 + r() * 0.1 }));
  const leaves = []; for (const c of canes) for (let k = 0; k < 5; k++) { const t = 0.4 + 0.55 * (k / 5) + r() * 0.06; leaves.push({ x: c.x + c.lean * c.top * t, y: c.top * t, a: (k % 2 ? 0.5 : PI - 0.5) + (r() - 0.5) * 0.7, L: w * (0.26 + r() * 0.1) }); }
  const pts = fromDrawing((g) => { D.ell(g, 0, 0.34, w * 0.52, 0.34); for (const c of canes) { g.save(); g.translate(c.x, 0); g.rotate(-c.lean); D.rect(g, -c.bw / 2, 0, c.bw, c.top, c.bw * 0.45); g.restore(); } for (const q of leaves) fillLeaf(g, q.x, q.y, q.L, q.a, 0.26); }, { w: w + 3.2, h: h + 1.8 });   // a clump base joins the canes
  const paint = (P) => {
    const { box, r } = P, c = C.bamboo;
    P.gradient(shade(c, 0.14), shade(c, -0.12), 0.5); P.felt(1); speck(P, c);
    for (const [tone, pick] of [[C.leafDark, 0], [C.leafLight, 1]]) P.layer((g) => { for (let i = pick; i < leaves.length; i += 2) fillLeaf(g, leaves[i].x, leaves[i].y, leaves[i].L, leaves[i].a, 0.26); }, tone, { lip: 0.7, depth: 0.8 });
    P.layer((g) => { for (const cn of canes) for (let y = 0.9; y < cn.top; y += 0.95 + r() * 0.25) { g.save(); g.translate(cn.x, 0); g.rotate(-cn.lean); g.fillRect(-cn.bw * 0.56, y, cn.bw * 1.12, 0.11); g.restore(); } }, C.bambooDark, { lip: 0.4, shadow: 0.6, depth: 0.5 });
    P.draw((g) => { g.fillStyle = rgba('#fff6dc', 0.5); for (const cn of canes) { g.save(); g.translate(cn.x - cn.bw * 0.2, 0); g.rotate(-cn.lean); g.fillRect(-0.03, 0, 0.06, cn.top); g.restore(); } });
    P.layer((g) => D.ell(g, 0, 0.3, w * 0.5, 0.3), C.leafDark, { rim: 0.7, lip: 0.5, shadow: 0.6 });   // the clump's foot
    P.innerShade(shade(c, -0.6), { alpha: 0.28, blurPx: 10 });
  };
  return crossCard(pts, { ...base(paper, seed), paint });
}

/** Palm: a curved fat trunk carrying six drooping fronds; a cross. */
export function palm(seed, paper, { h = 8.5, w = 7.5 } = {}) {
  const r = rng(seed), top = { x: w * 0.1, y: h * 0.6 }, fr = [];
  for (let i = 0; i < 6; i++) { const a = -0.35 + i / 5 * (PI + 0.7); fr.push({ a: a + (r() - 0.5) * 0.2, L: w * (0.42 + r() * 0.08), t: i % 2 }); }
  const pts = fromDrawing((g) => { fillLimb(g, -w * 0.22, 0, -w * 0.2, h * 0.32, top.x, top.y, 0.95, 0.62); for (const f of fr) fillLeaf(g, top.x, top.y, f.L, f.a, 0.2); }, { w: w + 0.6, h: h + 0.5 });
  const paint = (P) => {
    const { box, r } = P, c = C.leaf;
    P.gradient(shade(c, 0.12), shade(c, -0.12), 0.5); P.felt(1); speck(P, c);
    for (const [tone, t] of [[C.leafDark, 0], [C.leafLight, 1]]) P.layer((g) => { for (const f of fr) if (f.t === t) fillLeaf(g, top.x, top.y, f.L, f.a, 0.2); }, tone, { lip: 0.7, depth: 0.8 });
    P.draw((g) => { g.strokeStyle = rgba(shade(C.leafDark, -0.3), 0.5); g.lineWidth = 0.05; for (const f of fr) { g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x + Math.cos(f.a) * f.L * 0.9, top.y + Math.sin(f.a) * f.L * 0.9); g.stroke(); } });
    P.layer((g) => { g.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12, x = (1 - t) * (1 - t) * -w * 0.22 + 2 * (1 - t) * t * -w * 0.2 + t * t * top.x, y = t * t * 0 + 2 * (1 - t) * t * h * 0.32 + t * t * top.y; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = 0.9; g.lineCap = 'round'; g.stroke(); }, C.wood, { rim: 1, lip: 0.8, depth: 0.9 });
    P.layer((g) => { const at = (t) => [(1 - t) * (1 - t) * -w * 0.22 + 2 * (1 - t) * t * -w * 0.2 + t * t * top.x, 2 * (1 - t) * t * h * 0.32 + t * t * top.y];
      for (let t = 0.1; t < 0.98; t += 0.08) { const [x, y] = at(t); g.save(); g.translate(x, y); g.rotate(-0.45 + t * 0.8); g.fillRect(-0.42, 0, 0.84, 0.09); g.restore(); } }, C.woodDark, { lip: 0.3, shadow: 0.5, depth: 0.4 });
    P.layer((g) => { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(top.x - 0.3 + i * 0.32, top.y - 0.35 - (i % 2) * 0.2, 0.24, 0, TAU); g.fill(); } }, C.woodDark, { lip: 0.7, depth: 0.6 });
    P.innerShade(shade(c, -0.6), { alpha: 0.3, blurPx: 10 });
  };
  return crossCard(pts, { ...base(paper, seed), paint });
}

/** Hill or ridge sail (nested in a stack: the back one tallest, each nearer one lower and lighter). */
export function hill(seed, paper, { w = 16, h = 4, base: col = C.moss, crest = C.mossLight, trees = 7, treeCol = C.mossDark, bumps = 2, px = 30 } = {}) {
  const r = rng(seed), pts = shape.hill(r, { w, h, bumps });
  const paint = (P) => {
    const { box, r } = P;
    P.gradient(shade(col, 0.14), shade(col, -0.14), 0.25); P.felt(1);
    P.marks('hatch', { color: shade(col, -0.3), alpha: 0.12, size: 0.05, angle: 0.2 });
    P.layer((g) => { g.beginPath(); let first = true; for (const [x, y] of pts) { if (y < box.y0 + 1e-6) { first = true; continue; } if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); } g.lineWidth = Math.min(h * 0.18, 0.9); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }, crest, { rim: 0, lip: 0.8, shadow: 0.8, shade: 0 });
    P.layer((g) => g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, h * 0.2), shade(col, -0.15), { rim: 0, lip: 0.5, shadow: 1, shade: 0.3 });
    P.draw((g) => { for (let i = 0; i < trees; i++) { const t = 0.08 + 0.84 * r(), x = box.x0 + box.w * t, y = box.y0 + h * (0.16 + 0.26 * r()), s = Math.max(h * 0.09, 0.36) * (0.8 + r() * 0.4);
      g.fillStyle = rgba(C.bark, 0.85); g.fillRect(x - s * 0.09, y - s * 0.25, s * 0.18, s * 0.5); g.fillStyle = rgba(treeCol, 0.9); fillLeaf(g, x, y + s * 0.1, s * 2.1, PI / 2, 0.36); } });
    P.innerShade(shade(col, -0.6), { alpha: 0.32, blurPx: 14, dy: -0.06 });
  };
  return makeCard(pts, { ...base(paper, seed, px), paint });
}

/** A mountain range with rounded peaks and concave flanks: the tall forward-folded backdrop of a spread. */
export function mountainOutline(seed, { w, h, peaks = 3 } = {}) {
  const r = rng(seed), pk = [];
  for (let i = 0; i < peaks; i++) pk.push({ c: -w / 2 + w * (i + 0.5 + (r() - 0.5) * 0.3) / peaks, hh: h * (0.6 + r() * 0.4), ww: (w / peaks) * (0.58 + r() * 0.25) });
  pk.reduce((a, b) => (b.hh > a.hh ? b : a)).hh = h;
  const P = [], n = 90;
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + w * i / n; let y = 0;
    for (const p of pk) { const u = (x - p.c) / p.ww; if (Math.abs(u) < 1) y = Math.max(y, p.hh * Math.pow(1 - u * u, 0.6)); }
    const edge = Math.sin((Math.PI / 2) * Math.min(1, Math.min(i, n - i) / n * 9));
    P.push([x, Math.max(h * 0.16, y * (0.55 + 0.45 * edge)) + Math.sin(i * 1.7 + r()) * h * 0.012]);
  }
  return [[-w / 2, 0], ...P, [w / 2, 0]];
}
/** The horizon of the open sea: a low wide strip (the forward-folded backdrop of that spread) of pale sky over a
 *  dark line of sea, its top a slow swell; the sun and the clouds are glued behind its top edge. clip as mountain. */
export function horizonStrip(seed, paper, { w = 23.9, h = 5, clip = 0 } = {}) {
  const r = rng(seed), pts = [[-w / 2, 0]];
  for (let i = 0; i <= 24; i++) pts.push([-w / 2 + w * i / 24, h * (0.9 + 0.1 * Math.sin(i * 0.9 + r() * 0.3))]);
  pts.push([w / 2, 0]);
  const paint = (P) => {
    const { box } = P;
    P.gradient(mix(C.sky, C.pageA, 0.3), mix(C.sky, '#ffffff', 0.2), 0.1); P.felt(0.8);
    P.layer((g) => g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, h * 0.3 + 0.3), mix(C.waterDeep, C.sky, 0.25), { rim: 0.5, lip: 0.4, shadow: 0.6 });   // the far sea
    P.marks('wave', { color: rgba(C.foam, 0.5), alpha: 0.6, size: 0.02, density: 0.8, region: { x0: box.x0, y0: 0.1, x1: box.x1, y1: h * 0.28 } });
    P.innerShade(C.waterDeep, { alpha: 0.2, blurPx: 17 });
  };
  return sharedCard(JSON.stringify(['horizon', seed, w, h, clip]), (materials) => makeCard(pts, { ...base(paper, seed, 40), paint, geomPts: clip ? clipHalf(pts, clip) : null, materials }));
}
/** A mountain range. clip: +1 / -1 keeps one side of x = 0 (geomPts) with the WHOLE print, so the two halves of a
 *  backdrop that meets at the gutter rise as one range and show no cut edge where they fold. */
export function mountain(seed, paper, { w = 23, h = 14, peaks = 3, base: col = C.moss, crest = C.mossLight, rock = C.stone, trees = 14, waterfall = false, px = 40, clip = 0 } = {}) {
  const pts = mountainOutline(seed, { w, h, peaks });
  const paint = (P) => {
    const { box, r } = P;
    P.gradient(shade(col, 0.1), shade(col, -0.16), 0.3); P.felt(1); speck(P, col);
    // rock faces: darker angular patches turned from the key, a paler lit one
    for (let i = 0; i < 5; i++) { const x = box.x0 + box.w * (0.12 + 0.76 * r()), y = box.y0 + h * (0.2 + 0.4 * r()), s = h * (0.14 + r() * 0.12);
      P.layer([[x - s, y], [x - s * 0.3, y + s * 1.3], [x + s * 0.5, y + s * 1.6], [x + s * 0.9, y + s * 0.5], [x + s * 0.2, y - s * 0.2]], shade(rock, i % 2 ? -0.2 : 0.08), { lip: 0.5, shadow: 0.7, shade: 0.3, depth: 0.8 }); }
    P.layer((g) => { g.beginPath(); let first = true; for (const [x, y] of pts) { if (y < box.y0 + 1e-6) { first = true; continue; } if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); } g.lineWidth = Math.min(h * 0.1, 1.1); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }, crest, { rim: 0, lip: 0.9, shadow: 0.9, shade: 0 });
    P.draw((g) => { for (let i = 0; i < trees; i++) { const t = 0.04 + 0.92 * r(), x = box.x0 + box.w * t, y = box.y0 + h * (0.05 + 0.22 * r()), s = Math.max(h * 0.045, 0.36) * (0.8 + r() * 0.4);
      g.fillStyle = rgba(shade(col, -0.5), 0.9); fillLeaf(g, x, y, s * 2.2, PI / 2, 0.36); } });
    if (waterfall) { const fx = box.x0 + box.w * 0.62, fy = box.y0 + h * 0.5;
      P.layer(rrect(fx - 0.45, box.y0 - 0.2, 0.9, fy - box.y0 + 0.2, 0.4), C.foam, { lip: 0.8, shadow: 0.8, depth: 0.6 });
      P.draw((g) => { g.strokeStyle = rgba(C.water, 0.6); g.lineWidth = 0.07; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(fx - 0.3 + i * 0.12, fy - r() * 0.6); g.lineTo(fx - 0.34 + i * 0.13, box.y0 + 0.2); g.stroke(); }
        g.fillStyle = C.foam; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(fx - 0.5 + i * 0.26, box.y0 + 0.25, 0.22, 0, TAU); g.fill(); } }); }
    P.innerShade(shade(col, -0.6), { alpha: 0.34, blurPx: 18 * px / 24, dy: -0.05 });
  };
  return sharedCard(JSON.stringify(['mountain', seed, w, h, peaks, col, crest, rock, trees, waterfall, px, clip]), (materials) => makeCard(pts, { ...base(paper, seed, px), paint, geomPts: clip ? clipHalf(pts, clip) : null, materials,
    folds: clip ? (a, b, c, d) => (Math.abs(b) < 1e-3 && Math.abs(d) < 1e-3) || (Math.abs(a) < 1e-3 && Math.abs(c) < 1e-3) : 'bottom' }));
}

// ---- rocks, bushes, flowers, grass ----------------------------------------------------------------------------------------
/** Rock as folded card: a lit face, a darker facet turned from the key, a crease band, speckle, an optional moss cap
 *  and a crack printed down the middle line (the stone egg splitting). */
function rockPaint(seed, { stone = C.stone, moss = true, crack = false } = {}) {
  const r = rng(seed * 13 + 5);
  return (P) => {
    const { box } = P, c = stone;
    P.gradient(shade(c, 0.14), shade(c, -0.04), 0.6); P.felt(1.2);
    const line = (x) => [[x, box.y1 + 1], [x + box.w * 0.12, box.y0 + box.h * 0.62], [x + box.w * 0.2, box.y0 + box.h * 0.34], [x + box.w * 0.32, box.y0 - 1]];
    const a0 = box.x0 + box.w * (0.36 + r() * 0.1), b0 = a0 + box.w * (0.15 + r() * 0.05);
    P.layer([...line(b0), [box.x1 + 1, box.y0 - 1], [box.x1 + 1, box.y1 + 1]], shade(c, -0.08), { lip: 0, shadow: 0, shade: 0.3, felt: 1.2 });
    P.layer([...line(a0), ...line(b0).reverse()], shade(c, -0.32), { lip: 0, shadow: 0.5, shade: 0.3, felt: 1.2 });
    P.marks('dot', { color: shade(c, -0.5), alpha: 0.5, size: 0.03, density: 0.5 }); P.marks('dot', { color: shade(c, 0.45), alpha: 0.45, size: 0.025, density: 0.3 });
    if (moss) P.layer(shape.mound(r, { w: box.w * 0.6, h: box.h * 0.2, lobes: 6, depth: 0.25 }).map(([x, y]) => [x + box.x0 + box.w * 0.38, box.y1 - box.h * 0.16 + y]), C.mossLight, { rim: 0.7 });
    if (crack) P.draw((g) => { g.strokeStyle = rgba(C.stoneInk, 0.85); g.lineWidth = 0.09; g.lineJoin = 'round'; g.beginPath(); let y = box.y0; g.moveTo((r() - 0.5) * 0.1, y);
      while (y < box.y1 - 0.3) { y += box.h * (0.12 + r() * 0.1); g.lineTo((r() - 0.5) * 0.9, y); } g.stroke();
      for (let i = 0; i < 3; i++) { const yy = box.y0 + box.h * (0.3 + i * 0.2); g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, yy); g.lineTo((i % 2 ? -1 : 1) * (0.5 + r() * 0.5), yy + 0.25); g.stroke(); } });
    P.innerShade(shade(c, -0.65), { alpha: 0.32, blurPx: 10 });
  };
}
export function rock(seed, paper, { w = 3.2, h = 2, moss = true, lobes = 7, round = false, stone = C.stone, half = false, px = 36 } = {}) {
  const r = rng(seed);
  const pts = round ? shape.mound(r, { w, h, lobes: 9, depth: 0.05 }) : shape.mound(r, { w, h, lobes, depth: 0.11 });
  const o = { ...base(paper, seed, px), paint: rockPaint(seed, { stone, moss }) };
  if (half) return crossCard(pts, { ...o, halves: 'back', second: { scale: 0.8 } });   // a half cross: hidden depth behind the face
  return makeCard(pts, o);
}
/** One half of the stone egg as it bursts: the whole outline printed with its crack on the middle line, the card cut
 *  at x = 0 (geomPts), so the two halves rise apart with the crack printed along the cut. */
export function splitStone(seed, paper, { w = 4.6, h = 4.3, side = 1 } = {}) {
  const r = rng(seed), pts = shape.mound(r, { w, h, lobes: 9, depth: 0.05 });
  return makeCard(pts, { ...base(paper, seed), paint: rockPaint(seed, { moss: false, crack: true }), back: 'mirror', geomPts: clipHalf(pts, side) });
}

export function bush(seed, paper, { w = 3.4, h = 1.8, leaf = C.leaf, flowers = 4, petal = C.blossom, fan = false, berries = 0 } = {}) {
  const r = rng(seed), pts = shape.mound(r, { w, h, lobes: 6, depth: 0.14 });
  const paint = (P) => {
    const { box, r } = P, cx = (box.x0 + box.x1) / 2, inner = mix(leaf, '#efdcae', 0.6);
    P.gradient(shade(leaf, 0.12), shade(leaf, -0.14), 0.4); P.felt(1); speck(P, leaf);
    P.layer(shape.mound(r, { w: box.w * 0.72, h: box.h * 0.68, lobes: 5, depth: 0.12 }).map(([x, y]) => [x + cx, y + box.y0]), inner, { rim: 0.8, lip: 0.8 });
    const fl = []; for (let i = 0; i < flowers; i++) fl.push([cx + box.w * 0.68 * ((i + 0.5) / flowers - 0.5) + (r() - 0.5) * 0.2, box.y0 + box.h * (0.42 + r() * 0.36), Math.min(0.5, box.w * (0.09 + r() * 0.02))]);
    P.layer((g) => { for (const [x, y, s] of fl) flower(g, x, y, s, petal, null); }, petal, { lip: 0.6, depth: 0.75 });
    P.draw((g) => { g.fillStyle = C.blossomHeart; for (const [x, y, s] of fl) { g.beginPath(); g.arc(x, y, s * 0.24, 0, TAU); g.fill(); } });
    if (berries) P.layer((g) => { g.fillStyle = C.peachRed; for (let i = 0; i < berries; i++) { const x = cx + (r() - 0.5) * box.w * 0.7, y = box.y0 + box.h * (0.25 + r() * 0.5); for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * 0.4, y + (r() - 0.5) * 0.4, 0.1, 0, TAU); g.fill(); } } }, C.peachRed, { lip: 0.7, depth: 0.6 });
    P.layer((g) => { for (const [col, m, sp] of [[shade(C.grassInk, 0.1), 5, 1], [C.leafLight, 3, 0.7]]) { g.fillStyle = col; for (let i = 0; i < m; i++) { const u = (i + 0.5) / m - 0.5; fillLeaf(g, cx + u * box.w * 0.8 * sp, box.y0 - 0.04, box.h * (0.3 + r() * 0.12), PI / 2 - u * 1.2 + (r() - 0.5) * 0.25, 0.2); } } }, C.grassInk, { lip: 0.7, depth: 0.75 });
    P.innerShade(shade(leaf, -0.6), { alpha: 0.3, blurPx: 10 });
  };
  return fan ? fanCard(pts, { ...base(paper, seed), paint }) : makeCard(pts, { ...base(paper, seed), paint });
}

export function grass(seed, paper, { w = 1.5, h = 0.8 } = {}) {
  const r = rng(seed), blades = []; for (let i = 0; i < 6; i++) blades.push({ u: (i + 0.5) / 6 - 0.5, L: h * (0.7 + r() * 0.4), a: PI / 2 + ((i + 0.5) / 6 - 0.5) * 1.3 + (r() - 0.5) * 0.2, t: i % 2 });
  const pts = fromDrawing((g) => { for (const b of blades) fillLeaf(g, b.u * w * 0.7, 0, b.L, b.a, 0.2); }, { w: w + 0.3, h: h + 0.2 });
  const paint = (P) => { const { box, r } = P, c = C.mossDark;
    P.gradient(shade(c, 0.1), shade(c, -0.1), 0.4); P.felt(0.8);
    for (const [tone, t] of [[C.mossLight, 0], [C.moss, 1]]) P.layer((g) => { for (const b of blades) if (b.t === t) fillLeaf(g, b.u * w * 0.7, 0, b.L, b.a, 0.2); }, tone, { lip: 0.6, depth: 0.5 });
    P.innerShade(shade(c, -0.6), { alpha: 0.25, blurPx: 6 }); };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

export function flowers(seed, paper, { w = 1.7, h = 1.5, petal = C.peachRed, heart = C.blossomHeart } = {}) {
  const r = rng(seed), heads = []; for (let i = 0; i < 4; i++) heads.push({ x: w * ((i + 0.5) / 4 - 0.5) * 0.8, y: h * (0.5 + r() * 0.45), s: w * (0.16 + r() * 0.03) });
  const pts = fromDrawing((g) => { for (const q of heads) { fillLimb(g, q.x * 0.3, 0, (q.x * 0.3 + q.x) / 2, q.y * 0.5, q.x, q.y, 0.1, 0.05); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.beginPath(); g.ellipse(q.x + Math.cos(a) * q.s * 0.55, q.y + Math.sin(a) * q.s * 0.55, q.s * 0.52, q.s * 0.38, a, 0, TAU); g.fill(); } } fillLeaf(g, -w * 0.1, 0.05, h * 0.5, 0.9, 0.25); }, { w: w + 0.3, h: h + 0.2 });
  const paint = (P) => { const { box } = P;
    P.gradient(shade(C.grassInk, 0.12), shade(C.grassInk, -0.1), 0.4); P.felt(0.8);
    P.layer((g) => { for (const q of heads) flower(g, q.x, q.y, q.s, petal, null); }, petal, { lip: 0.6, depth: 0.6 });
    P.draw((g) => { g.fillStyle = heart; for (const q of heads) { g.beginPath(); g.arc(q.x, q.y, q.s * 0.22, 0, TAU); g.fill(); } });
    P.innerShade('#2a4a1a', { alpha: 0.25, blurPx: 6 }); };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

// ---- water and sky --------------------------------------------------------------------------------------------------------
export function wave(seed, paper, { w = 14, h = 1.3, crests = 7, deep = false } = {}) {
  const r = rng(seed), pts = shape.waves(r, { w, h, crests });
  const c = deep ? C.waterDeep : C.water;
  const paint = (P) => {
    const { box, r } = P;
    P.gradient(shade(c, 0.16), shade(c, -0.14), 0.35); P.felt(1);
    P.layer((g) => { g.beginPath(); let first = true; for (const [x, y] of pts) { if (y < box.y0 + 1e-6) { first = true; continue; } if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); } g.lineWidth = Math.min(h * 0.3, 0.42); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }, C.foam, { rim: 0, lip: 0.8, shadow: 1, shade: 0 });
    P.marks('wave', { color: rgba('#fff8e6', 0.6), alpha: 0.7, size: 0.09, density: 0.7 });
    P.layer((g) => g.fillRect(box.x0 - 1, box.y0 - 1, box.w + 2, h * 0.28), shade(c, -0.18), { rim: 0, lip: 0, shadow: 0, shade: 0.4 });
    P.innerShade(shade(c, -0.6), { alpha: 0.25, blurPx: 8 });
  };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

/** Sky things on a paper stalk (the one place the style allows them: a literal book): a cloud, the sun or the moon. */
export function skyThing(seed, paper, { kind = 'cloud', h = 10, w = 5, stalk: withStalk = true } = {}) {
  // withStalk: on a paper tab from the page; without: a blob sitting on y = 0, to glue behind (or in front of) a backdrop
  const r = rng(seed), rad = w / 2, stalk = withStalk ? { w: 0.22, base: 0 } : undefined, low = kind === 'cloudLow';
  const top = (f) => (withStalk ? h - rad * f : rad * f);
  const pts = kind === 'sun' ? shape.radial(r, { cx: 0, cy: top(0.78), rx: rad * 0.9, ry: rad * 0.9, lobes: 12, depth: 0.24, spiky: true, stalk })
    : kind === 'moon' ? shape.radial(r, { cx: 0, cy: top(0.8), rx: rad * 0.8, ry: rad * 0.8, lobes: 10, depth: 0.025, wobble: 0.01, stalk })
      : low ? shape.radial(r, { cx: 0, cy: h * 0.5, rx: rad, ry: h * 0.5, lobes: 7, depth: 0.16 })
        : shape.radial(r, { cx: 0, cy: top(0.55), rx: rad, ry: rad * 0.6, lobes: 6, depth: 0.14, stalk });
  const paint = (P) => {
    const { box } = P, cy = low ? h * 0.5 : top(0.6);
    if (kind === 'sun') {
      P.gradient(shade(C.sun, 0.12), shade(C.sun, -0.08), 0.5); P.felt(0.8);
      P.layer((g) => { g.beginPath(); g.arc(0, top(0.78), rad * 0.58, 0, TAU); g.fill(); }, shade(C.sun, 0.3), { rim: 0.8, lip: 0.8, shadow: 0.8 });
      P.marks('dot', { color: rgba(C.sunDeep, 0.5), alpha: 0.5, size: 0.03, density: 0.4 });
    } else if (kind === 'moon') {
      P.gradient(shade(C.moon, 0.08), shade(C.moon, -0.08), 0.4); P.felt(0.8);
      P.layer((g) => { g.beginPath(); g.arc(0, top(0.8), rad * 0.74, 0, TAU); g.fill(); }, C.moon, { rim: 0.8, lip: 0.8, shadow: 0.6 });
      P.layer((g) => { g.beginPath(); g.arc(rad * 0.22, top(0.86), rad * 0.6, 0, TAU); g.fill(); }, mix(C.moon, '#cfd6df', 0.55), { lip: 0, shadow: 0, shade: 0, rim: 0 });
      P.draw((g) => { g.fillStyle = rgba('#d9c79a', 0.6); for (const [x, y, s] of [[-0.35, 0.3, 0.14], [0.1, -0.2, 0.1], [-0.1, 0.55, 0.08]]) { g.beginPath(); g.arc(x, top(0.8) + y, s, 0, TAU); g.fill(); } });
    } else {
      P.gradient(shade(C.cloud, 0.06), mix(C.cloud, C.cloudShade, 0.35), 0.5); P.felt(0.7);
      P.draw((g) => { g.fillStyle = rgba(C.cloudShade, 0.7); g.beginPath(); g.ellipse(0, cy - rad * 0.32, rad * 0.78, rad * 0.16, 0, 0, TAU); g.fill();
        g.fillStyle = rgba('#ffffff', 0.55); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-rad * 0.5 + i * rad * 0.34, cy + rad * (0.1 + (i % 2) * 0.18), rad * 0.16, rad * 0.07, 0.2, 0, TAU); g.fill(); } });
      P.innerShade(C.cloudShade, { alpha: 0.35, blurPx: 12, dy: -0.08 });
    }
    // the paper stalk: a pale strip with two ink lines
    if (stalk) P.layer((g) => g.fillRect(-0.11, box.y0 - 1, 0.22, h - rad * 0.9), C.pageA, { rim: 0.5, lip: 0.4, shadow: 0.5 });   // a pale paper tab
  };
  return makeCard(pts, { ...base(paper, seed, 40), paint, folds: ['bottom'] });
}

/** A sheet of falling water: white and aqua streaks down a tall card, foam where it lands. */
export function waterfall(seed, paper, { w = 7, h = 9.5, n = 9 } = {}) {
  const r = rng(seed), pts = fromDrawing((g) => { g.beginPath(); g.moveTo(-w / 2, 0); for (let i = 0; i < 12; i++) { const x = -w / 2 + w * i / 12; g.quadraticCurveTo(x + w / 24, 0.34 + r() * 0.2, x + w / 12, 0.06); } g.lineTo(w / 2 + 0.05, h); g.lineTo(-w / 2 - 0.05, h); g.closePath(); g.fill(); }, { w: w + 0.8, h: h + 0.3 });
  const streaks = Array.from({ length: n }, (_, i) => ({ x: -w / 2 + w * (i + 0.5) / n + (r() - 0.5) * 0.3, wd: 0.16 + r() * 0.26, y1: h * (0.75 + r() * 0.25), t: i % 3 }));
  const paint = (P) => {
    const { box, r } = P;
    P.gradient(C.waterLight, mix(C.water, '#ffffff', 0.3), 0.2); P.felt(0.8);
    P.layer((g) => { for (const s of streaks) if (s.t !== 1) fillLimb(g, s.x, 0.1, s.x + (r() - 0.5) * 0.2, h * 0.5, s.x + (r() - 0.5) * 0.15, s.y1, s.wd, s.wd * 0.5); }, C.foam, { lip: 0.7, shadow: 0.6, depth: 0.6 });
    P.draw((g) => { g.strokeStyle = rgba(C.water, 0.55); g.lineCap = 'round'; for (const s of streaks) if (s.t === 1) { g.lineWidth = s.wd * 0.8; g.beginPath(); g.moveTo(s.x, 0.3); g.quadraticCurveTo(s.x + 0.15, h * 0.5, s.x, s.y1); g.stroke(); } });
    P.layer((g) => { for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-w / 2 + w * (i + 0.5) / 7 + (r() - 0.5) * 0.3, 0.3 + r() * 0.35, 0.3 + r() * 0.2, 0, TAU); g.fill(); } }, '#fffaf0', { lip: 0.9, shadow: 0.9, depth: 0.7 });
    P.innerShade(C.water, { alpha: 0.2, blurPx: 10 });
  };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

/** Golden light beams (the stone monkey's eyes): two rays with a star at the tip; a lit pane that glows. */
/** Light bursting from the split stone: a fan of seven tapering paper strips, gold and cream, standing on one hinge. */
export function rays(seed, paper, { w = 7, h = 11.5, n = 7 } = {}) {
  const g = new THREE.Group(); g.name = 'rays';
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5, a = u * 0.9, L = h * (1 - Math.abs(u) * 0.38), wt = w * 0.085;
    const pts = [[-0.24, 0], [0.24, 0], [wt, L * 0.9], [0, L], [-wt, L * 0.9]];
    const paint = (P) => { P.gradient(shade(C.sun, 0.15), shade(C.gold, 0.02), 0.3); P.felt(0.5); P.innerShade(shade(C.gold, -0.3), { alpha: 0.22, blurPx: 6 }); };
    const m = makeCard(pts, { ...base(paper, seed + i, 36), paint, glow: 0.8 }); m.rotation.z = a; m.position.x = Math.sin(a) * 0.35; m.name = `ray ${i}`; g.add(m);
  }
  g.userData.glow = true; return g;
}

/** A pile of peaches on the ground: a lobed mound carrying fat peaches with a blush and a leaf. */
export function peachPile(seed, paper, { w = 2.3, h = 1.1 } = {}) {
  const r = rng(seed), pts = shape.mound(r, { w, h, lobes: 6, depth: 0.2 });
  const paint = (P) => {
    const { box, r } = P;
    P.gradient(C.peach, shade(C.peach, -0.15), 0.4); P.felt(1);
    const ps = [[-0.3, 0.34], [0.28, 0.32], [-0.02, 0.7], [0.56, 0.3]].map(([u, v]) => [box.x0 + box.w * (0.5 + u * 0.8), box.y0 + box.h * v]);
    P.layer((g) => { for (const [x, y] of ps) { g.beginPath(); g.arc(x - 0.15, y, 0.32, 0, TAU); g.arc(x + 0.15, y, 0.32, 0, TAU); g.fill(); } }, C.peach, { rim: 0.8, lip: 0.9, shadow: 0.9 });
    P.draw((g) => { for (const [x, y] of ps) { g.fillStyle = rgba(C.peachRed, 0.45); g.beginPath(); g.ellipse(x - 0.2, y - 0.05, 0.15, 0.19, 0.3, 0, TAU); g.fill();
      g.strokeStyle = rgba(C.peachDeep, 0.5); g.lineWidth = 0.03; g.beginPath(); g.moveTo(x, y + 0.3); g.quadraticCurveTo(x - 0.05, y + 0.08, x + 0.02, y - 0.2); g.stroke();
      g.fillStyle = C.leafDark; fillLeaf(g, x + 0.05, y + 0.3, 0.34, 0.5); } });
    P.innerShade(shade(C.peach, -0.6), { alpha: 0.3, blurPx: 6 });
  };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

// ---- built things ---------------------------------------------------------------------------------------------------------
/** A hanging paper lantern on a post: a cross; its panes glow (spread 8, 10). */
export function lantern(seed, paper, { h = 4.8 } = {}) {
  const pts = fromDrawing((g) => { D.rect(g, -0.22, 0, 0.44, h * 0.62, 0.12); D.rect(g, -0.95, h * 0.58, 1.9, 0.22, 0.1); D.rect(g, -0.05, h * 0.5, 0.1, 0.2); D.ell(g, 0, h * 0.78, 0.95, h * 0.2); D.rect(g, -0.5, h * 0.93, 1.0, 0.16, 0.06); }, { w: 2.4, h: h + 0.3 });
  const paint = (P) => {
    const { box } = P, cy = h * 0.78;
    P.gradient(shade(C.wood, 0.1), shade(C.wood, -0.12), 0.5); P.felt(0.8);
    P.layer((g) => g.fillRect(-0.85, h * 0.6, 1.7, 0.15), shade(C.wood, -0.1), { lip: 0.6, shadow: 0.6 });
    P.layer((g) => { D.rect(g, -0.5, h * 0.94, 1.0, 0.16); D.rect(g, -0.5, h * 0.6, 1.0, 0.14); }, C.woodDark, { lip: 0.7, depth: 0.6 });
    P.layer((g) => D.ell(g, 0, cy, 0.98, h * 0.2), C.lantern, { rim: 0.8, lip: 0.9, shadow: 0.9 });
    P.draw((g) => { g.strokeStyle = rgba(C.gold, 0.8); g.lineWidth = 0.05; for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(0, cy, 0.98 * Math.abs(Math.cos(i * 0.42)), h * 0.2, 0, 0, TAU); g.stroke(); } });
    P.layer((g) => { for (const x of [-0.36, 0.36]) D.ell(g, x, cy, 0.2, 0.3); }, '#ffe6a0', { lip: 0, shadow: 0, shade: 0, rim: 0 });
    P.glow((g) => { for (const x of [-0.36, 0.36]) D.ell(g, x, cy, 0.17, 0.27); });
  };
  const g = crossCard(pts, { ...base(paper, seed), paint, glow: 1.2 });
  g.userData.glow = true; return g;
}

/** The cave gate of 斜月三星洞: a stone facade with an arched doorway that runs down to the base (part of the outline,
 *  so the reader sees the cave through it), a paler frame of cut stone, a plaque with the name, a tiled roof. */
export function caveGate(seed, paper, { w = 13, h = 11.5, open = 2.3, archH = 6.6 } = {}) {
  const W = w / 2, aw = open / 2, cy = archH - aw;
  const arch = arcPts(0, cy, aw, aw, 0, PI, 14);                       // the right springing, over the top, to the left one
  const pts = [[-W - 0.7, 0], [-W - 0.7, h - 0.5], [-w * 0.2, h + 1.35], [0, h + 1.6], [w * 0.2, h + 1.35], [W + 0.7, h - 0.5], [W + 0.7, 0], [aw, 0], ...arch, [-aw, 0]];
  const paint = (P) => {
    const { box } = P;
    P.gradient(shade(C.stone, 0.1), shade(C.stone, -0.12), 0.3); P.felt(1.2); speck(P, C.stone);
    stones(P, { x0: box.x0 + 0.8, y0: 0.15, x1: box.x1 - 0.8, y1: h - 0.6 }, C.stone, { rows: 6 });
    P.layer([...arcPts(0, cy, aw + 0.55, aw + 0.55, 0, PI, 14), [-aw - 0.55, 0], [aw + 0.55, 0]], shade(C.stone, 0.24), { rim: 0.8, lip: 0.8, shadow: 0.9 });   // the doorway's frame
    P.layer(rrect(-2.95, archH + 0.3, 5.9, 1.5, 0.18), C.woodDark, { rim: 0.9, lip: 0.9, shadow: 1 });                          // the plaque
    P.layer(rrect(-2.78, archH + 0.44, 5.56, 1.22, 0.14), C.wood, { rim: 0.5, lip: 0.5, shadow: 0.4 });
    P.draw((g) => blit(g, textBlock({ lines: ['斜月三星洞'], size: 0.84, color: C.gold }), -2.36, archH + 0.6));
    P.layer([[-W - 0.6, h - 0.45], [-w * 0.2, h + 1.3], [0, h + 1.55], [w * 0.2, h + 1.3], [W + 0.6, h - 0.45]], shade(C.stone, -0.34), { rim: 1, lip: 0.9, shadow: 1 });   // the roof
    P.marks('scallop', { color: rgba('#f1ead6', 0.55), alpha: 0.7, size: 0.05, density: 1.2, region: { x0: -W - 0.4, y0: h - 0.4, x1: W + 0.4, y1: h + 1.2 } });
    P.layer((g) => { g.fillRect(-w * 0.22, h + 1.3, w * 0.44, 0.3); }, shade(C.stone, -0.5), { rim: 0.6, lip: 0.8, shadow: 0.8 });   // the ridge
    P.innerShade(shade(C.stone, -0.6), { alpha: 0.3, blurPx: 12 });
  };
  return makeCard(pts, { ...base(paper, seed, 34), paint });
}
/** The dark cave mouth behind the gate: a plain dark card with a lit lamp and steps printed. */
export function caveInside(seed, paper, { w = 9, h = 8 } = {}) {
  const rr = w / 2, cy = h - rr;
  const pts = [[-w / 2, 0], ...arcPts(0, cy, rr, rr, PI, 0, 16), [w / 2, 0]];
  const inner = (k) => [[-w / 2 + k, 0], ...arcPts(0, cy, rr - k, rr - k, PI, 0, 16), [w / 2 - k, 0]];
  const paint = (P) => {
    P.gradient('#2a2a26', '#141412', 0.3); P.felt(1.4);
    P.layer(inner(0.9), '#3a3630', { rim: 0.7, lip: 0.5, shadow: 0.9, depth: 0.8 });                    // a step of lit rock at the mouth
    P.layer(inner(1.7), '#1c1a18', { rim: 0.6, lip: 0.3, shadow: 0.9, depth: 0.8 });                   // the dark within
    P.glow((g) => { g.beginPath(); g.ellipse(0, h * 0.22, w * 0.17, h * 0.14, 0, 0, TAU); g.fill(); });  // a lamp deep inside
    P.marks('dot', { color: rgba('#000000', 0.35), alpha: 0.3, size: 0.05, density: 0.4 });
    P.innerShade('#000000', { alpha: 0.35, blurPx: 12 });
  };
  const m = makeCard(pts, { ...base(paper, seed, 30), paint, glow: 1.0 });
  m.userData.glow = true; return m;
}
/** The door leaf in the gateway, standing half open (a card on its own page hinge, turned from the gate). */
export function doorLeaf(seed, paper, { w = 2, h = 6.2 } = {}) {
  const pts = [...arcPts(0, h - w / 2, w / 2, w / 2, 0, PI, 12), [-w / 2, 0], [w / 2, 0]];
  const paint = (P) => {
    P.gradient(shade(C.wood, 0.1), shade(C.wood, -0.12), 0.3); P.felt(1);
    P.marks('hatch', { color: rgba(C.woodDark, 0.6), alpha: 0.5, size: 0.04, angle: 1.57, density: 0.5 });
    for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) P.layer((g) => g.fillRect(x - 0.07, 0, 0.14, h - 0.4), C.woodDark, { rim: 0.6, lip: 0.5, shadow: 0.6 });
    P.layer((g) => { for (const y of [h * 0.25, h * 0.72]) g.fillRect(-w / 2 + 0.2, y, w - 0.4, 0.14); }, C.gold, { rim: 0.6, lip: 0.7, shadow: 0.7 });
    P.layer((g) => { g.beginPath(); g.arc(w * 0.22, h * 0.46, 0.16, 0, TAU); g.fill(); }, C.gold, { lip: 0.8, shadow: 0.8, depth: 0.6 });
    P.innerShade(C.woodDark, { alpha: 0.3, blurPx: 8 });
  };
  return makeCard(pts, { ...base(paper, seed), paint });
}

/** A stone stele with a name cut down it (the fingerpost to the cave). chars: one string of 1-5 characters. */
export function stele(seed, paper, { w = 2.6, h = 3.9, chars = '斜月三星洞' } = {}) {
  const pts = [...arcPts(0, h - w / 2, w / 2, w / 2, 0, PI, 14), [w / 2, 0], [w / 2 + 0.35, 0], [w / 2 + 0.35, 0.45], [-w / 2 - 0.35, 0.45], [-w / 2 - 0.35, 0], [-w / 2, 0]];
  const paint = (P) => {
    P.gradient(shade(C.stone, 0.12), shade(C.stone, -0.1), 0.4); P.felt(1.2); speck(P, C.stone);
    P.layer(rrect(-w / 2 + 0.22, 0.55, w - 0.44, h - 1.0, 0.5), shade(C.stone, -0.18), { rim: 0.8, lip: 0.7, shadow: 0.8 });
    P.draw((g) => { [...chars].forEach((ch, i) => blit(g, textBlock({ lines: [ch], size: 0.66, color: C.stoneInk }), -0.36, h - 0.75 - i * 0.74)); });
    P.marks('dab', { color: rgba(C.mossDark, 0.5), alpha: 0.4, size: 0.05, density: 0.3, region: { x0: -w / 2, y0: 0.4, x1: w / 2, y1: h * 0.4 } });
    P.innerShade(shade(C.stone, -0.6), { alpha: 0.3, blurPx: 8 });
  };
  return makeCard(pts, { ...base(paper, seed), paint });
}

/** Low stone steps (nested parallel cards). */
export function steps(seed, paper, { w = 10, h = 0.9 } = {}) {
  const pts = rrect(-w / 2, 0, w, h, 0.14);
  const paint = (P) => {
    const { box } = P; P.gradient(shade(C.stone, 0.16), shade(C.stone, -0.06), 0.6); P.felt(1.2); speck(P, C.stone);
    P.layer((g) => g.fillRect(box.x0 + 0.1, h * 0.62, box.w - 0.2, h * 0.36), shade(C.stone, 0.22), { rim: 0.6, lip: 0.9, shadow: 0.5 });
    P.draw((g) => { g.strokeStyle = rgba(C.stoneInk, 0.35); g.lineWidth = 0.04; for (let x = box.x0 + 1.6; x < box.x1 - 0.5; x += 1.9) { g.beginPath(); g.moveTo(x, 0.05); g.lineTo(x, h * 0.6); g.stroke(); } });
    P.innerShade(shade(C.stone, -0.6), { alpha: 0.25, blurPx: 6 });
  };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

/** A cave wall: coursed stone with a lit lamp niche; glows. */
/** The back wall of the cave hall: a tall card of dark stone with lamp niches. clip: cut at the gutter into the two page
 *  halves of one print (like the mountain backdrop). window: { x, y } an arched window of night sky (absolute x). */
export function caveWall(seed, paper, { w = 22, h = 11, lamps = 2, window = null, clip = 0 } = {}) {
  const r = rng(seed), W = clip ? w * 2 : w;
  const pts = fromDrawing((g) => { D.rect(g, -W / 2, 0, W, h * 0.92); for (let i = 0; i < 7; i++) D.ell(g, -W / 2 + W * (i + 0.5) / 7, h * 0.9, W / 15, h * (0.05 + r() * 0.05)); }, { w: W + 0.4, h: h + 0.3 });
  const paint = (P) => {
    const { box } = P; P.gradient(shade(C.stoneDark, -0.1), shade(C.stoneDark, -0.42), 0.3); P.felt(1.3);
    stones(P, { x0: box.x0 + 0.2, y0: 0.15, x1: box.x1 - 0.2, y1: h * 0.86 }, shade(C.stoneDark, -0.05), { rows: 5 });
    for (let i = 0; i < lamps; i++) { const x = -W / 2 + W * (i + 0.5) / lamps, y = h * 0.5;
      P.layer(rrect(x - 0.7, y - 0.5, 1.4, 1.0, 0.3), shade(C.stoneDark, -0.55), { rim: 0.6, lip: 0.4, shadow: 0.6 });
      P.layer((g) => { g.beginPath(); g.arc(x, y, 0.42, 0, TAU); g.fill(); }, '#ffe2a0', { lip: 0, shadow: 0, shade: 0, rim: 0 });
      P.glow((g) => { g.beginPath(); g.arc(x, y, 0.4, 0, TAU); g.fill(); }); }
    if (window) { const { x, y } = window, ww = 2.6, wh = 4.2;
      P.layer((g) => { g.beginPath(); g.moveTo(x - ww / 2, y - wh / 2); g.lineTo(x - ww / 2, y + wh / 2 - ww / 2); g.arc(x, y + wh / 2 - ww / 2, ww / 2, Math.PI, 0); g.lineTo(x + ww / 2, y - wh / 2); g.closePath(); g.fill(); }, '#2f3f58', { rim: 0.9, lip: 0.5, shadow: 0.8 });
      P.layer((g) => { for (const [sx, sy, sr] of [[-0.6, 1.2, 0.09], [0.7, 1.5, 0.07], [0.2, 0.6, 0.06], [-0.5, -0.6, 0.07]]) { g.beginPath(); g.arc(x + sx, y + sy, sr, 0, TAU); g.fill(); } }, C.moon, { lip: 0, shadow: 0, shade: 0, rim: 0 });
      P.draw((g) => { g.strokeStyle = rgba('#1a2230', 0.85); g.lineWidth = 0.14; g.beginPath(); g.moveTo(x, y - wh / 2); g.lineTo(x, y + wh / 2 - 0.2); g.moveTo(x - ww / 2, y); g.lineTo(x + ww / 2, y); g.stroke(); }); }
    P.innerShade('#151a18', { alpha: 0.4, blurPx: 22 });
  };
  const m = sharedCard(JSON.stringify(['caveWall', seed, w, h, lamps, window, clip]), (materials) => makeCard(pts, { ...base(paper, seed, 40), paint, glow: 1.3, geomPts: clip ? clipHalf(pts, clip) : null, materials }));
  m.userData.glow = true; return m;
}

/** A bed as a floating layer (a parallel fold): the rail on two legs, a level quilt, a headboard behind on two legs. */
export function bed(seed, paper, { w = 7.4, d = 4, h = 1.7, print = {} } = {}) {
  const half = w / 2, L = half * 0.92;
  const facePts = [[-half, 0], [-half, h], [half, h], [half, 0], [half - 0.55, 0], [half - 0.55, h * 0.55], [-half + 0.55, h * 0.55], [-half + 0.55, 0]];
  const quiltPaint = (P) => { P.gradient(shade(C.robe, 0.12), shade(C.robe, -0.12), 0.3); P.felt(1);
    for (let i = 0; i < 6; i++) P.layer((g) => { D.rect(g, -half + 0.2 + i * (w - 0.4) / 6, 0, (w - 0.4) / 6, d * 0.34); }, i % 2 ? C.robeLight : C.robe, { lip: 0.5, shadow: 0.4, rim: 0.4 });
    P.layer(rrect(-half + 0.5, d * 0.5, w - 1, d * 0.36, 0.4), C.beard, { rim: 0.7, lip: 0.7, shadow: 0.7 });
    P.innerShade(shade(C.robe, -0.6), { alpha: 0.25, blurPx: 8 }); };
  const rail = (P) => { P.gradient(shade(C.wood, 0.1), shade(C.wood, -0.1), 0.4); P.felt(1); P.marks('hatch', { color: rgba(C.woodDark, 0.6), alpha: 0.45, size: 0.04, angle: 0, density: 0.5 }); P.innerShade(C.woodDark, { alpha: 0.3, blurPx: 8 }); };
  const head = (P) => { P.gradient(shade(C.wood, 0.12), shade(C.wood, -0.12), 0.4); P.felt(1);
    P.marks('hatch', { color: rgba(C.woodDark, 0.6), alpha: 0.45, size: 0.04, angle: 1.57, density: 0.5 });
    P.layer(rrect(-L + 0.35, 0.15, 2 * L - 0.7, d * 0.55, 0.2), shade(C.wood, -0.12), { rim: 0.7, lip: 0.7, shadow: 0.7 });
    P.innerShade(C.woodDark, { alpha: 0.3, blurPx: 8 }); };
  // the support's own frame: y = 0 is the fold on the deck's back edge; above it the headboard, below it two legs to the page
  const supportPts = [[-L, -h], [-L, d * 0.9], [L, d * 0.9], [L, -h], [L - 0.55, -h], [L - 0.55, -h * 0.5], [-L + 0.55, -h * 0.5], [-L + 0.55, -h]];
  return platform({ w, d, h, paper, seed, thickness: T, edgeWidth: EDGE, facePts, supportPts, paints: { face: rail, deck: quiltPaint, support: head }, print: { pxPerUnit: print.pxPerUnit ?? 34, effects: 1 } });
}

/** A round jar / vat on any plan (a water vat: ten sides). */
export function jar(seed, paper, { r = 1.15, h = 2.1, color = C.stone } = {}) {
  return prismFold(ngon(10, r), { h, roof: 'flat', paper, seed, thickness: T, edgeWidth: EDGE,
    paints: { wall: (P) => { P.gradient(shade(color, 0.12), shade(color, -0.14), 0.2); P.felt(1.2); speck(P, color); P.layer((g) => g.fillRect(P.box.x0 - 1, h * 0.12, P.box.w + 2, 0.16), shade(color, -0.3), { rim: 0.5, lip: 0.6, shadow: 0.6 }); P.layer((g) => g.fillRect(P.box.x0 - 1, h * 0.72, P.box.w + 2, 0.16), shade(color, -0.3), { rim: 0.5, lip: 0.6, shadow: 0.6 }); P.innerShade(shade(color, -0.6), { alpha: 0.3, blurPx: 8 }); },
      roof: (P) => { P.fill(shade(color, -0.3)); P.felt(1); P.layer((g) => { g.beginPath(); g.arc(0, 0, r * 0.72, 0, TAU); g.fill(); }, C.water, { rim: 0.8, lip: 0.8, shadow: 0.8 }); P.marks('wave', { color: rgba('#fff8e6', 0.6), alpha: 0.6, size: 0.05, density: 0.8, region: { x0: -r * 0.6, y0: -r * 0.6, x1: r * 0.6, y1: r * 0.6 } }); } },
    print: { pxPerUnit: 36, effects: 1 } });
}

/** A stack of firewood: logs seen end-on in a mound. */
export function firewood(seed, paper, { w = 3.4, h = 1.9 } = {}) {
  const r = rng(seed), pts = shape.mound(r, { w, h, lobes: 8, depth: 0.16 });
  const paint = (P) => { const { box, r } = P; P.gradient(shade(C.wood, -0.2), shade(C.wood, -0.4), 0.3); P.felt(1.3);
    const rows = 3; for (let k = 0; k < rows; k++) { const n = 3 + (k % 2), y = box.y0 + h * (0.18 + k * 0.3); P.layer((g) => { for (let i = 0; i < n; i++) { const x = box.x0 + box.w * ((i + 0.5 + (k % 2) * 0.5) / (n + 0.5)); g.beginPath(); g.arc(x, y + (r() - 0.5) * 0.1, Math.min(h * 0.14, 0.3), 0, TAU); g.fill(); } }, k % 2 ? shade(C.wood, 0.3) : shade(C.wood, 0.12), { rim: 0.8, lip: 0.8, shadow: 0.9, depth: 0.7 }); }
    P.draw((g) => { g.strokeStyle = rgba(C.woodDark, 0.7); g.lineWidth = 0.035; for (let k = 0; k < rows; k++) { const n = 3 + (k % 2), y = box.y0 + h * (0.18 + k * 0.3); for (let i = 0; i < n; i++) { const x = box.x0 + box.w * ((i + 0.5 + (k % 2) * 0.5) / (n + 0.5)); g.beginPath(); g.arc(x, y, Math.min(h * 0.07, 0.15), 0, TAU); g.stroke(); } } });
    P.innerShade(C.woodDark, { alpha: 0.35, blurPx: 8 }); };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

/** The bamboo raft: its side of lashed canes; the hero stands behind it on the page and reads as standing on it. */
export function raft(seed, paper, { w = 6.6, h = 1.1 } = {}) {
  const n = 4, pts = rrect(-w / 2, 0, w, h, 0.3);
  const paint = (P) => { const { box, r } = P;
    for (let i = 0; i < n; i++) { const y = h * (i + 0.5) / n; P.layer((g) => { g.fillRect(box.x0 - 0.1, y - h / n * 0.44, box.w + 0.2, h / n * 0.88); }, i % 2 ? C.bamboo : mix(C.bamboo, C.bambooDark, 0.3), { rim: 0.5, lip: 0.8, shadow: 0.7, depth: 0.6 }); }
    P.draw((g) => { g.strokeStyle = rgba(C.bambooDark, 0.7); g.lineWidth = 0.05; for (const x of [-w * 0.3, w * 0.3]) { g.beginPath(); g.moveTo(x, 0.05); g.lineTo(x + 0.1, h - 0.05); g.stroke(); }
      g.fillStyle = C.woodDark; for (const x of [-w * 0.44, w * 0.44]) for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(x, h * (i + 0.5) / n, 0.12, h / n * 0.4, 0, 0, TAU); g.fill(); } });
    P.innerShade(C.bambooDark, { alpha: 0.3, blurPx: 6 }); };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}
/** A bamboo pole (the punt pole): a cross, so it never reads as a sliver. */
export function pole(seed, paper, { h = 5.4, w = 0.44 } = {}) {
  const pts = rrect(-w / 2, 0, w, h, w * 0.45);
  const paint = (P) => { P.gradient(shade(C.bamboo, 0.14), shade(C.bamboo, -0.12), 0.3); P.felt(1);
    P.layer((g) => { for (let y = 0.7; y < h; y += 0.85) g.fillRect(-w / 2 - 0.03, y, w + 0.06, 0.08); }, C.bambooDark, { rim: 0.4, lip: 0.3, shadow: 0.5, depth: 0.4 });
    P.draw((g) => { g.fillStyle = rgba('#fff6dc', 0.5); g.fillRect(-w * 0.2, 0, 0.06, h); }); };
  return crossCard(pts, { ...base(paper, seed), paint });
}

/** A leafy swing: a post, a branch, two vines and a seat, with a little monkey riding it. */
export function swing(seed, paper, { w = 6, h = 9 } = {}) {
  const pts = fromDrawing((g) => { D.rect(g, -w / 2, 0, 0.9, h * 0.92, 0.2); D.rect(g, -w / 2, h * 0.86, w, 0.75, 0.3); for (const x of [w * 0.1, w * 0.42]) D.rect(g, x - 0.11, h * 0.22, 0.22, h * 0.66); D.rect(g, -0.1 + w * 0.1, h * 0.22, w * 0.36, 0.3, 0.08); D.ell(g, w * 0.26, h * 0.46, 1.1, 0.9); D.ell(g, w * 0.26 - 0.85, h * 0.74, 0.26, 0.26); D.ell(g, w * 0.26 + 0.85, h * 0.74, 0.26, 0.26); }, { w: w + 0.4, h: h + 0.3 });
  const paint = (P) => { const { box, r } = P;
    P.gradient(shade(C.bark, 0.1), shade(C.bark, -0.14), 0.4); P.felt(1); speck(P, C.bark);
    P.marks('hatch', { color: rgba(C.barkDark, 0.6), alpha: 0.4, size: 0.05, angle: 1.57, density: 0.5 });
    P.layer((g) => { for (const x of [w * 0.1, w * 0.42]) g.fillRect(x - 0.11, h * 0.22, 0.22, h * 0.66); }, C.leafDark, { rim: 0.6, lip: 0.7, shadow: 0.8 });
    // the little monkey on the seat: fur, ears, a pale face, eyes and a smile
    P.layer((g) => { g.beginPath(); g.arc(w * 0.26, h * 0.46, 1.1, 0, TAU); g.arc(w * 0.26 - 0.85, h * 0.74, 0.26, 0, TAU); g.arc(w * 0.26 + 0.85, h * 0.74, 0.26, 0, TAU); g.fill(); }, C.fur, { rim: 0.7, lip: 0.8, shadow: 0.8 });
    P.layer((g) => { g.beginPath(); g.arc(w * 0.26, h * 0.42, 0.66, 0, TAU); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w * 0.26 + s * 0.3, h * 0.6, 0.3, 0.26, 0, 0, TAU); g.fill(); } }, C.face, { lip: 0.5, shadow: 0.4, depth: 0.4 });
    P.draw((g) => { g.fillStyle = C.faceShade; for (const s of [-1, 1]) { g.beginPath(); g.arc(w * 0.26 + s * 0.85, h * 0.74, 0.14, 0, TAU); g.fill(); }
      g.fillStyle = '#2a1608'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w * 0.26 + s * 0.27, h * 0.66, 0.085, 0.105, 0, 0, TAU); g.fill(); }
      g.strokeStyle = '#7a2a18'; g.lineWidth = 0.05; g.lineCap = 'round'; g.beginPath(); g.arc(w * 0.26, h * 0.44, 0.2, 0.15 * PI, 0.85 * PI); g.stroke();
      g.fillStyle = rgba(C.peachRed, 0.5); for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w * 0.26 + s * 0.5, h * 0.46, 0.11, 0.07, 0, 0, TAU); g.fill(); } });
    P.layer((g) => { for (let i = 0; i < 9; i++) fillLeaf(g, -w / 2 + 0.45 + r() * (w - 0.9), h * 0.84 + r() * 0.5, 0.9 + r() * 0.4, r() * TAU, 0.3); }, C.leafLight, { lip: 0.7, depth: 0.7 });
    P.layer(rrect(w * 0.1 - 0.12, h * 0.25, w * 0.36, 0.3, 0.08), C.wood, { rim: 0.6, lip: 0.8, shadow: 0.8 });
    P.innerShade(C.barkDark, { alpha: 0.3, blurPx: 10 }); };
  return makeCard(pts, { ...base(paper, seed, 30), paint });
}

/** A bird in flight (a crane, a gull): body, a raised wing, a long neck and beak, legs trailing. */
export function bird(seed, paper, { w = 3.2, kind = 'crane', up = true } = {}) {
  const crane = kind === 'crane', bw = w / 2, body = crane ? C.beard : '#f4efe2', tip = crane ? C.red : '#8a94a0';
  const [pts, paint] = drawnPiece((g, ink) => {
    g.fillStyle = ink(shade(body, -0.12)); D.ell(g, 0, 0.95, bw * 0.62, 0.5, -0.15);                        // the body
    g.fillStyle = ink(body); D.ell(g, 0, 1.0, bw * 0.56, 0.42, -0.15);
    if (up) { g.fillStyle = ink(shade(body, -0.2)); D.ell(g, bw * 0.05, 1.45, bw * 0.7, 0.26, 0.55); g.fillStyle = ink(tip, 'print'); D.ell(g, bw * 0.5, 2.0, bw * 0.22, 0.1, 0.55); }   // the far wing, raised
    g.fillStyle = ink(shade(body, -0.25)); D.ell(g, -bw * 0.3, 0.92, bw * 0.4, 0.16, 0.1);                     // the tail
    g.fillStyle = ink(body); D.rect(g, bw * 0.42, 1.0, bw * 0.5, 0.17, 0.08);                                 // the neck
    g.fillStyle = ink(body); D.ell(g, bw * 0.9, 1.1, 0.22, 0.18);
    g.fillStyle = ink(tip, 'print'); D.poly(g, [[bw * 1.05, 1.12], [bw * 1.45, 1.02], [bw * 1.05, 0.98]]);   // the beak
    g.fillStyle = ink('#2a1608', 'print'); D.ell(g, bw * 0.95, 1.16, 0.035, 0.035);
    g.fillStyle = ink(shade(body, -0.3)); D.rect(g, -bw * 0.1, 0.3, 0.07, 0.7); D.rect(g, bw * 0.08, 0.3, 0.07, 0.7);  // the legs
    if (!up) { g.fillStyle = ink(shade(body, -0.2)); D.ell(g, 0, 0.75, bw * 0.75, 0.17, 0.1); g.fillStyle = ink(tip, 'print'); D.ell(g, bw * 0.6, 0.75, bw * 0.14, 0.08, 0.1); }
  }, { w: w + 0.6, h: 2.6, name: kind });
  return makeCard(pts, { ...base(paper, seed), paint });
}

export { drawnPiece, fromDrawing, rrect, arcPts, ngon, flower, stones, fillLeaf, fillLimb, D, rng, shade, mix, rgba, makeCard, crossCard, fanCard, prismFold, base, speck };
