// book.js — the physical book of 《孙悟空拜师学艺》: board, page blocks, leaves (a printed sheet with pop-ups glued to
// each face), the page turn about the gutter, and the flat-stack choreography of every pop-up on a page.
// Coordinates: the gutter on x = 0 (it runs from near to far), the near edge of the spread on z = ZN, 1 unit = 1 cm.
// A page face frame has x = the reader's left/right, y = up from the sheet, z = world z; a piece stands at depth d from
// the near edge (z = ZN - d). Leaf j carries the right page of spread j-1 on its top face and the left page of spread j
// on its underside (leaf 0: the first left page). Turning leaf j by 180 deg about the gutter moves it from the right to
// the left, where its underside becomes the next spread's left page, upright and the right way round.
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, hinge, paperMaterial } from 'papercraft/lib/paperkit-3d.js';
import { STORY } from './story.js';
import { C } from './palette.js';
import { textBlock, blit } from './text.js';
export { textBlock, blit } from './text.js';

export const PAGE_W = 25, PAGE_D = 25, ZN = 9, ZF = ZN - PAGE_D;
export const SHEET = 0.07, BOARD = 0.3, STACK_TOP = 0.9;
export const AXIS = STACK_TOP + SHEET / 2;     // a turning leaf's fold axis: the gutter, mid-sheet
export const UNDER = AXIS - SHEET - 0.014;     // the next leaf waits under the open one
export const GUTTER = (x0, y0, x1, y1) => Math.abs(x0) < 1e-6 && Math.abs(x1) < 1e-6;   // the fold edge: no cut edge

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A wobbly hand-cut polygon (a torn paper region), filled with `fill` and a pale fibrous fringe. */
export function torn(g, pts, fill, r, { fringe = 'rgba(255,249,232,0.75)', lw = 0.16, amp = 0.14 } = {}) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 0.3));
    for (let k = 0; k < n; k++) { const t = k / n, j = (r() - 0.5) * 2 * amp + Math.sin((ax + ay + t * L) * 2.3) * amp * 0.5; out.push([ax + (bx - ax) * t + j, ay + (by - ay) * t + (r() - 0.5) * amp]); }
  }
  g.beginPath(); out.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (fringe) { g.strokeStyle = fringe; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
  return out;
}
const rounded = (x0, y0, x1, y1, k) => { const p = []; for (const [cx, cy, a0] of [[x1 - k, y0 + k, -Math.PI / 2], [x1 - k, y1 - k, 0], [x0 + k, y1 - k, Math.PI / 2], [x0 + k, y0 + k, Math.PI]]) for (let i = 0; i <= 6; i++) p.push([cx + Math.cos(a0 + (Math.PI / 2) * i / 6) * k, cy + Math.sin(a0 + (Math.PI / 2) * i / 6) * k]); return p; };
/** Soft printed cloud blobs (two tones, no pattern) in a region. */
export function cloudsPrinted(g, r, { x0, x1, y0, y1, n = 3, scale = 1, color = C.cloud, shade = C.cloudShade }) {
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5 + (r() - 0.5) * 0.5) / n * (x1 - x0), cy = y0 + r() * (y1 - y0), s = scale * (1.6 + r() * 1.1);
    const lobes = []; for (let k = 0; k < 5; k++) { const a = Math.PI * (k / 4); lobes.push([cx + Math.cos(a) * s * 1.25, cy + Math.sin(a) * s * 0.62 * (0.7 + r() * 0.5), s * (0.36 + r() * 0.2)]); }
    g.fillStyle = shade; for (const [x, y, rr] of lobes) { g.beginPath(); g.arc(x, y - 0.1, rr, 0, 7); g.fill(); }
    g.fillStyle = color; for (const [x, y, rr] of lobes) { g.beginPath(); g.arc(x, y, rr * 0.93, 0, 7); g.fill(); }
    g.fillStyle = shade; g.fillRect(cx - s * 1.2, cy - s * 0.4, s * 2.4, 0.1);
  }
}

