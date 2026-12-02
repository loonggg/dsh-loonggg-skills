// spreads.js — the layout of every spread of 《孙悟空拜师学艺》: the pop-ups of each page face as descriptors (cheap:
// the book lays out their flat stack and builds them one by one) and the flat print of each page.
// Depth d runs from the near edge of the page (0) to the far edge (25). The text panel of the left page takes d 1-10.5;
// pop-ups stand from d 8 (right page) / d 10.4 (left page) to d 23.5. The tall backdrops at the far edge fold FORWARD
// (fold: 'front'): their flat body would else hang past the book. Everything else folds back, so a piece's flat body
// reaches d + h and must stay on the page: nested hill sails get heights that leave their footprints clear of each other.
import * as ART from './art.js';
import * as FIG from './figures.js';
import { C } from './palette.js';
import { STORY } from './story.js';
import { torn } from './book.js';
const { shade, mix, rgba } = ART;

const CTX = { paper: null, seed: 1 };
const nextSeed = () => CTX.seed++;
const X = (side, u) => (side === 'L' ? -u : u);        // u = distance from the gutter

/** One pop-up: side 'L' | 'R'; x = world x; d = crease depth; h = height; w = width (the flat stack). make() builds it. */
let OUT = [];   // the descriptors of the spread being laid out
const SKY = { L: [], R: [] };   // the sun, moon and clouds glued behind (or in front of) the spread's backdrop, per page
const piece = (side, x, d, h, make, o = {}) => OUT.push({ side, x, d, h, w: o.w ?? 0, fold: o.fold || 'back', sway: o.sway ?? 0, kind: o.kind ?? null, yaw: o.yaw ?? null,
  lean: o.lean ?? null, name: o.name || '', id: o.id || null, ride: o.ride || null, pose: o.pose || null, z: o.z, lamp: o.lamp || null, fx0: o.fx0, fx1: o.fx1, fd0: o.fd0, fd1: o.fd1, make });
const cardOf = ([pts, paint], seed, px = 44) => () => ART.makeCard(pts, { paint, paper: CTX.paper, thickness: ART.T, edgeWidth: ART.EDGE, pxPerUnit: px, seed, effects: 1 });
/** Figures a little larger than life against the scenery (the hero ~8 % of the frame's height). */
const scaled = (make, k) => () => { const n = make(); n.scale.setScalar(k); return n; };

// ---- scenery --------------------------------------------------------------------------------------------------------------
const peach = (side, x, d, { h = 7.5, w = 7, own = true, fruit = 7, blossom = 5, sway = 0.7 } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.peachTree(s, CTX.paper, { h, w, own, fruit, blossom }), { w, sway, kind: 'cross', name: 'peach tree' }); };
const pineP = (side, x, d, { h = 9, w = 5, face = false, sway = 0.3 } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.pine(s, CTX.paper, { h, w, face }), { w, sway, kind: 'cross', name: face ? 'pine wukong' : 'pine' }); };
const bambooP = (side, x, d, { h = 9.5, w = 4.2 } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.bamboo(s, CTX.paper, { h, w }), { w, sway: 0.8, kind: 'cross', name: 'bamboo' }); };
const hillSail = (side, x, d, { w = 17, h = 4, base = C.moss, crest = C.mossLight, trees = 6, bumps = 2, treeCol } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.hill(s, CTX.paper, { w, h, base, crest, trees, bumps, treeCol: treeCol || shade(base, -0.45) }), { w, name: 'hill' }); };
/** Nested hill sails whose flat footprints never overlap: each stands clear of the one behind by `gap`. */
const hills = (side, x, { d0 = 13.6, hs = [2.6, 3.4, 3.6], ws = [16.5, 18, 20], cols = [C.mossLight, C.moss, mix(C.moss, C.stone, 0.35)], trees = [5, 7, 8], gap = 0.35 } = {}) => {
  let d = d0; hs.forEach((h, i) => { hillSail(side, x, d, { w: ws[i], h, base: cols[i], trees: trees[i] }); d += h + gap; });
};
/** The tall backdrop: one mountain range across both pages, cut at the gutter (no cut edge there), folding forward. */
/** The sea's backdrop: the horizon strip, carrying its sun and clouds the same way. */
const horizon = (seed, { h = 3.6, d = 23.2 } = {}) => {
  for (const side of ['L', 'R']) piece(side, 0, d, h, () => attach(ART.horizonStrip(seed, CTX.paper, { w: 47.8, h, clip: side === 'R' ? 1 : -1 }), side),
    { fold: 'front', yaw: 0, lean: 0, name: 'horizon' });
};
/** The tall backdrop: one mountain range across both pages, cut at the gutter, folding forward; the sun and clouds
 *  registered for its pages are glued behind it (attach). */
const backdrop = (seed, { h = 12, peaks = 3, trees = 14, waterfall = false, base = C.moss, crest = C.mossLight, rock = C.stone, w = 47.8, d = 23.2 } = {}) => {
  for (const side of ['L', 'R']) piece(side, 0, d, h, () => attach(ART.mountain(seed, CTX.paper, { w, h, peaks, trees, waterfall, base, crest, rock, clip: side === 'R' ? 1 : -1 }), side),
    { fx0: side === 'R' ? 0 : -w / 2, fx1: side === 'R' ? w / 2 : 0, fold: 'front', yaw: 0, lean: 0, name: 'mountain' });
};
const MISTY = { sky: mix(C.sky, '#eef0ea', 0.55), base: mix(C.stone, C.sky, 0.45), crest: mix(C.stone, '#f4f0e0', 0.5), rock: mix(C.stone, C.sky, 0.2) };
const MIST_HILLS = { cols: [mix(C.pine, C.stone, 0.3), mix(C.stone, C.pine, 0.35), mix(C.stone, C.sky, 0.4)], trees: [6, 5, 4] };
const bushP = (side, x, d, { w = 3.2, h = 1.7, flowers = 4, petal = C.blossom, berries = 0, leaf = C.leaf } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.bush(s, CTX.paper, { w, h, flowers, petal, berries, leaf }), { w, sway: 0.3, name: 'bush' }); };
const grassP = (side, x, d, { w = 1.5, h = 0.8 } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.grass(s, CTX.paper, { w, h }), { w, sway: 0.5, name: 'grass' }); };
const flowersP = (side, x, d, { w = 1.7, h = 1.5, petal = C.peachRed } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.flowers(s, CTX.paper, { w, h, petal }), { w, sway: 0.4, name: 'flowers' }); };
const rockP = (side, x, d, { w = 3, h = 1.9, moss = true, half = false, round = false } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.rock(s, CTX.paper, { w, h, moss, half, round }), { w, kind: half ? 'cross' : null, name: 'rock' }); };
const peachPile = (side, x, d, { w = 2.3, h = 1.1 } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.peachPile(s, CTX.paper, { w, h }), { w, name: 'peaches' }); };
const monkey = (side, x, d, { pose = 'cheer', old = false } = {}) => { const s = nextSeed(); return piece(side, x, d, pose === 'sleep' ? 1.4 : 2.5, scaled(cardOf(FIG.monkeyCard(s, { pose, old }), s), 1.2), { w: pose === 'sleep' ? 3.0 : 2.3, name: `monkey ${pose}` }); };
/** A sun, moon or cloud glued to the spread's backdrop (behind it, so it shows over the crest; the moon in front, in
 *  the cave wall's window): u = distance from the gutter, y = its base above the page. */
