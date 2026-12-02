// figures.js — the people and monkeys of the book as small 3D paper models (mechanisms.md section 12): every part a T of
// two cards, a frontal card and a profile card standing right behind it (no slot line through a face), each profile card
// on a fold pivot at its front edge so the whole figure folds flat with its page hinge (userData.follow). Limbs hang on
// shoulder and hip pivots beside the body; the head on a neck pivot; poses are rotations only.
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';
import { C } from './palette.js';
import { rng, shade, mix, rgba, fillLeaf, fillLimb, drawnPiece, D, fromDrawing, arcPts } from './art.js';

const PI = Math.PI, TAU = PI * 2;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ext = (pts) => pts.reduce((e, [x, y]) => ({ x0: Math.min(e.x0, x), x1: Math.max(e.x1, x), y0: Math.min(e.y0, y), y1: Math.max(e.y1, y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
const PROFILE = -PI / 2;                     // a profile card: its +x points forward (+z)
const TH = 0.045, GAP = 0.025;               // card thickness; air between layers

/** clip an outline to lo <= x <= hi (a profile card trimmed to its part's depth) */
function bandX(pts, lo, hi) {
  const clip = (poly, v, keepGreater) => { const out = [], inside = (p) => (keepGreater ? p[0] >= v : p[0] <= v);
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a); if (ia !== ib) { const t = (v - a[0]) / (b[0] - a[0]); out.push([v, a[1] + (b[1] - a[1]) * t]); } } return out; };
  return clip(clip(pts, lo, true), hi, false);
}

/** The doll builder. spec(build) receives the helpers and lays out the parts; it returns { pose(name) }. */
function doll(paper, seed, name, spec) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.name = name;
  const folds = [], parts = {}; let n = seed;
  const card = ([pts, paint], { x = 0, y = 0, z = 0, parent = body, back = 'mirror', nm = '', cut = null } = {}) => {
    const m = makeCard(pts, { paint, paper, thickness: TH, edgeWidth: 0.035, pxPerUnit: 64, seed: n++, back, folds: [], geomPts: cut });
    m.position.set(x, y, z); m.name = nm; parent.add(m); return m;
  };
  const pivot = (x, y, z, parent = body) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
  // a fold pivot: standing at `open`, lying flat against its parent at `flat`, following the page hinge's progress
  const foldable = (p, axis, open, flat) => { const f = { p, axis, open, flat }; folds.push(f); p.rotation[axis] = open; return f; };
  /** A T part: the front card at (0, y, z); its profile card on a fold pivot behind it (its front edge a gap behind the
   *  front's back face), trimmed to `depth`. Without `side`: a front card alone (a layer that needs no depth). */
  const part = (nm, front, side, { y = 0, z = 0, parent = body, depth = null, back = 'mirror', frontBack = back } = {}) => {
    const f = card(front, { y, z, parent, back: frontBack, nm });
    let pv = null, s = null;
    if (side) {
      const e = ext(side[0]);
      pv = pivot(0, y, z - TH / 2 - GAP, parent); foldable(pv, 'y', PROFILE, 0);
      s = card(side, { x: -e.x1, parent: pv, nm: nm + ' side', back, cut: depth != null ? bandX(side[0], e.x1 - depth, e.x1 + 9) : null });
    }
    const P = { front: f, side: s, pivot: pv }; parts[nm] = P; return P;
  };
  /** A profile card alone, behind everything on the centre plane (a tail, a bundle on the back): drawn with +x forward,
   *  its front edge on the fold pivot at (0, y, z). */
  const behind = (nm, side, { y = 0, z = 0, parent = body, back = 'mirror' } = {}) => {
    const e = ext(side[0]), pv = pivot(0, y, z, parent); foldable(pv, 'y', PROFILE, 0);
    const s = card(side, { x: -e.x1, parent: pv, nm, back });
    const P = { side: s, pivot: pv }; parts[nm] = P; return P;
  };
  const out = spec({ g, body, part, behind, pivot, card, foldable, folds });
  g.userData.follow = (p) => { const e = sm(0.06, 0.5, p); for (const f of folds) f.p.rotation[f.axis] = f.flat + (f.open - f.flat) * e; };
  g.userData.follow(1);
  g.userData.pose = out.pose; out.pose(out.pose0 || 'stand');
  return g;
}
/** The closed outline of a tapered strip along a quadratic curve (a tail, a ribbon): fillLimb's geometry as a polygon. */
function stripOutline(x0, y0, cx, cy, x1, y1, w0, w1, n = 16) {
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, mt = 1 - t, x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1, y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy), dl = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    L.push([x - dy / dl * w, y + dx / dl * w]); R.push([x + dy / dl * w, y - dx / dl * w]);
  }
  return [...L, ...R.reverse()];
}

// ---- faces -----------------------------------------------------------------------------------------------------------------
const eyes = (g, ink, { y, dx = 0.17, rx = 0.075, ry = 0.095, color = '#2a1608', closed = false, glint = true } = {}) => {
  g.fillStyle = ink(color, 'print');
  if (closed) { g.strokeStyle = ink(color, 'print'); g.lineWidth = 0.035; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * dx, y + 0.04, 0.08, 1.15 * PI, 1.85 * PI); g.stroke(); } return; }
  D.ell(g, -dx, y, rx, ry); D.ell(g, dx, y, rx, ry);
  if (glint) { g.fillStyle = ink('#ffffff', 'print'); D.ell(g, -dx + 0.025, y + 0.03, 0.025, 0.025); D.ell(g, dx + 0.025, y + 0.03, 0.025, 0.025); }
};
const smile = (g, ink, y, r = 0.11, color = '#7a2a18') => { g.strokeStyle = ink(color, 'print'); g.lineWidth = 0.035; g.lineCap = 'round'; g.beginPath(); g.arc(0, y, r, 1.15 * PI, 1.85 * PI); g.stroke(); };
const cheeks = (g, ink, y, x = 0.33, c = C.peachRed) => { g.fillStyle = ink(rgba(c, 0.55), 'print'); D.ell(g, -x, y, 0.07, 0.045); D.ell(g, x, y, 0.07, 0.045); };