/** The print of one page face of a spread (used for a top face and, mirrored by makeCard, for an underside). */
function paintFace(pagePrint, sp, side) {
  const L = side === 'L';
  const text = L ? textBlock({ lines: sp.lines, size: 1.0, lineH: 1.32, color: C.ink }) : null;
  const title = L ? textBlock({ lines: [sp.title], size: 1.5, lineH: 1.5, color: C.title }) : null;
  const folio = L ? null : textBlock({ lines: [String(sp.n)], size: 1.1, lineH: 1.2, color: C.soft });
  return (P) => {
    const { g, box, r } = P;
    P.gradient(C.pageB, C.pageA, 0.5); P.felt(0.5);
    // the printed world of this spread (its ground, water, far sky), inside an unprinted margin
    g.save(); g.beginPath(); g.rect(box.x0 + (L ? 1.0 : 0), 1.0, box.w - 1.0, box.h - 2.0); g.clip();
    pagePrint(sp, side)?.(P, side);
    g.restore();
    // the text panel on the left page: a lighter cream card glued on, its text printed
    if (L) {
      // the title at the panel's far (upper) edge, the lines below it running toward the reader
      const px0 = box.x0 + 1.25, px1 = box.x1 - 1.75, py0 = 0.9, py1 = 10.6, ty = py1 - 0.45;
      P.layer(rounded(px0, py0, px1, py1, 0.5), C.panel, { lip: 0.9, shadow: 1.1, rim: 0.5, depth: 1.4 });
      P.draw((gg) => {
        // a peach blossom stamped beside the title
        const fx = px1 - 1.15, fy = ty - 0.95;
        for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3; gg.fillStyle = C.blossom; gg.beginPath(); gg.ellipse(fx + Math.cos(a) * 0.36, fy + Math.sin(a) * 0.36, 0.3, 0.22, a, 0, 7); gg.fill(); }
        gg.fillStyle = C.blossomHeart; gg.beginPath(); gg.arc(fx, fy, 0.14, 0, 7); gg.fill();
        blit(gg, title, px0 + 1.0, ty);
        blit(gg, text, px0 + 1.0, ty - title.h - 0.3);
      });
    } else if (folio) {
      P.draw((gg) => blit(gg, folio, box.x1 - 2.3, 1.15));
    }
    // the gutter dip: the sheet curves into the spine, shaded on the side away from the key (the key is upper left)
    P.draw((gg) => {
      const w = 2.6, x1 = 0, x0 = L ? w : -w;
      const gr = gg.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(60,34,14,0)'); gr.addColorStop(0.55, P2.rgba(C.shadow, L ? 0.2 : 0.1)); gr.addColorStop(1, L ? 'rgba(50,26,10,0.5)' : 'rgba(90,50,20,0.3)');
      gg.fillStyle = gr; gg.fillRect(Math.min(x0, x1), box.y0 - 1, w, box.h + 2);
      gg.fillStyle = 'rgba(40,20,8,0.55)'; gg.fillRect(L ? -0.07 : 0, box.y0 - 1, 0.07, box.h + 2);
    });
  };
}
/** An underside (a verso) prints its own cut edge: makeCard prints only the top face's. */
const versoPaint = (pagePrint, sp) => (P) => { paintFace(pagePrint, sp, 'L')(P); P.rim({ width: 0.05, skip: GUTTER }); };