const skyOn = (side, u, { kind = 'cloud', w = 5, y = 5 } = {}) => { const sd = nextSeed(); SKY[side].push({ x: X(side, u), y, front: kind === 'moon', node: () => ART.skyThing(sd, CTX.paper, { kind, w, stalk: false }) }); };
const attach = (m, side) => { for (const e of SKY[side]) { const n = e.node(); n.position.set(e.x, e.y, e.front ? 0.16 : -0.16); m.add(n); } return m; };
const waveP = (side, x, d, { w = 14, h = 1.3, crests = 7, deep = false } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.wave(s, CTX.paper, { w, h, crests, deep }), { w, name: 'wave' }); };
const lanternP = (side, x, d, { h = 4.8 } = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => ART.lantern(s, CTX.paper, { h }), { w: 2.4, kind: 'cross', name: 'lantern', lamp: { y: h * 0.78, k: 1, dist: 9 } }); };
const simple = (side, x, d, h, fn, o = {}) => { const s = nextSeed(); return piece(side, x, d, h, () => fn(s, CTX.paper), o); };
const figure = (side, x, d, build, { h = 3.4, w = 1.6, pose = 'stand', name = 'figure', yaw = null, ride = null, z } = {}) => piece(side, x, d, h, build, { w, pose, name, yaw, ride, z, lean: 0.004 });
const wukong = (side, x, d, { pose = 'stand', yaw = null, name = 'wukong' } = {}) => { const s = nextSeed(); return figure(side, x, d, scaled(() => FIG.wukong(CTX.paper, { seed: 301 + s, pose }), 1.3), { h: 4.4, pose, name, yaw }); };
const master = (side, x, d, { pose = 'stand', yaw = null, ride = null, z } = {}) => { const s = nextSeed(); return figure(side, x, d, scaled(() => FIG.master(CTX.paper, { seed: 501 + s, pose }), 1.22), { h: 4.8, w: 1.6, pose, name: 'master', yaw, ride, z }); };
const disciple = (side, x, d, { pose = 'stand', yaw = null, robe } = {}) => { const s = nextSeed(); return figure(side, x, d, scaled(() => FIG.disciple(CTX.paper, { seed: 601 + s, pose, robe }), 1.2), { h: 3.1, w: 1.3, pose, name: 'disciple', yaw }); };
const woodsman = (side, x, d, { pose = 'stand', yaw = null } = {}) => { const s = nextSeed(); return figure(side, x, d, scaled(() => FIG.woodsman(CTX.paper, { seed: 701 + s, pose }), 1.22), { h: 4.3, w: 1.8, pose, name: 'woodsman', yaw }); };
const caveWall = (seed, o = {}) => { const h = o.h ?? 12, sgn = side => (side === 'R' ? 1 : -1); for (const side of ['L', 'R']) piece(side, 0, 23.2, h, () => attach(ART.caveWall(seed, CTX.paper, { w: 23.9, h, lamps: 4, window: o.window || null, clip: sgn(side) }), side),
  { fold: 'front', yaw: 0, lean: 0, name: 'cave wall', lamp: [6, 17.9].map((dx) => ({ dx: dx * sgn(side), y: h * 0.5, k: 0.7, dist: 10 })) }); };
const courtyard = (seed) => { backdrop(seed, { h: 12, peaks: 3, trees: 12 }); simple('L', X('L', 12.4), 13.4, 9.1, (s, p) => ART.caveGate(s, p, { w: 8, h: 7.5, open: 1.8, archH: 4.6 }), { w: 9.4, yaw: 0.1, name: 'gate', lamp: { y: 3, k: 0.6, dist: 6 } }); for (const s of ['L', 'R']) hills(s, X(s, 12.4)); skyOn('R', 20.4, { kind: 'sun', w: 4.6, y: 6.5 }); skyOn('L', 8.2, { kind: 'cloud', w: 6.2, y: 7.0 }); skyOn('R', 8.2, { kind: 'cloud', w: 5.4, y: 7.0 }); };