/** A head's profile card (+x = toward the face, its front edge at fx): the face full height at the front, the skull
 *  sloping down behind it by more than the camera's sight line (tan 50 deg = 1.2 per unit of depth), so nothing of it
 *  shows over the frontal card's top edge. */
const wedgeHead = (gg, ink, fx, t, b, c) => {
  gg.fillStyle = ink(c);
  D.poly(gg, [[fx, b + 0.1], [fx, t], [fx - 0.2, t - 0.24], [fx - 0.4, t - 0.5], [fx - 0.52, t - 0.64], [fx - 0.52, b + 0.3], [fx - 0.3, b], [fx - 0.08, b]]);
};

// ---- Sun Wukong ------------------------------------------------------------------------------------------------------------
/** Sun Wukong, 3.4 units tall: golden fur, a red jacket with a gold sash, ochre trousers, a curled tail. pose: stand |
 *  wave | jump | kneel | point | sad | bow | proud | flip | carry | punt | raise | ears (listening, on tiptoe). */
export function wukong(paper, { seed = 301, pose = 'stand' } = {}) {
  return doll(paper, seed, 'wukong', ({ g, body, part, behind, pivot }) => {
    const furBack = (c) => (P) => { P.fill(c); P.felt(0.8); P.innerShade(shade(c, -0.5), { alpha: 0.25, blurPx: 8 }); };
    // legs: hip pivots set apart so the legs straddle the jacket's profile card and never overlap each other
    const leg = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(C.ochre); D.rect(gg, -0.12, 0.16, 0.24, 0.72, 0.07); gg.fillStyle = ink(C.furDark); D.ell(gg, 0, 0.1, 0.19, 0.1); gg.fillStyle = ink(C.ochreDark, 'print'); D.rect(gg, -0.12, 0.2, 0.24, 0.06); }, { w: 0.44, h: 0.95, name: `leg ${i}` });
    const legSide = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(shade(C.ochre, -0.08)); D.rect(gg, -0.1, 0.16, 0.2, 0.72, 0.06); gg.fillStyle = ink(C.furDark); D.ell(gg, 0.07, 0.1, 0.26, 0.1); }, { w: 0.7, h: 0.95, name: `leg ${i} side` });
    const hipX = 0.24, Z = { head: 0.1, torso: 0, legs: -0.15 };   // the two legs touch but never overlap
    const legs = [-hipX, hipX].map((x, i) => { const h = pivot(x, 1.0, Z.legs); part(`leg ${i}`, leg(i), legSide(i), { y: -0.98, parent: h, depth: 0.3 }); return h; });
    // the jacket with its sash and gold trim; a plain red back
    const torso = drawnPiece((gg, ink) => {
      gg.fillStyle = ink(C.red); D.rect(gg, -0.48, 0, 0.96, 1.12, 0.2);
      gg.fillStyle = ink(C.gold); D.rect(gg, -0.5, 0.14, 1.0, 0.22, 0.08);                               // the sash
      gg.fillStyle = ink(C.ochre); D.poly(gg, [[0.08, 0.14], [0.2, 0.14], [0.26, 0.02], [0.14, 0.0]]);     // the sash's end
      gg.fillStyle = ink(C.face, 'print'); D.poly(gg, [[-0.16, 1.12], [0.16, 1.12], [0, 0.9]]);            // the fur at the collar
      gg.fillStyle = ink(C.gold, 'print'); D.rect(gg, -0.04, 0.36, 0.08, 0.74); for (const y of [0.56, 0.76, 0.96]) D.ell(gg, 0.08, y, 0.04, 0.04);
    }, { w: 1.05, h: 1.2, name: 'jacket' });
    const torsoSide = drawnPiece((gg, ink) => { gg.fillStyle = ink(shade(C.red, -0.1)); D.rect(gg, -0.2, 0, 0.4, 1.1, 0.12); gg.fillStyle = ink(C.gold); D.rect(gg, -0.21, 0.14, 0.42, 0.22, 0.06); }, { w: 0.5, h: 1.2, name: 'jacket side' });
    part('jacket', torso, torsoSide, { y: 0.94, depth: 0.44, frontBack: furBack(C.redDark) });
    // the tail: a fat curved strip behind, on a plane a step behind the jacket's profile (x here is depth behind the pivot)
    const TAIL = { x0: 0.02, y0: 1.05, cx: -0.5, cy: 0.82, x1: -1.02, y1: 1.8, w0: 0.2, w1: 0.32 };
    const tailPaint = (P) => { P.fill(C.fur); P.felt(0.8); P.layer((g) => { fillLimb(g, TAIL.x0, TAIL.y0, TAIL.cx, TAIL.cy, TAIL.x1, TAIL.y1, TAIL.w0 * 0.5, TAIL.w1 * 0.5); D.ell(g, TAIL.x1, TAIL.y1, TAIL.w1 * 0.5, TAIL.w1 * 0.5); }, C.furLight, { rim: 0.7, lip: 0.7, shadow: 0.5, depth: 0.5 });
      P.innerShade(shade(C.fur, -0.5), { alpha: 0.3, blurPx: 6 }); };
    behind('tail', [stripOutline(TAIL.x0, TAIL.y0, TAIL.cx, TAIL.cy, TAIL.x1, TAIL.y1, TAIL.w0, TAIL.w1), tailPaint], { y: 0, z: -TH / 2 - GAP - 0.44 - TH - GAP });
    // the head on its neck pivot: round, big ears, a peach-shaped face
    const neck = pivot(0, 2.02, Z.head);
    const head = drawnPiece((gg, ink) => {
      gg.fillStyle = ink(C.fur); D.ell(gg, 0, 0.72, 0.62, 0.6); D.ell(gg, -0.66, 0.8, 0.19, 0.19); D.ell(gg, 0.66, 0.8, 0.19, 0.19);
      gg.fillStyle = ink(C.faceShade, 'print'); D.ell(gg, -0.66, 0.8, 0.11, 0.11); D.ell(gg, 0.66, 0.8, 0.11, 0.11);
      gg.fillStyle = ink(C.face); D.ell(gg, -0.2, 0.5, 0.28, 0.27); D.ell(gg, 0.2, 0.5, 0.28, 0.27); D.ell(gg, 0, 0.8, 0.36, 0.3);
      eyes(gg, ink, { y: 0.74 });
      gg.fillStyle = ink('#b06a3a', 'print'); D.ell(gg, -0.035, 0.55, 0.025, 0.02); D.ell(gg, 0.035, 0.55, 0.025, 0.02);
      smile(gg, ink, 0.46); cheeks(gg, ink, 0.52);
      gg.fillStyle = ink(C.furDark, 'print'); for (const s of [-1, 1]) { gg.beginPath(); gg.moveTo(s * 0.06, 1.3); gg.quadraticCurveTo(s * 0.2, 1.42, s * 0.3, 1.26); gg.quadraticCurveTo(s * 0.18, 1.33, s * 0.06, 1.26); gg.fill(); }   // the tuft
    }, { w: 1.75, h: 1.45, name: 'head' });
    const headSide = drawnPiece((gg, ink) => {
      wedgeHead(gg, ink, 0.6, 1.2, 0.12, C.fur);
      gg.fillStyle = ink(C.face); D.ell(gg, 0.42, 0.5, 0.2, 0.3);
      gg.fillStyle = ink(C.faceShade); D.ell(gg, 0.12, 0.72, 0.1, 0.12);
      gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, 0.42, 0.78, 0.04, 0.05);
      gg.fillStyle = ink('#b06a3a', 'print'); D.ell(gg, 0.57, 0.6, 0.03, 0.025);
    }, { w: 1.3, h: 1.45, name: 'head side' });
    part('head', head, headSide, { y: -0.06, parent: neck, depth: 0.62, frontBack: furBack(C.fur) });
    // arms beside the jacket, on shoulder pivots just outside its edge
    const arm = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(C.red); D.rect(gg, -0.14, 0.42, 0.28, 0.56, 0.1); gg.fillStyle = ink(C.gold, 'print'); D.rect(gg, -0.14, 0.42, 0.28, 0.07); gg.fillStyle = ink(C.fur); D.rect(gg, -0.1, 0.1, 0.2, 0.4, 0.07); gg.fillStyle = ink(C.furLight); D.ell(gg, 0, 0.1, 0.13, 0.11); }, { w: 0.36, h: 1.0, name: `arm ${i}` });
    const armSide = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(C.redDark); D.rect(gg, -0.13, 0.42, 0.26, 0.56, 0.08); gg.fillStyle = ink(C.fur); D.rect(gg, -0.09, 0.1, 0.18, 0.4, 0.06); }, { w: 0.4, h: 1.0, name: `arm ${i} side` });
    const shX = 0.48 + 0.14 + TH / 2 + 0.01;
    const arms = [-shX, shX].map((x, i) => { const p = pivot(x, 1.98, Z.torso); part(`arm ${i}`, arm(i), armSide(i), { y: -0.94, parent: p, depth: 0.3 }); return p; });
    // the carrying pole across the shoulders with two buckets (pose 'carry'), hidden unless posed
    const poleG = new THREE.Group(); poleG.position.set(0, 1.96, -0.72); body.add(poleG);   // across the shoulders, a plane behind the jacket's profile
    const polePaint = (P) => { P.fill(C.bambooDark); P.felt(0.6); P.layer((g) => { for (let x = -1.6; x < 1.6; x += 0.55) g.fillRect(x, P.box.y0 - 0.02, 0.05, P.box.h + 0.04); }, C.bamboo, { rim: 0.3, lip: 0.3, shadow: 0.4, depth: 0.3 }); };
    const poleA = makeCard(P2.shape.rect(3.5, 0.13), { paint: polePaint, paper, thickness: TH, edgeWidth: 0.03, pxPerUnit: 50, seed: 391, back: 'mirror', folds: [] }); poleA.position.set(0, -0.06, 0); poleA.name = 'pole'; poleG.add(poleA);
    const bucket = drawnPiece((gg, ink) => { gg.fillStyle = ink(C.woodDark); D.rect(gg, -0.26, 0, 0.52, 0.46, 0.07); gg.fillStyle = ink(C.wood, 'print'); D.rect(gg, -0.26, 0.1, 0.52, 0.06); D.rect(gg, -0.26, 0.34, 0.52, 0.06); gg.strokeStyle = ink(C.soft, 'print'); gg.lineWidth = 0.03; gg.beginPath(); gg.moveTo(-0.2, 0.46); gg.lineTo(0, 0.72); gg.lineTo(0.2, 0.46); gg.stroke(); }, { w: 0.7, h: 0.8, name: 'bucket' });
    for (const [i, x] of [-1.5, 1.5].entries()) { const b = makeCard(bucket[0], { paint: bucket[1], paper, thickness: TH, edgeWidth: 0.03, pxPerUnit: 60, seed: 393 + i, back: 'mirror', folds: [] }); b.position.set(x, -0.86, 0.02); b.name = `bucket ${i}`; poleG.add(b); }
    const punt = makeCard(P2.shape.rect(0.14, 4.6), { paint: (P) => { P.fill(C.bamboo); P.felt(0.6); P.layer((g) => { for (let y = 0.6; y < 4.6; y += 0.8) g.fillRect(P.box.x0 - 0.02, y, P.box.w + 0.04, 0.07); }, C.bambooDark, { rim: 0.3, lip: 0.3, shadow: 0.4, depth: 0.3 }); }, paper, thickness: TH, edgeWidth: 0.03, pxPerUnit: 50, seed: 395, back: 'mirror', folds: [] });
    punt.position.set(0.5, 0.05, 0.3); punt.rotation.z = 0.12; punt.name = 'punt pole'; body.add(punt);

    const api = {
      legs, arms, neck, poleG, punt,
      pose0: pose,
      pose(p = 'stand') {
        for (const l of legs) l.rotation.x = 0;
        for (const a of arms) { a.rotation.x = 0; a.rotation.z = Math.sign(a.position.x) * 0.14; }
        neck.rotation.x = 0; neck.rotation.y = 0; body.position.y = 0; body.rotation.set(0, 0, 0); poleG.visible = false; punt.visible = false;
        const R = arms[1], L = arms[0];
        if (p === 'wave') { R.rotation.z = 2.45; R.rotation.x = -0.25; neck.rotation.z = 0.12; }
        if (p === 'jump') { R.rotation.z = 2.3; L.rotation.z = -2.3; legs[0].rotation.x = 0.55; legs[1].rotation.x = 0.2; body.position.y = 0.42; body.rotation.x = -0.12; }
        if (p === 'kneel') { for (const l of legs) l.rotation.x = PI / 2; body.position.y = -0.86; neck.rotation.x = 0.2; R.rotation.z = 0.05; L.rotation.z = -0.05; }
        if (p === 'point') { R.rotation.x = -1.55; R.rotation.z = 0.35; neck.rotation.y = -0.2; }
        if (p === 'sad') { neck.rotation.x = 0.5; L.rotation.x = -2.1; L.rotation.z = -0.9; R.rotation.z = 0.05; body.rotation.x = 0.08; }
        if (p === 'bow') { neck.rotation.x = 0.75; R.rotation.z = 0.05; L.rotation.z = -0.05; body.rotation.x = 0.18; }
        if (p === 'proud') { R.rotation.z = 1.05; R.rotation.x = -0.5; L.rotation.z = -1.05; L.rotation.x = -0.5; neck.rotation.x = -0.22; }
        if (p === 'flip') { body.rotation.z = 2.2; body.position.y = 2.9; R.rotation.z = 1.9; L.rotation.z = -1.9; legs[0].rotation.x = 0.9; legs[1].rotation.x = 0.4; }   // a somersault: head over heels in the air
        if (p === 'carry') { poleG.visible = true; R.rotation.z = 2.55; R.rotation.x = -0.1; L.rotation.z = 0.05; body.rotation.z = 0.06; }
        if (p === 'punt') { punt.visible = true; R.rotation.x = -1.1; R.rotation.z = 0.2; L.rotation.x = -0.9; L.rotation.z = -0.2; }
        if (p === 'raise') { R.rotation.z = 2.6; L.rotation.z = -0.6; }
        if (p === 'ears') { neck.rotation.x = -0.12; neck.rotation.y = 0.35; R.rotation.z = 0.9; L.rotation.z = -0.9; body.position.y = 0.1; legs[0].rotation.x = -0.25; }
        if (p === 'dive') { R.rotation.x = -2.5; L.rotation.x = -2.3; R.rotation.z = 0.25; L.rotation.z = -0.25; legs[0].rotation.x = 0.8; legs[1].rotation.x = 0.5; body.rotation.x = 0.55; neck.rotation.x = -0.3; }
      },
    };
    return api;
  });
}