// ---- the engine -------------------------------------------------------------------------------------------------------------
export function createBook(H, { pagePrint }) {
  const T = H.THREE, paper = H.paper, scene = H.scene;
  const hinges = [], leaves = new Map(), built = STORY.map(() => ({})), glowers = [];
  const leanR = P2.rng(7), turnR = P2.rng(11);
  const DEG = Math.PI / 180;
  let cur = 0, anim = null, riseAt = 0, nowT = 0;

  // ---- the block: board covers, the page blocks with their sheet edges
  const edgeCanvas = document.createElement('canvas'); edgeCanvas.width = 512; edgeCanvas.height = 256;
  { const g = edgeCanvas.getContext('2d'), r = P2.rng(5); g.fillStyle = C.blockSide; g.fillRect(0, 0, 512, 256);
    for (let y = 6 + r() * 8; y < 256; y += 9 + r() * 13) { g.strokeStyle = P2.rgba(r() < 0.22 ? '#a5926c' : C.blockLine, 0.4 + r() * 0.4); g.lineWidth = 0.8 + r() * 1.1; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + (r() - 0.5) * 1.8); g.stroke(); } }
  const coverCanvas = document.createElement('canvas'); coverCanvas.width = coverCanvas.height = 256;
  { const g = coverCanvas.getContext('2d'), r = P2.rng(9); g.fillStyle = C.cover; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { g.fillStyle = P2.rgba(r() < 0.5 ? C.coverDark : C.coverDot, 0.16 + r() * 0.12); g.beginPath(); g.arc(r() * 256, r() * 256, 1.6 + r() * 2.6, 0, 7); g.fill(); } }
  const tex = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const edgeMat = paperMaterial({ map: tex(edgeCanvas) }), coverMat = paperMaterial({ map: tex(coverCanvas) }), plainMat = paperMaterial({ color: C.blockSide });
  const box = (w, h, d, x, y, z, mats) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mats); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const ZC = (ZN + ZF) / 2;
  box(PAGE_W * 2 + 1.7, BOARD, PAGE_D + 1.7, 0, BOARD / 2, ZC, [coverMat, coverMat, coverMat, coverMat, coverMat, coverMat]);
  const underTop = UNDER - SHEET / 2;
  box(PAGE_W - 0.05, STACK_TOP - BOARD, PAGE_D - 0.12, -PAGE_W / 2 - 0.025, (STACK_TOP + BOARD) / 2, ZC, [edgeMat, edgeMat, plainMat, plainMat, edgeMat, edgeMat]);
  box(PAGE_W - 0.05, underTop - BOARD, PAGE_D - 0.12, PAGE_W / 2 + 0.025, (underTop + BOARD) / 2, ZC, [edgeMat, edgeMat, plainMat, plainMat, edgeMat, edgeMat]);
  // the spine: a narrow strip of cover paper seen in the gutter at the near and far ends
  box(0.06, STACK_TOP - BOARD, PAGE_D - 0.1, 0, (STACK_TOP + BOARD) / 2, ZC, [coverMat, coverMat, coverMat, coverMat, coverMat, coverMat]);

  // ---- leaves
  function leaf(j) {
    if (leaves.has(j)) return leaves.get(j);
    const first = j === 0, g = new T.Group();
    g.position.set(0, AXIS, 0); g.visible = false;
    const x0 = first ? -PAGE_W : 0, rect = [[x0, 0], [x0 + PAGE_W, 0], [x0 + PAGE_W, PAGE_D], [x0, PAGE_D]];
    const verso = first ? null : STORY[j] || null;
    const sheet = makeCard(rect, {
      paint: paintFace(pagePrint, first ? STORY[0] : STORY[j - 1], first ? 'L' : 'R'), back: verso ? versoPaint(pagePrint, verso) : false,
      paper, thickness: SHEET, edgeWidth: 0.05, pxPerUnit: 34, backRes: 1, seed: 3 + j, contact: { amount: 0 }, folds: GUTTER,
    });
    sheet.rotation.x = -Math.PI / 2; sheet.position.set(0, 0, ZN); sheet.name = `leaf ${j}`; g.add(sheet);
    const front = { frame: new T.Group(), side: first ? 'L' : 'R', list: [], leaf: j, spread: first ? 0 : j - 1 };
    front.frame.position.y = SHEET / 2; g.add(front.frame);
    const back = { frame: new T.Group(), side: 'L', list: [], leaf: j, spread: j };
    back.frame.position.y = -SHEET / 2; back.frame.rotation.z = Math.PI; g.add(back.frame);
    scene.add(g);
    const L = { j, g, sheet, front, back };
    leaves.set(j, L); return L;
  }
  const face = (k, side) => (side === 'R' ? leaf(k + 1).front : k === 0 ? leaf(0).front : leaf(k).back);

  // ---- placing a pop-up on a face
  const autoYaw = (x, z, kind) => {
    const phi = Math.atan2(H.camera.position.x - x, H.camera.position.z - z), t = turnR();
    if (!kind) return phi + (t - 0.5) * 2 * 14 * DEG;
    if (kind === 'quarter') return phi - 55 * DEG + (t - 0.5) * 20 * DEG;
    return phi + (t < 0.5 ? -1 : 1) * (24 + (t - 0.5) * 16) * DEG;
  };
  /** put(node, face, { x, d, h, w, fold, yaw, kind, sway, y }): a card or construction on a fold line at depth d.
   *  fold 'back' (default): it lies toward the far edge when flat, face up. fold 'front': toward the reader, face down
   *  (the tall backdrops at the far edge: their flat body would else hang past the book). y: the crease's height over the
   *  sheet (lay() sets it from the flat stack). Returns the hinge; node.userData.follow(p) is driven for linked parts. */
  function put(node, F, o) {
    const { x, d = 0, h, fold = 'back' } = o, z = o.z ?? ZN - d;
    const hh = hinge(node, { at: new T.Vector3(x, o.y ?? 0.03, z), yaw: o.yaw ?? autoYaw(x, z, o.kind ?? null), open: 0,
      size: o.size ?? Math.min(1, h / 12), flat: fold === 'front' ? Math.PI / 2 - 0.012 : -Math.PI / 2 + 0.012,
      rest: o.lean ?? (leanR() - 0.5) * 0.06 });
    F.frame.add(hh.group);
    Object.assign(hh, { face: F, x, z, d, h, w: o.w ?? 0, fold, swayAmp: o.sway ?? 0, up: 0, down: 0, jit: leanR() * 0.04, name: o.name || node.name || '', lamp: o.lamp || null });
    hinges.push(hh); F.list.push(hh);
    if (node.userData.glow) { glowers.push(node); node.traverse((m) => m.userData.setGlow?.(0.35)); }
    return hh;
  }
  /** The flat stack of one face: back-folded pieces get a crease height above every farther piece whose flat body
   *  they lie over (nearer = higher, so each rises clear of the one under it); forward-folded ones go on top of all.
   *  A piece's flat footprint: x from fx0 to fx1 (default: its width about x), depth from fd0 to fd1 (default: its crease
   *  d to d + its height). */
  function lay(list) {
    const back = list.filter((p) => (p.fold || 'back') === 'back').sort((a, b) => b.d - a.d);
    const placed = []; let top = 0.03;
    for (const p of back) {
      const hw = (p.w ?? 0) / 2, a = { x0: p.fx0 ?? p.x - hw, x1: p.fx1 ?? p.x + hw, d0: p.fd0 ?? p.d, d1: p.fd1 ?? p.d + p.h };
      let y = 0.03;
      for (const q of placed) if (a.x0 < q.x1 + 0.12 && a.x1 > q.x0 - 0.12 && a.d0 < q.d1 && a.d1 > q.d0) y = Math.max(y, q.y + 0.11);
      p.y = a.y = y; placed.push(a); top = Math.max(top, y + 0.11);
    }
    for (const p of list) if ((p.fold || 'back') === 'front') p.y = top + 0.04;
  }

  // ---- choreography: the nearest back-folded piece rises first and folds last; a forward-folded backdrop rises
  // first (it lies on top of the flat stack) and falls last, over the flat rows toward the reader.
  const facesOf = (k) => [face(k, 'L'), face(k, 'R')];
  function rise(k, t0 = 0) {
    for (const F of facesOf(k)) {
      const back = F.list.filter((h) => h.fold === 'back'), front = F.list.filter((h) => h.fold === 'front').sort((a, b) => a.d - b.d);
      const dMin = back.length ? Math.min(...back.map((h) => h.d)) : 0;
      for (const h of back) { h.up = t0 + 0.5 + (h.d - dMin) * 0.045 + h.jit; h.set(1, h.up); }   // the nearest first
      front.forEach((h, i) => { h.up = t0 + 0.04 + i * 0.1; h.set(1, h.up); });
    }
    riseAt = nowT + t0;
  }
  function fall(k) {
    for (const F of facesOf(k)) {
      const back = F.list.filter((h) => h.fold === 'back'), front = F.list.filter((h) => h.fold === 'front').sort((a, b) => a.d - b.d);
      const dMax = back.length ? Math.max(...back.map((h) => h.d)) : 0;
      for (const h of back) { h.down = (dMax - h.d) * 0.035 + h.jit * 0.5; h.set(0, h.down); }   // the farthest first: the reverse of the rise
      front.forEach((h, i) => { h.down = 0.78 + i * 0.07; h.set(0, h.down); });
    }
  }
  /** Spread k open: its leaf on the left on top of the k turned leaves, the next on the right, the one after under it;
   *  only this spread's pop-ups are shown (the others lie flat inside the closed book). */
  function show(k) {
    for (const [, L] of leaves) { L.g.visible = false; L.front.frame.visible = L.back.frame.visible = false; }
    for (const side of ['L', 'R']) face(k, side).frame.visible = true;
    leaf(0).g.visible = k === 0;
    if (k >= 1) { const L = leaf(k); L.g.visible = true; L.g.rotation.z = Math.PI; L.g.position.y = AXIS + k * SHEET; }
    const R = leaf(k + 1); R.g.visible = true; R.g.rotation.z = 0; R.g.position.y = AXIS;
    if (k + 2 < STORY.length) { const U = leaf(k + 2); U.g.visible = true; U.g.rotation.z = 0; U.g.position.y = UNDER; }
    cur = k;
  }
  const T_FALL = 1.45, T_FLIP = 1.3, T_SETTLE = 0.3;
  /** Turn to spread `to` (one step either way): the pop-ups fold flat, the leaf turns about the gutter, the next spread rises. */
  function turn(to) {
    if (anim || to === cur || to < 0 || to >= STORY.length) return false;
    fall(cur);
    const fwd = to > cur;
    const mover = fwd ? leaf(to) : leaf(cur);
    if (fwd) { if (to + 1 < STORY.length) { const U = leaf(to + 1); U.g.visible = true; U.g.rotation.z = 0; U.g.position.y = UNDER; } }
    else { const D = leaf(cur + 1); D.g.position.y = AXIS; }
    if (!fwd) { const left = to === 0 ? leaf(0) : leaf(to); left.g.visible = true; if (to >= 1) { left.g.rotation.z = Math.PI; left.g.position.y = AXIS + to * SHEET; } }
    for (const side of ['L', 'R']) face(to, side).frame.visible = true;   // the next spread's pop-ups, flat, swing with its leaf
    anim = { t: 0, from: cur, to, fwd, mover, covered: false };
    return true;
  }
  function tick(dt) {
    if (!anim) return;
    const a = anim; a.t += dt; nowT += dt;
    const u = (a.t - T_FALL) / T_FLIP;
    if (a.fwd) {
      const U = a.to + 1 < STORY.length ? leaf(a.to + 1) : null;
      if (u > 0) {
        const s = u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        a.mover.g.rotation.z = Math.PI * s; a.mover.g.position.y = AXIS + a.to * SHEET * s;   // it settles on the turned leaves
        if (U) U.g.position.y = UNDER + (AXIS - UNDER) * smooth(0.1, 0.45, s);
        if (s > 0.97 && !a.covered) { a.covered = true; face(a.from, 'L').frame.visible = false; }   // just before it covers the left page
      }
      if (a.t >= T_FALL + T_FLIP) { a.mover.g.rotation.z = Math.PI; if (a.from >= 1) leaf(a.from).g.visible = false; else leaf(0).g.visible = false; }
    } else {
      const D = leaf(a.from + 1);
      D.g.position.y = AXIS - (AXIS - UNDER) * smooth(0, 0.25, a.t);
      if (u > 0) {
        const s = u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        a.mover.g.rotation.z = Math.PI * (1 - s); a.mover.g.position.y = AXIS + a.from * SHEET * (1 - s);
        if (s > 0.5 && !a.covered) { a.covered = true; face(a.from, 'L').frame.visible = false; }   // its pop-ups now hang under it
      }
      if (a.t >= T_FALL + T_FLIP) { a.mover.g.rotation.z = 0; if (a.from + 2 < STORY.length) leaf(a.from + 2).g.visible = false; }
    }
    if (a.t >= T_FALL + T_FLIP + T_SETTLE) { const to = a.to; show(to); anim = null; rise(to, 0); }
  }

  /** Build a spread's pop-ups from its layout (a generator of descriptors from spreads.js), one piece per step, so the
   *  page never stalls: `for (const _ of book.build(k)) await frame`. A second call builds nothing. */
  function* build(k) {
    const sp = STORY[k], B = built[k];
    for (const side of ['R', 'L']) {
      if (B[side]) continue;
      const list = sp.layout.filter((p) => p.side === side);
      lay(list);
      const F = face(k, side), made = {};
      for (const p of list) {
        const node = p.make();
        if (p.id) made[p.id] = node;
        const frame = p.ride ? made[p.ride]?.userData?.deck : null;   // a piece standing on a construction's level deck
        p.h = put(node, frame ? { frame, list: F.list, side, spread: k } : F, p);
        if (p.pose && node.userData.pose) node.userData.pose(p.pose);
        yield;
      }
      B[side] = true;
    }
  }
  const isBuilt = (k) => !!(built[k].L && built[k].R);
  const flat = () => { for (const h of hinges) h.reset(0); nowT = 0; anim = null; };
  /** The book's own clock (the harness's fixed step, via tick): restart() rewinds it. */
  const tock = (dt) => { if (!anim) nowT += dt; };

  return { hinges, leaves, leaf, face, put, lay, rise, fall, show, turn, tick, tock, build, isBuilt, flat, glowers,
    get cur() { return cur; }, get anim() { return anim; }, get riseAt() { return riseAt; },
    get time() { return nowT; } };
}