// ---- page prints (flat print on the sheet; y = depth from the near edge) --------------------------------------------------
const band = (x0, x1, d0, d1) => [[x0, d0], [x1, d0], [x1, d1], [x0, d1]];
const edges = (P, side) => { const L = side === 'L', b = P.box; return { L, x0: b.x0 + (L ? 1 : 0.05), x1: b.x1 - (L ? 0.05 : 1), y0: L ? 10.6 : 1.0, y1: b.h - 1 }; };
function printNature(P, side, { sky = C.sky, ground = C.moss, groundFrom = null, water = null, waterTo = 9.4, sand = null, path = null } = {}) {
  const { g, r } = P, { L, x0, x1, y0, y1 } = edges(P, side), gFrom = groundFrom ?? (water ? waterTo + (sand ? 1.4 : 0.3) : 1.0);
  const gr = g.createLinearGradient(0, y1, 0, y0); gr.addColorStop(0, shade(sky, 0.2)); gr.addColorStop(1, mix(sky, C.pageA, 0.5));
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (water) {
    torn(g, band(x0 - 0.3, x1 + 0.3, y0 - 0.3, waterTo + 0.6), water, r, { amp: 0.12, fringe: 'rgba(255,250,236,0.85)' });
    P.marks('wave', { color: rgba(C.foam, 0.75), alpha: 0.8, size: 0.03, density: 0.6, region: { x0, y0, x1, y1: waterTo } });
    g.fillStyle = rgba(C.waterDeep, 0.3); g.fillRect(x0, y0, x1 - x0, 1.4);
  }
  if (sand) torn(g, band(x0 - 0.2, x1 + 0.2, waterTo + 0.2, gFrom + 0.5), sand, r, { amp: 0.14 });
  torn(g, band(x0 - 0.2, x1 + 0.2, gFrom, y1 + 0.5), ground, r, { amp: 0.16 });
  P.marks('leaf', { color: rgba(shade(ground, -0.4), 0.6), alpha: 0.55, size: 0.03, density: 1.0, region: { x0, y0: gFrom, x1, y1 } });          // grass tufts
  P.marks('leaf', { color: rgba(shade(ground, 0.35), 0.7), alpha: 0.5, size: 0.024, density: 0.8, region: { x0, y0: gFrom, x1, y1 } });           // pale blades
  P.marks('dab', { color: rgba(C.blossom, 0.9), alpha: 0.8, size: 0.024, density: 0.16, region: { x0, y0: gFrom, x1, y1 } });                   // tiny flowers
  P.marks('dab', { color: rgba(C.peachRed, 0.8), alpha: 0.7, size: 0.018, density: 0.14, region: { x0, y0: gFrom, x1, y1 } });
  P.marks('dab', { color: rgba(C.stoneDark, 0.7), alpha: 0.5, size: 0.02, density: 0.12, region: { x0, y0: gFrom, x1, y1 } });                  // pebbles
  P.marks('dot', { color: rgba(shade(ground, -0.5), 0.5), alpha: 0.4, size: 0.012, density: 1.2, region: { x0, y0: gFrom, x1, y1 } });
  if (path) {   // a winding path: centre points [u across the page, depth] from near to far, wide near, narrow far
    const Lp = [], Rp = [];
    path.forEach(([u, dd], i) => { const px = x0 + (x1 - x0) * u, pw = 2.4 - 1.6 * i / (path.length - 1); Lp.push([px - pw, dd]); Rp.push([px + pw, dd]); });
    torn(g, [...Lp, ...Rp.reverse()], C.sand, r, { amp: 0.1, lw: 0.12 });
    P.marks('dot', { color: rgba(C.sandDark, 0.8), alpha: 0.5, size: 0.045, density: 0.5, region: { x0, y0: path[0][1], x1, y1: path[path.length - 1][1] } });
  }
}
function printSea(P, side, { shore = false } = {}) {
  const { g, r } = P, { x0, x1, y0, y1 } = edges(P, side);
  const gr = g.createLinearGradient(0, y1, 0, y0); gr.addColorStop(0, mix(C.waterDeep, C.sky, 0.35)); gr.addColorStop(0.5, C.water); gr.addColorStop(1, mix(C.water, C.waterLight, 0.5));
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  P.marks('wave', { color: rgba(C.foam, 0.8), alpha: 0.8, size: 0.034, density: 0.55, region: { x0, y0, x1, y1 } });
  P.marks('dot', { color: rgba('#ffffff', 0.6), alpha: 0.5, size: 0.04, density: 0.35, region: { x0, y0, x1, y1 } });
  if (shore) torn(g, band(x0 - 0.3, x1 + 0.3, y0 - 0.3, 10.6), C.sand, r, { amp: 0.14, fringe: 'rgba(255,250,236,0.9)' });
}
function printCave(P, side, { night = false, rug = null } = {}) {
  const { g, r } = P, { x0, x1, y0, y1 } = edges(P, side), c = night ? '#4a4e50' : mix(C.stone, '#8a7a62', 0.5);
  const gr = g.createLinearGradient(0, y1, 0, y0); gr.addColorStop(0, shade(c, -0.25)); gr.addColorStop(1, shade(c, 0.12));
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  P.marks('brick', { color: rgba('#15181a', 0.75), alpha: 0.7, size: 0.11, density: 0.9, region: { x0, y0, x1, y1 } });
  P.marks('brick', { color: rgba(shade(c, 0.55), 0.5), alpha: 0.35, size: 0.11, density: 0.9, angle: 0, region: { x0: x0 + 0.05, y0: y0 + 0.05, x1: x1 + 0.05, y1: y1 + 0.05 } });
  P.marks('dot', { color: rgba('#0e1214', 0.6), alpha: 0.35, size: 0.05, density: 0.4, region: { x0, y0, x1, y1 } });
  P.marks('dot', { color: rgba(shade(c, 0.5), 0.8), alpha: 0.3, size: 0.045, density: 0.3, region: { x0, y0, x1, y1 } });
  if (rug) printRug(g, rug, night);
}
/** A round woven rug lying on the cave floor: a red field, two cream rings, a ring of diamonds. */
function printRug(g, { x, y, rx, ry }, night) {
  const cream = rgba('#ecd2a0', 0.92), field = rgba(night ? '#b04a32' : '#a8432d', 0.96);
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  g.fillStyle = rgba('#1a1410', 0.35); g.beginPath(); g.arc(0.12, 0.16, rx, 0, 7); g.fill();     // its short shadow on the floor
  g.fillStyle = field; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill();
  g.strokeStyle = cream; g.lineWidth = 0.22; g.beginPath(); g.arc(0, 0, rx * 0.86, 0, 7); g.stroke();
  g.lineWidth = 0.1; g.beginPath(); g.arc(0, 0, rx * 0.56, 0, 7); g.stroke();
  g.fillStyle = cream;
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, rr = rx * 0.71; g.save(); g.translate(Math.cos(a) * rr, Math.sin(a) * rr); g.rotate(a + Math.PI / 4); g.fillRect(-0.26, -0.26, 0.52, 0.52); g.restore(); }
  g.beginPath(); g.arc(0, 0, rx * 0.22, 0, 7); g.fill(); g.fillStyle = field; g.beginPath(); g.arc(0, 0, rx * 0.12, 0, 7); g.fill();
  g.restore();
}
function printCourtyard(P, side, o = {}) { printNature(P, side, { ground: mix(C.moss, C.stone, 0.2), ...o }); }