// ---- the master, his disciples, the woodsman -------------------------------------------------------------------------------
/** Patriarch Subodhi (菩提祖师), 3.9 units tall: a long pale robe, a high forehead, a long white beard, a horsetail whisk.
 *  pose: stand | teach (a hand raised) | stroke (stroking his beard) | stern (a finger raised) | sit | pat (reaching out). */
export function master(paper, { seed = 501, pose = 'stand' } = {}) {
  return doll(paper, seed, 'master', ({ body, part, behind, pivot, card }) => {
    const robeSide = (gg, ink) => { gg.fillStyle = ink(C.robeDark); D.poly(gg, [[-0.22, 0], [0.24, 0], [0.2, 2.5], [-0.16, 2.5]]); gg.fillStyle = ink(C.beard); D.rect(gg, -0.23, 1.45, 0.47, 0.16); };
    const robe = drawnPiece((gg, ink) => {
      gg.fillStyle = ink(C.robe); D.poly(gg, [[-0.66, 0], [0.66, 0], [0.52, 2.2], [0.36, 2.62], [-0.36, 2.62], [-0.52, 2.2]]);
      gg.fillStyle = ink(C.robeLight); D.poly(gg, [[-0.2, 2.62], [0.2, 2.62], [0.08, 1.5], [-0.08, 1.5]]);                 // the front panel
      gg.fillStyle = ink(C.beard); D.rect(gg, -0.56, 1.46, 1.12, 0.17, 0.05);                                             // the sash
      gg.fillStyle = ink(C.robeDark, 'print'); D.rect(gg, -0.02, 0, 0.04, 1.46); for (const y of [0.3, 0.62, 0.94]) D.ell(gg, 0.09, y, 0.035, 0.035);
      gg.fillStyle = ink(C.gold, 'print'); D.ell(gg, 0, 1.54, 0.1, 0.1);                                                   // the sash knot
    }, { w: 1.45, h: 2.7, name: 'robe' });
    const robeSidePiece = drawnPiece(robeSide, { w: 0.6, h: 2.6, name: 'robe side' });
    part('robe', robe, robeSidePiece, { y: 0, depth: 0.5, frontBack: (P) => { P.fill(C.robeDark); P.felt(0.8); } });
    const neck = pivot(0, 2.62, 0.06);
    const head = drawnPiece((gg, ink) => {
      gg.fillStyle = ink('#f3d6b4'); D.ell(gg, 0, 0.5, 0.48, 0.52);
      gg.fillStyle = ink('#e9dcc4'); D.rect(gg, -0.44, 0.78, 0.88, 0.2, 0.08);                                            // the white hair
      gg.fillStyle = ink('#2a2420'); D.rect(gg, -0.2, 0.94, 0.4, 0.2, 0.09);                                              // the cap
      gg.fillStyle = ink('#f5f0e3', 'print'); D.ell(gg, -0.2, 0.66, 0.11, 0.045); D.ell(gg, 0.2, 0.66, 0.045);   // white brows
      eyes(gg, ink, { y: 0.55, dx: 0.17, rx: 0.05, ry: 0.06 });
      gg.fillStyle = ink('#d8a888', 'print'); D.ell(gg, 0, 0.42, 0.05, 0.04);
      cheeks(gg, ink, 0.4, 0.3, '#e8a090');
    }, { w: 1.1, h: 1.2, name: 'head' });
    const headSide = drawnPiece((gg, ink) => { wedgeHead(gg, ink, 0.5, 1.0, 0.14, '#efd0ae'); gg.fillStyle = ink('#e9dcc4'); D.ell(gg, 0.14, 0.5, 0.26, 0.3); gg.fillStyle = ink('#2a2420'); D.poly(gg, [[0.5, 0.86], [0.32, 0.66], [0.14, 0.46], [0.1, 0.52], [0.46, 0.94]]); gg.fillStyle = ink('#2a2420', 'print'); D.ell(gg, 0.36, 0.56, 0.035, 0.045); gg.fillStyle = ink('#efd0ae'); D.ell(gg, 0.46, 0.46, 0.05, 0.05); }, { w: 1.1, h: 1.2, name: 'head side' });
    part('head', head, headSide, { y: 0.02, parent: neck, depth: 0.5, frontBack: (P) => { P.fill('#e9dcc4'); P.felt(0.8); } });
    // the long white beard: a layer in front of the robe, from the chin to the sash
    const beard = drawnPiece((gg, ink) => { gg.fillStyle = ink(C.beard); D.poly(gg, [[-0.26, 0.05], [0.26, 0.05], [0.3, 0.75], [0.14, 0.9], [-0.14, 0.9], [-0.3, 0.75]]); gg.fillStyle = ink('#e4dcc8', 'print'); for (const x of [-0.14, 0, 0.14]) D.rect(gg, x - 0.012, 0.1, 0.024, 0.68); }, { w: 0.7, h: 1.0, name: 'beard' });
    card(beard, { y: 1.72, z: 0.075, nm: 'beard', back: (P) => { P.fill(C.beard); P.felt(0.6); } });
    // wide sleeves and hands beside the robe
    const sleeve = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(i ? C.robeDark : C.robe); D.poly(gg, [[-0.2, 0.5], [0.2, 0.5], [0.3, 0.05], [-0.3, 0.05]]); gg.fillStyle = ink('#f3d6b4'); D.ell(gg, 0, 0.14, 0.13, 0.1); gg.fillStyle = ink(C.beard, 'print'); D.rect(gg, -0.29, 0.2, 0.58, 0.05); }, { w: 0.7, h: 0.7, name: `sleeve ${i}` });
    const sleeveSide = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(C.robeDark); D.poly(gg, [[-0.18, 0.5], [0.18, 0.5], [0.24, 0.05], [-0.24, 0.05]]); }, { w: 0.55, h: 0.55, name: `sleeve ${i} side` });
    const arms = [-1, 1].map((s, i) => { const p = pivot(s * (0.5 + 0.2 + TH / 2 + 0.01), 2.3, 0); part(`sleeve ${i}`, sleeve(i), sleeveSide(i), { y: -0.6, parent: p, depth: 0.36 }); return p; });
    // the horsetail whisk in the right hand: a dark handle under a white tassel (one connected cut)
    const whisk = drawnPiece((gg, ink) => { gg.fillStyle = ink(C.woodDark); D.rect(gg, -0.04, 0, 0.08, 0.5); gg.fillStyle = ink(C.beard); D.ell(gg, 0, 0.85, 0.17, 0.42); gg.fillStyle = ink(C.gold, 'print'); D.rect(gg, -0.07, 0.46, 0.14, 0.08); gg.strokeStyle = ink('#d8cfb8', 'print'); gg.lineWidth = 0.02; for (const x of [-0.08, 0, 0.08]) { gg.beginPath(); gg.moveTo(x, 0.55); gg.lineTo(x * 1.6, 1.15); gg.stroke(); } }, { w: 0.45, h: 1.35, name: 'whisk' });
    const whiskM = card(whisk, { x: 0, y: -0.35, z: 0.05, parent: arms[1], nm: 'whisk' });
    return { pose0: pose, pose(p = 'stand') {
      for (const a of arms) { a.rotation.x = 0; a.rotation.z = Math.sign(a.position.x) * 0.12; }
      neck.rotation.x = 0; neck.rotation.y = 0; body.position.y = 0; body.rotation.set(0, 0, 0); whiskM.visible = p !== 'pat';
      const R = arms[1], L = arms[0];
      if (p === 'teach') { R.rotation.z = 1.9; R.rotation.x = -0.7; neck.rotation.x = -0.1; }
      if (p === 'stroke') { R.rotation.x = -1.45; R.rotation.z = 0.25; whiskM.visible = false; neck.rotation.x = 0.12; }
      if (p === 'stern') { R.rotation.x = -1.7; R.rotation.z = 0.15; whiskM.visible = false; neck.rotation.x = 0.05; }
      if (p === 'sit') { body.position.y = -1.25; R.rotation.z = 0.3; L.rotation.z = -0.3; }
      if (p === 'pat') { R.rotation.x = -1.9; R.rotation.z = 0.55; neck.rotation.x = 0.3; }
    } };
  });
}