// ---- the page prints (flat print on the sheet; y = depth from the near edge), by spread key: a leaf prints its
// page whenever it is made, which can be before that spread's layout runs ------------------------------------------------
const PRINTS = {
  [STORY[0].key]: { L: (P) => printNature(P, 'L', { water: C.water, waterTo: 13.4 }), R: (P) => printNature(P, 'R', { water: C.water, waterTo: 9.4, sand: C.sand }) },
  [STORY[1].key]: { L: (P) => printNature(P, 'L', { sky: mix(C.sky, '#f6e2d2', 0.4) }), R: (P) => printNature(P, 'R', { sky: mix(C.sky, '#f6e2d2', 0.4), path: [[0.62, 1.0], [0.52, 6], [0.46, 12]] }) },
  [STORY[2].key]: { L: (P) => printNature(P, 'L', { clouds: 1 }), R: (P) => printNature(P, 'R', { water: C.water, waterTo: 10.2 }) },
  [STORY[3].key]: { L: (P) => printNature(P, 'L', { sky: mix(C.sky, '#f6d9c4', 0.55), ground: mix(C.moss, '#c9a35a', 0.12) }), R: (P) => printNature(P, 'R', { sky: mix(C.sky, '#f6d9c4', 0.55), ground: mix(C.moss, '#c9a35a', 0.12) }) },
  [STORY[4].key]: { L: (P) => printSea(P, 'L', { shore: true }), R: (P) => printSea(P, 'R') },
  [STORY[5].key]: { L: (P) => printNature(P, 'L', { ...MISTY, ground: mix(C.moss, C.stone, 0.3) }), R: (P) => printNature(P, 'R', { ...MISTY, ground: mix(C.moss, C.stone, 0.3), path: [[0.78, 2], [0.52, 11.5], [0.42, 22]] }) },
  [STORY[6].key]: { L: (P) => printNature(P, 'L', { ...MISTY, ground: mix(C.moss, C.stone, 0.25) }), R: (P) => printNature(P, 'R', { ...MISTY, ground: mix(C.moss, C.stone, 0.25) }) },
  [STORY[7].key]: { L: (P) => printCave(P, 'L'), R: (P) => printCave(P, 'R', { rug: { x: 11.5, y: 10.4, rx: 6, ry: 3.4 } }) },
  [STORY[8].key]: { L: (P) => printCourtyard(P, 'L'), R: (P) => printCourtyard(P, 'R', { path: [[0.5, 1.0], [0.46, 6], [0.5, 13]] }) },
  [STORY[9].key]: { L: (P) => printCave(P, 'L', { night: true }), R: (P) => printCave(P, 'R', { night: true, rug: { x: 11.5, y: 10.4, rx: 6.2, ry: 3.6 } }) },
  [STORY[10].key]: { L: (P) => printCourtyard(P, 'L'), R: (P) => printCourtyard(P, 'R') },
  [STORY[11].key]: { L: (P) => printCourtyard(P, 'L'), R: (P) => printCourtyard(P, 'R') },
  [STORY[12].key]: { L: (P) => printNature(P, 'L', { water: C.water, waterTo: 13.4 }), R: (P) => printNature(P, 'R', { water: C.water, waterTo: 7.4, sand: C.sand }) },
};

// ---- the spreads ----------------------------------------------------------------------------------------------------------
function huaguoshan() {
  backdrop(41, { h: 12, peaks: 4, trees: 16, waterfall: true });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4));
  skyOn('L', 20.4, { kind: 'sun', w: 4.4, y: 6.5 });
  skyOn('R', 20.6, { kind: 'moon', w: 3.8, y: 4.2 });
  skyOn('L', 8.2, { kind: 'cloud', w: 6, y: 7.0 });
  skyOn('R', 8.2, { kind: 'cloud', w: 5, y: 7.0 });
  rockP('R', X('R', 11), 12.2, { w: 4.7, h: 4.5, half: true, moss: false, round: true });
  rockP('R', X('R', 8.2), 11.6, { w: 2.6, h: 1.5, round: true });
  rockP('R', X('R', 14.3), 11.8, { w: 2.4, h: 1.3, round: true });
  bushP('R', X('R', 14.8), 10.6, { w: 3, h: 1.6, flowers: 5 });
  peach('R', X('R', 20.6), 11.2, { h: 7.4, w: 6.6 });
  peach('L', X('L', 7.2), 11.4, { h: 8, w: 7.2 });
  peach('L', X('L', 20.4), 11.6, { h: 6.8, w: 6, fruit: 9 });
  bushP('L', X('L', 13.8), 11.2, { w: 3.4, h: 1.8, flowers: 4, petal: C.peachRed, berries: 4 });
  bushP('L', X('L', 3.6), 11.6, { w: 2.6, h: 1.4, flowers: 3 });
  monkey('R', X('R', 6.6), 9.9, { pose: 'cheer' });
  monkey('R', X('R', 16.6), 9.7, { pose: 'wave' });
  monkey('R', X('R', 12.8), 9.4, { pose: 'sit' });
  grassP('R', X('R', 4.6), 9.3, { w: 1.6, h: 0.9 });
  grassP('R', X('R', 9.6), 9.2, { w: 1.3, h: 0.7 });
  flowersP('R', X('R', 19), 9.6, { w: 1.6, h: 1.3 });
  flowersP('R', X('R', 2.6), 9.4, { w: 1.4, h: 1.1, petal: C.blossom });
  waveP('R', X('R', 12.6), 8.2, { w: 21, h: 1.25, crests: 11 });
  waveP('R', X('R', 13.6), 6.4, { w: 17, h: 1.05, crests: 9, deep: true });
  waveP('R', X('R', 6.2), 4.6, { w: 9, h: 0.9, crests: 5 });
  grassP('L', X('L', 10.8), 10.9, { w: 1.5, h: 0.8 });
  flowersP('L', X('L', 17.4), 10.8, { w: 1.5, h: 1.2 });
}
function chushi() {
  backdrop(43, { h: 12, peaks: 3, trees: 14 });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4));
  skyOn('L', 8.2, { kind: 'cloud', w: 6.2, y: 7.0 });
  skyOn('R', 20.4, { kind: 'sun', w: 4.6, y: 6.5 });
  skyOn('R', 8.2, { kind: 'cloud', w: 5.4, y: 7.0 });
  peach('L', X('L', 19.8), 11.4, { h: 7, w: 6.2 });
  peach('L', X('L', 6.6), 11.6, { h: 8, w: 7.2, fruit: 9 });
  peach('R', X('R', 20.8), 11.2, { h: 7.6, w: 6.8 });
  simple('R', X('R', 12.5), 11.9, 11.5, (s, p) => ART.rays(s, p, { w: 7, h: 11.5 }), { w: 7, name: 'rays' });
  simple('R', X('R', 9.5), 10.6, 4.5, (s, p) => ART.splitStone(53, p, { w: 4.7, h: 4.5, side: -1 }), { w: 2.4, yaw: 0.35, name: 'stone left' });
  simple('R', X('R', 15.6), 10.9, 4.5, (s, p) => ART.splitStone(53, p, { w: 4.7, h: 4.5, side: 1 }), { w: 2.4, yaw: -0.3, name: 'stone right' });
  wukong('R', X('R', 12.5), 10.2, { pose: 'jump', name: 'hero' });
  monkey('L', X('L', 12.8), 10.8, { pose: 'cheer' });
  monkey('L', X('L', 16.4), 11.2, { pose: 'clap' });
  monkey('R', X('R', 5.4), 9.6, { pose: 'point' });
  monkey('R', X('R', 19.6), 9.8, { pose: 'cheer' });
  bushP('R', X('R', 4.4), 9.2, { w: 2.8, h: 1.5, flowers: 4 });
  bushP('R', X('R', 22), 9.4, { w: 2.4, h: 1.3, flowers: 3, petal: C.peachRed });
  bushP('L', X('L', 3.6), 10.8, { w: 2.6, h: 1.4, flowers: 3 });
  rockP('R', X('R', 17.8), 9.4, { w: 2, h: 1.1 });
  grassP('R', X('R', 8.4), 9.2, { w: 1.4, h: 0.8 });
  flowersP('R', X('R', 10.2), 9.3, { w: 1.5, h: 1.2 });
  flowersP('L', X('L', 9.6), 10.8, { w: 1.5, h: 1.2, petal: C.blossom });
}
function shuilian() {
  backdrop(45, { h: 12, peaks: 3, trees: 12, waterfall: true });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4), { hs: [2.4, 3, 3.4], ws: [15, 17, 19] });
  skyOn('L', 8.2, { kind: 'cloud', w: 6.2, y: 7.0 });
  skyOn('R', 8.2, { kind: 'cloud', w: 5.4, y: 7.0 });
  rockP('R', X('R', 18.6), 14.2, { w: 6.5, h: 9 });
  rockP('R', X('R', 13.2), 14.6, { w: 5.5, h: 8 });
  rockP('R', X('R', 21), 13.6, { w: 4.5, h: 6.5, moss: false });
  simple('R', X('R', 16.2), 12.8, 9.6, (s, p) => ART.waterfall(47, p, { w: 6.4, h: 9.6 }), { w: 6.4, name: 'falls' });
  simple('R', X('R', 16.4), 12.3, 8.6, (s, p) => ART.waterfall(48, p, { w: 5.8, h: 8.6 }), { w: 5.8, name: 'falls' });
  simple('R', X('R', 16), 11.8, 7.6, (s, p) => ART.waterfall(49, p, { w: 5.2, h: 7.6 }), { w: 5.2, name: 'falls' });
  simple('R', X('R', 9.4), 12.6, 7, (s, p) => ART.caveInside(50, p, { w: 6.5, h: 7 }), { w: 6.5, name: 'cave mouth', lamp: { y: 4.3, k: 0.6, dist: 7 } });
  rockP('R', X('R', 5.6), 12.4, { w: 4.6, h: 6.2 });
  waveP('R', X('R', 16), 10.4, { w: 8, h: 1, crests: 6 });
  rockP('R', X('R', 11.6), 10.6, { w: 2.4, h: 1.3, round: true, moss: false });
  wukong('R', X('R', 8.2), 9.6, { pose: 'dive', yaw: -0.55, name: 'hero' });
  monkey('R', X('R', 21.2), 9.8, { pose: 'point' });
  monkey('R', X('R', 3.4), 9.4, { pose: 'cheer' });
  peach('L', X('L', 19.6), 11.4, { h: 7, w: 6.2 });
  peach('L', X('L', 5.4), 11.6, { h: 7.8, w: 7 });
  monkey('L', X('L', 12.6), 10.8, { pose: 'point' });
  monkey('L', X('L', 15.6), 11.2, { pose: 'clap' });
  bushP('L', X('L', 10), 10.8, { w: 2.8, h: 1.5, flowers: 3 });
  grassP('L', X('L', 8.4), 10.6, { w: 1.4, h: 0.8 });
  grassP('R', X('R', 12.4), 8.6, { w: 1.5, h: 0.8 });
  flowersP('R', X('R', 5), 9.6, { w: 1.5, h: 1.2, petal: C.blossom });
}
function xinshi() {
  backdrop(61, { h: 11.5, peaks: 3, trees: 10, base: mix(C.moss, '#c98a5a', 0.25), crest: '#f0c88a' });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4), { cols: ['#aaa85c', '#b39a5c', '#9a8a66'], trees: [4, 5, 6] });
  skyOn('R', 20.4, { kind: 'sun', w: 5, y: 6.5 });
  skyOn('L', 8.2, { kind: 'cloud', w: 6.5, y: 7.0 });
  peach('L', X('L', 19.8), 11.4, { h: 7.4, w: 6.4 });
  simple('L', X('L', 9.4), 11.6, 9, (s, p) => ART.swing(63, p, { w: 6, h: 9 }), { w: 6, name: 'swing' });
  monkey('L', X('L', 14.8), 10.8, { pose: 'cheer' });
  monkey('L', X('L', 4.4), 10.6, { pose: 'clap' });
  peachPile('L', X('L', 16.6), 10.2);
  bushP('R', X('R', 8.6), 11.2, { w: 5, h: 1.5, flowers: 0, leaf: C.leafDark });
  monkey('R', X('R', 8.6), 10.4, { pose: 'sleep', old: true });
  wukong('R', X('R', 14.4), 10, { pose: 'sad', yaw: 0.5, name: 'hero' });
  monkey('R', X('R', 18.8), 10.6, { pose: 'weep' });
  monkey('R', X('R', 4), 10, { pose: 'sit' });
  peach('R', X('R', 21.2), 11.4, { h: 6.8, w: 6 });
  bushP('R', X('R', 12.4), 10.4, { w: 2.4, h: 1.2, flowers: 3 });
  grassP('R', X('R', 6.4), 9.6, { w: 1.5, h: 0.8 });
  flowersP('R', X('R', 16.6), 9.4, { w: 1.5, h: 1.2 });
  grassP('L', X('L', 12.2), 10.6, { w: 1.4, h: 0.8 });
  flowersP('L', X('L', 7), 10.4, { w: 1.4, h: 1.1, petal: C.blossom });
}
function chuhai() {
  horizon(72);
  skyOn('R', 19.8, { kind: 'sun', w: 5.2, y: 3.0 });
  skyOn('L', 18.4, { kind: 'cloud', w: 6.5, y: 2.8 });
  skyOn('R', 6.4, { kind: 'cloud', w: 5, y: 2.8 });
  skyOn('L', 5.2, { kind: 'cloud', w: 5.4, y: 2.8 });
  for (const s of ['L', 'R']) { waveP(s, X(s, 12.6), 17.6, { w: 20, h: 1, crests: 12 }); waveP(s, X(s, 12.4), 15.4, { w: 19, h: 1.1, crests: 10, deep: true }); waveP(s, X(s, 12.8), 13.2, { w: 18, h: 1.2, crests: 9 }); }
  waveP('R', X('R', 12.4), 11, { w: 17, h: 1.2, crests: 8 });
  wukong('R', X('R', 12.6), 9.4, { pose: 'punt', name: 'hero', yaw: 0.25 });
  simple('R', X('R', 12.6), 8.3, 1.1, (s, p) => ART.raft(71, p, { w: 6.6, h: 1.1 }), { w: 6.6, name: 'raft' });
  waveP('R', X('R', 12.6), 6.6, { w: 15, h: 1.05, crests: 7, deep: true });
  waveP('R', X('R', 12.2), 4.8, { w: 11, h: 0.9, crests: 5 });
  bambooP('L', X('L', 20.6), 11.6, { h: 10, w: 4.2 });
  bambooP('L', X('L', 4.6), 11.8, { h: 9, w: 4 });
  peach('L', X('L', 14.4), 11.4, { h: 7.4, w: 6.4 });
  monkey('L', X('L', 9.4), 10.4, { pose: 'wave' });
  monkey('L', X('L', 17.6), 10.8, { pose: 'cheer' });
  monkey('L', X('L', 12.4), 10.2, { pose: 'point' });
  peachPile('L', X('L', 6.6), 10.6);
  grassP('L', X('L', 8), 10.8, { w: 1.5, h: 0.8 });
  grassP('L', X('L', 21.6), 10.4, { w: 1.4, h: 0.8 });
}
function zhao() {
  backdrop(81, { h: 12, peaks: 3, trees: 8, ...MISTY });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4), { ...MIST_HILLS });
  skyOn('L', 8.2, { kind: 'cloud', w: 6.2, y: 7.0 });
  skyOn('R', 8.2, { kind: 'cloud', w: 5.4, y: 7.0 });
  pineP('L', X('L', 19.4), 11.4, { h: 9.5, w: 5 });
  pineP('L', X('L', 5.4), 11.6, { h: 8.6, w: 4.6 });
  pineP('L', X('L', 13.6), 12, { h: 10, w: 5.4 });
  pineP('R', X('R', 21), 11.4, { h: 9.8, w: 5.2 });
  pineP('R', X('R', 4.2), 11.8, { h: 8.4, w: 4.6 });
  bambooP('R', X('R', 18.6), 10.6, { h: 8.4, w: 3.8 });
  simple('R', X('R', 7.4), 10.6, 3.9, (s, p) => ART.stele(s, p, { chars: '斜月三星洞' }), { w: 3.3, name: 'stele' });
  simple('R', X('R', 19.8), 10.2, 1.9, (s, p) => ART.firewood(84, p, { w: 3.4, h: 1.9 }), { w: 3.4, name: 'firewood' });
  woodsman('R', X('R', 15.4), 9.6, { pose: 'point', yaw: -0.35 });
  wukong('R', X('R', 11), 9.4, { pose: 'point', yaw: 0.4, name: 'hero' });
  rockP('L', X('L', 9.6), 10.8, { w: 2.8, h: 1.6 });
  bushP('R', X('R', 13.4), 9.8, { w: 2.4, h: 1.2, flowers: 3, petal: C.blossom });
  grassP('R', X('R', 3), 9.8, { w: 1.5, h: 0.8 });
  grassP('R', X('R', 22.6), 9.8, { w: 1.4, h: 0.8 });
  flowersP('R', X('R', 9), 9.6, { w: 1.5, h: 1.2 });
  grassP('L', X('L', 11), 10.8, { w: 1.4, h: 0.8 });
  flowersP('L', X('L', 16.6), 10.6, { w: 1.5, h: 1.2, petal: C.blossom });
}
function baishi() {
  backdrop(91, { h: 12, peaks: 3, trees: 8, ...MISTY });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4), { ...MIST_HILLS });
  skyOn('L', 8.2, { kind: 'cloud', w: 6.2, y: 7.0 });
  skyOn('R', 8.2, { kind: 'cloud', w: 5.4, y: 7.0 });
  pineP('R', X('R', 4.4), 11.6, { h: 9.6, w: 5 });
  pineP('R', X('R', 21), 11.6, { h: 9, w: 4.8 });
  pineP('L', X('L', 19.6), 11.4, { h: 9.4, w: 5 });
  pineP('L', X('L', 6.2), 11.8, { h: 8.6, w: 4.6 });
  bambooP('L', X('L', 12.6), 10.8, { h: 8, w: 3.6 });
  simple('R', X('R', 12.6), 10.8, 13.1, (s, p) => ART.caveGate(93, p, { w: 13, h: 11.5 }), { w: 14.4, yaw: -0.18, name: 'gate' });
  simple('R', X('R', 12.9), 12.4, 8, (s, p) => ART.caveInside(94, p, { w: 7, h: 8 }), { w: 7, yaw: -0.18, name: 'cave', lamp: { y: 5, k: 0.8, dist: 8 } });
  simple('R', X('R', 11.6), 11.6, 6.2, (s, p) => ART.doorLeaf(95, p, { w: 2, h: 6.2 }), { w: 2, yaw: 0.8, name: 'door' });
  master('R', X('R', 12.6), 10.1, { pose: 'stand' });
  wukong('R', X('R', 12.6), 9, { pose: 'kneel', name: 'hero' });
  simple('R', X('R', 12.6), 8.4, 0.9, (s, p) => ART.steps(s, p, { w: 8, h: 0.9 }), { w: 8, name: 'steps' });
  bushP('R', X('R', 18.8), 9.8, { w: 2.8, h: 1.4, flowers: 3 });
  grassP('R', X('R', 6.4), 9.8, { w: 1.5, h: 0.8 });
  rockP('L', X('L', 10.4), 10.8, { w: 2.8, h: 1.6 });
  bushP('L', X('L', 15.4), 10.6, { w: 2.8, h: 1.5, flowers: 3 });
  grassP('L', X('L', 3.6), 10.8, { w: 1.4, h: 0.8 });
  flowersP('L', X('L', 9), 10.6, { w: 1.4, h: 1.1, petal: C.blossom });
}
function quming() {
  caveWall(101);
  lanternP('R', X('R', 21), 10.6);
  lanternP('L', X('L', 18.4), 10.8);
  simple('R', X('R', 18.6), 10.2, 2.1, (s, p) => ART.jar(s, p, { r: 1.05, h: 1.7, color: C.stone }), { w: 2.2, name: 'seat' });
  master('R', X('R', 17.2), 11.2, { pose: 'pat', yaw: 0.35 });
  wukong('R', X('R', 13), 9.8, { pose: 'flip', name: 'hero' });
  disciple('R', X('R', 6.4), 10.2, { pose: 'clap' });
  disciple('L', X('L', 14.6), 10.6, { pose: 'clap', robe: '#b89a6a' });
  simple('L', X('L', 12.4), 13, 0.9, (s, p) => ART.steps(s, p, { w: 9, h: 0.9 }), { w: 9, name: 'steps' });
  simple('L', X('L', 12.4), 11.9, 0.9, (s, p) => ART.steps(s, p, { w: 8, h: 0.9 }), { w: 8, name: 'steps' });
  simple('L', X('L', 6), 10.6, 2.1, (s, p) => ART.jar(s, p, { r: 1.15, h: 2.1 }), { w: 2.4, name: 'vat' });
  rockP('R', X('R', 4.4), 10.4, { w: 2.2, h: 1.8, moss: false, round: true });
  rockP('L', X('L', 20.6), 10.6, { w: 2, h: 1.5, moss: false, round: true });
}
function qinian() {
  courtyard(111);
  pineP('L', X('L', 19.6), 11.4, { h: 9.4, w: 5 });
  pineP('L', X('L', 5), 11.6, { h: 8.8, w: 4.8 });
  simple('L', X('L', 12.4), 13, 0.9, (s, p) => ART.steps(s, p, { w: 9, h: 0.9 }), { w: 9, name: 'steps' });
  simple('L', X('L', 12.4), 11.9, 0.9, (s, p) => ART.steps(s, p, { w: 8, h: 0.9 }), { w: 8, name: 'steps' });
  simple('L', X('L', 12.4), 10.8, 0.9, (s, p) => ART.steps(s, p, { w: 7, h: 0.9 }), { w: 7, name: 'steps' });
  disciple('L', X('L', 16.6), 9.8, { pose: 'sweep', yaw: 0.3 });
  lanternP('L', X('L', 4.4), 10.4);
  simple('R', X('R', 21), 10.4, 2.1, (s, p) => ART.jar(s, p, { r: 1.15, h: 2.1 }), { w: 2.4, name: 'vat' });
  simple('R', X('R', 18.2), 10.8, 1.9, (s, p) => ART.firewood(s, p, { w: 3.2, h: 1.8 }), { w: 3.2, name: 'firewood' });
  wukong('R', X('R', 11.4), 9.8, { pose: 'carry', name: 'hero', yaw: -0.3 });
  disciple('R', X('R', 5.6), 10.2, { pose: 'chop', yaw: 0.25, robe: '#b89a6a' });
  pineP('R', X('R', 16.4), 12, { h: 10, w: 5.4 });
  bambooP('R', X('R', 3.4), 11.6, { h: 9, w: 4 });
  bushP('R', X('R', 8.6), 9.6, { w: 2.6, h: 1.3, flowers: 3 });
  grassP('R', X('R', 15), 9.6, { w: 1.5, h: 0.8 });
  grassP('L', X('L', 9), 9.8, { w: 1.5, h: 0.8 });
  flowersP('L', X('L', 20.8), 9.8, { w: 1.5, h: 1.2 });
}
function sangeng() {
  caveWall(121, { window: { x: 17.6, y: 3.2 } });
  skyOn('R', 17.6, { kind: 'moon', w: 3.8, y: 2.2 });
  simple('R', X('R', 14.6), 11.4, 1.7, (s, p) => ART.bed(s, p, { w: 7.4, d: 4, h: 1.7 }), { w: 7.4, fd0: 9.2, fd1: 13.1, id: 'bed', name: 'bed' });
  piece('R', 0, 9, 4.8, scaled(() => FIG.master(CTX.paper, { seed: 777, pose: 'sit' }), 1.22), { w: 1.5, ride: 'bed', z: -1.1, pose: 'sit', yaw: 0.25, lean: 0.004, name: 'master' });
  wukong('R', X('R', 8.2), 9.4, { pose: 'kneel', yaw: -0.5, name: 'hero' });
  lanternP('R', X('R', 21.6), 10.4);
  lanternP('R', X('R', 3.6), 11.6, { h: 3.6 });
  lanternP('L', X('L', 17.2), 10.6);
  simple('L', X('L', 12.4), 13, 0.9, (s, p) => ART.steps(s, p, { w: 9, h: 0.9 }), { w: 9, name: 'steps' });
  simple('L', X('L', 12.4), 11.9, 0.9, (s, p) => ART.steps(s, p, { w: 8, h: 0.9 }), { w: 8, name: 'steps' });
  simple('L', X('L', 6), 10.6, 2.1, (s, p) => ART.jar(s, p, { r: 1.15, h: 2.1 }), { w: 2.4, name: 'vat' });
  rockP('L', X('L', 21), 10.8, { w: 2, h: 1.5, moss: false, round: true });
}
function bian() {
  courtyard(131);
  pineP('L', X('L', 15.6), 11.4, { h: 8.4, w: 4.8, face: true });
  simple('L', X('L', 6.4), 11.6, 2.6, (s, p) => ART.bird(s, p, { w: 3, kind: 'crane' }), { w: 3, name: 'bird' });
  bushP('L', X('L', 6.4), 10.4, { w: 3, h: 1.5, flowers: 3 });
  master('R', X('R', 19.4), 10, { pose: 'teach', yaw: 0.35 });
  wukong('R', X('R', 11.4), 9.8, { pose: 'flip', name: 'hero' });
  simple('R', X('R', 11.4), 8.8, 2.2, (s, p) => ART.skyThing(s, p, { kind: 'cloudLow', h: 2.2, w: 5.2 }), { w: 5.2, name: 'somersault cloud' });
  disciple('R', X('R', 5), 10, { pose: 'clap' });
  disciple('R', X('R', 22.6), 9.8, { pose: 'clap', robe: '#b89a6a' });
  bambooP('R', X('R', 3.4), 11.8, { h: 9, w: 4 });
  grassP('L', X('L', 20.6), 10.6, { w: 1.5, h: 0.8 });
  flowersP('L', X('L', 10.4), 10.6, { w: 1.5, h: 1.2, petal: C.blossom });
  grassP('R', X('R', 15.4), 9.6, { w: 1.5, h: 0.8 });
}
function jiaoao() {
  courtyard(141);
  simple('L', X('L', 12.4), 10.8, 13.1, (s, p) => ART.caveGate(s, p, { w: 13, h: 11.5 }), { w: 14.4, yaw: 0.14, name: 'gate' });
  simple('L', X('L', 12.1), 12.4, 8, (s, p) => ART.caveInside(s, p, { w: 7, h: 8 }), { w: 7, yaw: 0.14, name: 'cave', lamp: { y: 5, k: 0.8, dist: 8 } });
  pineP('R', X('R', 12.6), 11.2, { h: 10.5, w: 6, face: true, sway: 0.5 });
  master('R', X('R', 19.6), 10, { pose: 'stern', yaw: -0.3 });
  wukong('R', X('R', 6.6), 9.6, { pose: 'bow', name: 'hero', yaw: -0.2 });
  disciple('R', X('R', 3.4), 10.4, { pose: 'clap', robe: '#b89a6a' });
  disciple('R', X('R', 22.6), 9.4, { pose: 'clap' });
  bushP('R', X('R', 17.4), 9.6, { w: 2.6, h: 1.3, flowers: 3 });
  grassP('R', X('R', 9.4), 9.2, { w: 1.5, h: 0.8 });
  grassP('L', X('L', 4.4), 10.8, { w: 1.5, h: 0.8 });
  flowersP('L', X('L', 20.6), 10.6, { w: 1.5, h: 1.2 });
}
function huijia() {
  backdrop(151, { h: 12, peaks: 4, trees: 16, waterfall: true });
  for (const s of ['L', 'R']) hills(s, X(s, 12.4));
  skyOn('L', 20.4, { kind: 'sun', w: 4.4, y: 6.5 });
  skyOn('R', 8.2, { kind: 'cloud', w: 5.4, y: 7.0 });
  skyOn('L', 8.2, { kind: 'cloud', w: 6, y: 7.0 });
  peach('L', X('L', 7.2), 11.4, { h: 8, w: 7.2, fruit: 9 });
  peach('L', X('L', 20.4), 11.6, { h: 6.8, w: 6, fruit: 9 });
  peach('R', X('R', 21), 11.2, { h: 7.4, w: 6.6, fruit: 9 });
  monkey('L', X('L', 13.6), 10.8, { pose: 'cheer' });
  monkey('L', X('L', 17.2), 11.2, { pose: 'clap' });
  monkey('R', X('R', 5.6), 9.8, { pose: 'cheer' });
  monkey('R', X('R', 14.6), 9.6, { pose: 'wave' });
  monkey('R', X('R', 17.8), 10.2, { pose: 'clap' });
  wukong('R', X('R', 10.2), 9.8, { pose: 'jump', name: 'hero', yaw: 0.2 });
  simple('R', X('R', 10.2), 8.8, 2.2, (s, p) => ART.skyThing(s, p, { kind: 'cloudLow', h: 2.2, w: 5.2 }), { w: 5.2, name: 'somersault cloud' });
  bushP('L', X('L', 12.4), 11.2, { w: 3, h: 1.6, flowers: 4, petal: C.peachRed, berries: 4 });
  bushP('R', X('R', 12.6), 10.4, { w: 2.6, h: 1.3, flowers: 3 });
  waveP('R', X('R', 12.6), 6.6, { w: 20, h: 1.1, crests: 10 });
  waveP('R', X('R', 12.8), 4.8, { w: 15, h: 0.95, crests: 7, deep: true });
  grassP('L', X('L', 3.6), 10.8, { w: 1.5, h: 0.8 });
  flowersP('L', X('L', 10.6), 10.8, { w: 1.5, h: 1.2, petal: C.blossom });
}