/** A young disciple of the cave (小道童), 2.6 units tall: a topknot on a shaved head, a grey-blue robe.
 *  pose: clap | sweep (a broom) | stand */
export function disciple(paper, { seed = 601, pose = 'stand', robe = '#8fa0b4' } = {}) {
  return doll(paper, seed, 'disciple', ({ body, part, pivot, card }) => {
    const rob = (gg, ink) => { gg.fillStyle = ink(robe); D.poly(gg, [[-0.56, 0], [0.56, 0], [0.42, 1.5], [0.28, 1.75], [-0.28, 1.75], [-0.42, 1.5]]); gg.fillStyle = ink('#f3e6c8', 'print'); D.rect(gg, -0.5, 0.9, 1.0, 0.12); gg.fillStyle = ink(shade(robe, -0.25), 'print'); D.rect(gg, -0.02, 0, 0.04, 0.9); };
    const robSide = (gg, ink) => { gg.fillStyle = ink(shade(robe, -0.14)); D.poly(gg, [[-0.2, 0], [0.22, 0], [0.16, 1.75], [-0.14, 1.75]]); };
    part('robe', drawnPiece(rob, { w: 1.25, h: 1.85, name: 'robe' }), drawnPiece(robSide, { w: 0.55, h: 1.8, name: 'robe side' }), { depth: 0.4, frontBack: (P) => { P.fill(shade(robe, -0.12)); P.felt(0.8); } });
    const neck = pivot(0, 1.74, 0.05);
    const face = (gg, ink) => { gg.fillStyle = ink('#f3d6b4'); D.ell(gg, 0, 0.42, 0.42, 0.44); gg.fillStyle = ink('#2a2420'); D.rect(gg, -0.4, 0.6, 0.8, 0.16, 0.08); D.ell(gg, 0, 0.9, 0.14, 0.14); gg.fillStyle = ink(C.red, 'print'); D.rect(gg, -0.05, 0.8, 0.1, 0.08); eyes(gg, ink, { y: 0.46, dx: 0.15, rx: 0.055, ry: 0.07 }); smile(gg, ink, 0.3, 0.08); cheeks(gg, ink, 0.34, 0.27); };
    const faceSide = (gg, ink) => { wedgeHead(gg, ink, 0.42, 0.86, 0.1, '#efd0ae'); gg.fillStyle = ink('#2a2420'); D.ell(gg, 0.04, 0.5, 0.26, 0.26); gg.fillStyle = ink('#2a2420'); D.ell(gg, 0.36, 0.84, 0.15, 0.15); gg.fillStyle = ink('#2a2420', 'print'); D.ell(gg, 0.3, 0.48, 0.035, 0.045); };
    part('head', drawnPiece(face, { w: 1.0, h: 1.1, name: 'head' }), drawnPiece(faceSide, { w: 1.1, h: 1.05, name: 'head side' }), { parent: neck, depth: 0.42, frontBack: (P) => { P.fill('#2a2420'); P.felt(0.6); } });
    const slv = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(i ? shade(robe, -0.12) : robe); D.poly(gg, [[-0.16, 0.42], [0.16, 0.42], [0.24, 0.1], [-0.24, 0.1]]); gg.fillStyle = ink('#f3d6b4'); D.ell(gg, 0, 0.12, 0.11, 0.09); }, { w: 0.6, h: 0.55, name: `sleeve ${i}` });
    const slvSide = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(shade(robe, -0.2)); D.poly(gg, [[-0.14, 0.42], [0.14, 0.42], [0.2, 0.1], [-0.2, 0.1]]); gg.fillStyle = ink('#f3d6b4'); D.ell(gg, 0.04, 0.13, 0.1, 0.07); }, { w: 0.5, h: 0.55, name: `sleeve ${i} side` });
    const arms = [-1, 1].map((s, i) => { const p = pivot(s * (0.36 + 0.17 + TH / 2 + 0.01), 1.6, 0); part(`sleeve ${i}`, slv(i), slvSide(i), { y: -0.46, parent: p, depth: 0.3 }); return p; });
    // the broom: a cross of two thin cards with a straw head (pose 'sweep')
    const broom = new THREE.Group(); broom.position.set(0, 0.9, -0.05); body.add(broom);
    for (const ry of [0, PI / 2]) { const b = makeCard(P2.shape.rect(0.12, 2.3).map(([x, y]) => [x, y - 0.9]), { paint: (P) => { P.fill(C.wood); P.felt(0.6); P.layer((g) => D.poly(g, [[-0.3, -0.9], [0.3, -0.9], [0.16, -0.35], [-0.16, -0.35]]), shade(C.sand, -0.1), { rim: 0.6, lip: 0.7, shadow: 0.6 }); }, paper, thickness: TH, edgeWidth: 0.03, pxPerUnit: 50, seed: 631 + ry, back: 'mirror', folds: [] }); b.rotation.y = ry; b.rotation.z = 0.55; b.name = 'broom'; broom.add(b); }
    // the axe for chopping firewood (pose 'chop'): a fat handle under a steel head
    const axe = card([fromDrawing((gg) => { D.rect(gg, -0.05, 0, 0.1, 0.8, 0.04); D.poly(gg, [[0.03, 0.5], [0.44, 0.45], [0.46, 0.72], [0.03, 0.76]]); }, { w: 1.2, h: 1.0 }), (P) => { P.fill(C.wood); P.felt(0.8); P.layer([[0.03, 0.5], [0.44, 0.45], [0.46, 0.72], [0.03, 0.76]], '#b9c0c4', { rim: 0.7, lip: 0.8, shadow: 0.7 }); P.innerShade(C.woodDark, { alpha: 0.3, blurPx: 6 }); }], { x: 0, y: -0.2, z: 0.06, parent: arms[1], nm: 'axe' });
    return { pose0: pose, pose(p = 'stand') {
      broom.visible = p === 'sweep'; axe.visible = p === 'chop';
      for (const a of arms) { a.rotation.x = 0; a.rotation.z = Math.sign(a.position.x) * 0.15; }
      neck.rotation.x = 0; neck.rotation.y = 0; body.position.y = 0; body.rotation.set(0, 0, 0);
      if (p === 'clap') { arms[0].rotation.x = -1.5; arms[1].rotation.x = -1.5; arms[0].rotation.z = 0.55; arms[1].rotation.z = -0.55; body.position.y = 0.12; }
      if (p === 'sweep') { arms[1].rotation.x = -1.2; arms[1].rotation.z = 0.1; arms[0].rotation.x = -0.8; arms[0].rotation.z = -0.5; neck.rotation.x = 0.25; body.rotation.y = -0.5; }
      if (p === 'chop') { arms[1].rotation.x = -2.4; arms[1].rotation.z = 0.3; arms[0].rotation.x = -1.2; neck.rotation.x = 0.1; }
    } };
  });
}

/** The woodcutter by the path (樵夫), 3.4 units tall: a straw hat, a blue jacket, an axe, a bundle of firewood on his back.
 *  pose: stand | chop | point */
export function woodsman(paper, { seed = 701, pose = 'stand' } = {}) {
  return doll(paper, seed, 'woodsman', ({ body, part, behind, pivot, card, foldable }) => {
    const leg = (gg, ink) => { gg.fillStyle = ink('#4f5668'); D.rect(gg, -0.11, 0.12, 0.22, 0.8, 0.06); gg.fillStyle = ink('#3a2a1c'); D.ell(gg, 0.02, 0.07, 0.18, 0.08); };
    for (const [i, s] of [-1, 1].entries()) { const p = pivot(s * (0.11 + TH / 2 + 0.01), 0.95, -0.14); part(`leg ${i}`, drawnPiece(leg, { w: 0.45, h: 0.95, name: `leg ${i}` }), drawnPiece(leg, { w: 0.45, h: 0.95, name: `leg ${i} side` }), { y: -0.93, parent: p, depth: 0.26 }); }
    const jacket = (gg, ink) => { gg.fillStyle = ink('#6f82a0'); D.rect(gg, -0.44, 0, 0.88, 1.15, 0.18); gg.fillStyle = ink('#f3e6c8', 'print'); D.rect(gg, -0.44, 0.3, 0.88, 0.1); gg.fillStyle = ink('#3f4a60', 'print'); D.rect(gg, -0.03, 0, 0.06, 1.15); for (const y of [0.5, 0.75, 1.0]) D.ell(gg, 0.08, y, 0.035, 0.035); };
    part('jacket', drawnPiece(jacket, { w: 1.0, h: 1.2, name: 'jacket' }), drawnPiece((gg, ink) => { gg.fillStyle = ink('#5d6f8c'); D.rect(gg, -0.2, 0, 0.4, 1.15, 0.12); gg.fillStyle = ink('#f3e6c8'); D.rect(gg, -0.21, 0.3, 0.42, 0.1); }, { w: 0.5, h: 1.2, name: 'jacket side' }), { y: 0.9, depth: 0.4, frontBack: (P) => { P.fill('#5d6f8c'); P.felt(0.8); } });
    const bundle = fromDrawing((gg) => { for (let i = 0; i < 6; i++) { gg.save(); gg.translate(0.25 + (i % 3) * 0.14, 1.2 + Math.floor(i / 3) * 0.22); gg.rotate(-0.5); D.rect(gg, -0.08, -0.45, 0.16, 0.9, 0.06); gg.restore(); } }, { w: 1.8, h: 2.0 });
    behind('bundle', [bundle, (P) => { P.fill(C.wood); P.felt(1); P.layer((g) => D.rect(g, 0.1, 1.5, 0.5, 0.1), C.robeDark, { rim: 0.5, lip: 0.5, shadow: 0.5 }); P.innerShade(C.woodDark, { alpha: 0.3, blurPx: 6 }); }], { y: 0, z: -TH / 2 - GAP - 0.4 - TH - GAP });
    const neck = pivot(0, 2.0, 0.06);
    const face = (gg, ink) => { gg.fillStyle = ink('#e9c29a'); D.ell(gg, 0, 0.46, 0.44, 0.46); gg.fillStyle = ink('#4a5a78'); D.rect(gg, -0.46, 0.66, 0.92, 0.22, 0.1); eyes(gg, ink, { y: 0.5, dx: 0.16, rx: 0.05, ry: 0.065 }); smile(gg, ink, 0.32, 0.09); gg.fillStyle = ink('#5a3a22', 'print'); D.rect(gg, -0.14, 0.14, 0.28, 0.05); cheeks(gg, ink, 0.36, 0.3, '#d98070'); };
    part('head', drawnPiece(face, { w: 1.05, h: 1.0, name: 'head' }), drawnPiece((gg, ink) => { wedgeHead(gg, ink, 0.44, 0.86, 0.1, '#e2ba92'); gg.fillStyle = ink('#4a5a78'); D.rect(gg, -0.1, 0.66, 0.56, 0.22, 0.1); gg.fillStyle = ink('#2a1608', 'print'); D.ell(gg, 0.32, 0.5, 0.035, 0.045); }, { w: 1.0, h: 1.0, name: 'head side' }), { parent: neck, depth: 0.44, frontBack: (P) => { P.fill('#4a5a78'); P.felt(0.6); } });
    // the straw hat: a level brim on a fold pivot just above the head (standing: level; folded: flat in front of the
    // face), and a cone that sits on it (its profile starts above the brim's top face, so no card passes through another)
    const hatP = pivot(0, 0.99, 0.14, neck); foldable(hatP, 'x', -PI / 2 + 0.14, 0);
    card([arcPts(0, 0, 0.98, 0.98, 0, TAU, 28), (Pp) => { Pp.fill(C.sand); Pp.felt(0.9); Pp.layer((g) => { g.beginPath(); g.arc(0, 0, 0.6, 0, TAU); g.fill(); }, shade(C.sand, 0.12), { rim: 0.6, lip: 0.7, shadow: 0.5 }); Pp.marks('hatch', { color: rgba(C.sandDark, 0.5), alpha: 0.35, size: 0.04, angle: 0.6, density: 0.8 }); }], { parent: hatP, nm: 'hat brim', back: 'mirror' });
    const capPts = [...arcPts(0, 0.02, 0.5, 0.44, 0, PI, 14), [-0.5, 0.02]];
    const capPaint = (Pp) => { Pp.fill(C.sand); Pp.felt(0.8); Pp.layer((g) => { g.beginPath(); g.arc(0, 0.02, 0.3, 0, PI); g.fill(); }, shade(C.sand, 0.16), { rim: 0.6, lip: 0.7, shadow: 0.5 }); Pp.marks('hatch', { color: rgba(C.sandDark, 0.55), alpha: 0.4, size: 0.04, angle: 1.2, density: 0.9 }); };
    part('hat', [capPts, capPaint], [capPts, capPaint], { parent: neck, y: 1.03, z: 0.1 });
    const arm = (i) => drawnPiece((gg, ink) => { gg.fillStyle = ink(i ? '#5d6f8c' : '#6f82a0'); D.rect(gg, -0.13, 0.36, 0.26, 0.56, 0.09); gg.fillStyle = ink('#e9c29a'); D.rect(gg, -0.09, 0.08, 0.18, 0.36, 0.06); }, { w: 0.34, h: 0.95, name: `arm ${i}` });
    const arms = [-1, 1].map((s, i) => { const p = pivot(s * (0.44 + 0.13 + TH / 2 + 0.01), 1.92, 0); part(`arm ${i}`, arm(i), arm(i), { y: -0.9, parent: p, depth: 0.26 }); return p; });
    // the axe: a fat handle with a steel head (one connected cut), in the right hand
    const axe = card([fromDrawing((gg) => { D.rect(gg, -0.05, 0, 0.1, 0.95, 0.04); D.poly(gg, [[0.03, 0.62], [0.5, 0.56], [0.52, 0.86], [0.03, 0.9]]); }, { w: 1.3, h: 1.05 }), (P) => { P.fill(C.wood); P.felt(0.8); P.layer([[0.03, 0.62], [0.5, 0.56], [0.52, 0.86], [0.03, 0.9]], '#b9c0c4', { rim: 0.7, lip: 0.8, shadow: 0.7 }); P.layer([[0.36, 0.585], [0.5, 0.56], [0.52, 0.86], [0.36, 0.875]], '#e4e8e6', { lip: 0, shadow: 0, shade: 0.2, rim: 0 }); P.innerShade(C.woodDark, { alpha: 0.3, blurPx: 6 }); }], { x: 0, y: -0.25, z: 0.06, parent: arms[1], nm: 'axe' });
    return { pose0: pose, hatP, pose(p = 'stand') {
      for (const a of arms) { a.rotation.x = 0; a.rotation.z = Math.sign(a.position.x) * 0.14; }
      neck.rotation.x = 0; neck.rotation.y = 0; body.rotation.set(0, 0, 0); axe.visible = p !== 'point';
      if (p === 'chop') { arms[1].rotation.x = -2.3; arms[1].rotation.z = 0.2; arms[0].rotation.x = -1.6; arms[0].rotation.z = -0.6; neck.rotation.x = 0.2; }
      if (p === 'point') { arms[1].rotation.x = -1.6; arms[1].rotation.z = 0.5; neck.rotation.y = -0.15; }
    } };
  });
}