const BUILDERS = { huaguoshan, chushi, shuilian, xinshi, chuhai, zhao, baishi, quming, qinian, sangeng, bian, jiaoao, huijia };
/** The flat print of one page face of a spread (book.js's leaves print with it whenever they are made). */
export const pagePrint = (sp, side) => PRINTS[sp.key]?.[side];
/** The descriptors of spread k, both pages (a generator: the book builds them one per step). */
/** The near edge of the right page, in the lens's blur: a bush, grass and flowers (a wave at sea, stone indoors). */
function nearField(key) {
  const SCATTER = {   // small pieces between the hero and the reader, each shallow enough to rise clear of what stands behind it
    chushi: () => { grassP('R', X('R', 15.4), 8.2, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 3.2), 8.4, { w: 1.4, h: 1.1 }); grassP('R', X('R', 7), 7.6, { w: 1.3, h: 0.7 }); bushP('R', X('R', 21.6), 7.8, { w: 2.6, h: 1.2, flowers: 3 }); },
    xinshi: () => { grassP('R', X('R', 11.4), 8.2, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 3.4), 8.2, { w: 1.4, h: 1.1 }); rockP('R', X('R', 20.4), 8.0, { w: 2, h: 1.0, round: true }); },
    zhao: () => { grassP('R', X('R', 14.6), 8.2, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 3.4), 8.2, { w: 1.4, h: 1.1, petal: C.blossom }); bushP('R', X('R', 22.4), 7.8, { w: 2.4, h: 1.2, flowers: 3 }); },
    baishi: () => { grassP('R', X('R', 18.4), 7.6, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 4.4), 7.8, { w: 1.4, h: 1.1 }); bushP('R', X('R', 21.6), 7.2, { w: 2.6, h: 1.2, flowers: 3 }); },
    qinian: () => { grassP('R', X('R', 14.2), 8.4, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 8.4), 8.4, { w: 1.4, h: 1.1 }); rockP('R', X('R', 3.4), 8.0, { w: 2, h: 1.0, round: true }); },
    bian: () => { grassP('R', X('R', 15.4), 7.6, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 8.4), 7.4, { w: 1.4, h: 1.1 }); },
    jiaoao: () => { grassP('R', X('R', 9.4), 8.2, { w: 1.4, h: 0.8 }); flowersP('R', X('R', 14.4), 8.0, { w: 1.4, h: 1.1 }); bushP('R', X('R', 10.4), 7.8, { w: 2.4, h: 1.2, flowers: 3 }); },
    huijia: () => { grassP('R', X('R', 2.8), 7.6, { w: 1.5, h: 0.8 }); flowersP('R', X('R', 21.8), 7.6, { w: 1.5, h: 1.2 }); },
  };
  SCATTER[key]?.();
  if (['chuhai', 'huaguoshan', 'shuilian', 'huijia'].includes(key)) { waveP('R', X('R', 12.4), 2.4, { w: 14, h: 0.9, crests: 7 }); waveP('R', X('R', 6), 1.4, { w: 8, h: 0.8, crests: 4, deep: true }); return; }
  if (key === 'quming' || key === 'sangeng') { rockP('R', X('R', 4.6), 2.2, { w: 2.2, h: 1.5, moss: false, round: true }); simple('R', X('R', 21), 2.0, 1.7, (s, p) => ART.jar(s, p, { r: 0.9, h: 1.7, color: C.stone }), { w: 1.9, name: 'jar' }); return; }
  bushP('R', X('R', 4.6), 2.4, { w: 3.4, h: 1.7, flowers: 5, berries: 3 }); grassP('R', X('R', 9.4), 1.8, { w: 1.6, h: 0.9 }); flowersP('R', X('R', 18.4), 2.0, { w: 1.6, h: 1.3, petal: C.blossom });
  flowersP('R', X('R', 13.4), 2.0, { w: 1.5, h: 1.2 }); grassP('R', X('R', 20.8), 1.6, { w: 1.4, h: 0.8 }); grassP('R', X('R', 11.6), 4.6, { w: 1.5, h: 0.8 }); flowersP('R', X('R', 5.2), 5.2, { w: 1.4, h: 1.1, petal: C.blossom }); grassP('R', X('R', 19.2), 4.4, { w: 1.3, h: 0.7 });
}
export function* layout(k, ctx) {
  Object.assign(CTX, { paper: ctx.paper, seed: 100 + k * 37 });
  OUT = []; SKY.L = []; SKY.R = []; BUILDERS[STORY[k].key](); nearField(STORY[k].key); yield* OUT;
}
/** The living world of each spread (paper-life kinds shown while it is open). */
export const LIFE_OF = { huaguoshan: ['petals', 'birds'], chushi: ['petals', 'birds'], shuilian: ['mist', 'petals', 'birds'], xinshi: ['petals', 'birds'],
  chuhai: ['birds', 'spray'], zhao: ['mist', 'birds'], baishi: ['mist', 'birds'], quming: ['motes'], qinian: ['petals', 'birds'], sangeng: ['fireflies', 'motes'],
  bian: ['petals', 'birds'], jiaoao: ['petals', 'birds'], huijia: ['petals', 'birds'] };