/** A little monkey of the troop as one printed card (extras are flat cards that face the camera). pose: cheer | point |
 *  clap | sit | wave | weep | sleep (the old monkey: grey fur, eyes closed, lying down). */
export function monkeyCard(seed, { pose = 'cheer', old = false } = {}) {
  const fur = old ? '#b9b2a6' : C.fur, furD = old ? '#9a9488' : C.furDark, face = old ? '#e9dcc8' : C.face, w = pose === 'sleep' ? 2.6 : 1.9, h = pose === 'sleep' ? 1.2 : 2.1;
  return drawnPiece((g, ink) => {
    const arm = (x0, y0, x1, y1, wd) => fillLimb(g, x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, wd, wd * 0.8);
    if (pose === 'sleep') {
      g.fillStyle = ink(fur); D.ell(g, 0, 0.5, 0.95, 0.45);                                                     // lying on its side
      g.fillStyle = ink(fur); D.ell(g, -0.95, 0.62, 0.42, 0.4); D.ell(g, -1.3, 0.8, 0.14, 0.14); D.ell(g, -0.62, 0.84, 0.14, 0.14);
      g.fillStyle = ink(face); D.ell(g, -0.98, 0.52, 0.26, 0.22); D.ell(g, -0.93, 0.74, 0.2, 0.16);
      eyes(g, ink, { y: 0.62, dx: 0.12, closed: true });
      g.fillStyle = ink(furD, 'print'); D.ell(g, 0.3, 0.72, 0.42, 0.1);
      fillLimb(g, 0.9, 0.5, 1.3, 0.2, 1.2, 0.9, 0.16, 0.14);                                                   // the tail
      g.fillStyle = ink(fur); D.ell(g, 0.35, 0.3, 0.3, 0.14);                                                  // a foot
      return;
    }
    g.fillStyle = ink(furD); D.ell(g, 0, 0.78, 0.62, 0.56);                                                    // the body's shaded back
    g.fillStyle = ink(fur); D.ell(g, 0, 0.8, 0.56, 0.5);
    g.fillStyle = ink(face); D.ell(g, 0, 0.72, 0.3, 0.32);                                                     // the belly
    g.fillStyle = ink(fur); D.ell(g, -0.28, 0.14, 0.17, 0.13); D.ell(g, 0.28, 0.14, 0.17, 0.13);                // feet
    arm(-0.45, 1.05, pose === 'cheer' || pose === 'clap' ? -0.75 : pose === 'sit' ? -0.7 : -0.62, pose === 'cheer' ? 1.85 : pose === 'clap' ? 1.25 : pose === 'weep' ? 1.6 : 0.6, 0.2);
    arm(0.45, 1.05, pose === 'cheer' ? 0.75 : pose === 'point' || pose === 'wave' ? 0.95 : pose === 'clap' ? 0.2 : 0.62, pose === 'cheer' ? 1.85 : pose === 'point' ? 2.05 : pose === 'wave' ? 1.95 : pose === 'clap' ? 1.25 : 0.6, 0.2);
    fillLimb(g, 0.35, 0.45, 1.05, 0.2, 1.1, 0.95, 0.18, 0.15); g.beginPath(); g.arc(1.1, 0.95, 0.075, 0, TAU); g.fill();   // the tail
    g.fillStyle = ink(fur); D.ell(g, 0, 1.6, 0.52, 0.5); D.ell(g, -0.54, 1.66, 0.16, 0.16); D.ell(g, 0.54, 1.66, 0.16, 0.16);   // the head, the ears
    g.fillStyle = ink(C.faceShade, 'print'); D.ell(g, -0.54, 1.66, 0.09, 0.09); D.ell(g, 0.54, 1.66, 0.09, 0.09);
    g.fillStyle = ink(face); D.ell(g, -0.16, 1.42, 0.23, 0.22); D.ell(g, 0.16, 1.42, 0.23, 0.22); D.ell(g, 0, 1.66, 0.3, 0.26);
    eyes(g, ink, { y: 1.62, dx: 0.14, rx: 0.065, ry: 0.085, closed: pose === 'weep' });
    if (pose === 'weep') { g.fillStyle = ink('#9fd0e8', 'print'); D.ell(g, -0.14, 1.42, 0.05, 0.08); g.strokeStyle = ink('#7a2a18', 'print'); g.lineWidth = 0.035; g.beginPath(); g.arc(0, 1.5, 0.08, 1.15 * PI, 1.85 * PI); g.stroke(); }
    else smile(g, ink, 1.36, 0.09);
    cheeks(g, ink, 1.4, 0.27);
  }, { w: w + 0.5, h: h + 0.3, name: `monkey ${pose}` });
}

export { doll, TH };
