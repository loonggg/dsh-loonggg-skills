// chars.js — THE CAST. This starter is a plain place-holder on purpose: design your own.
//
// Two rules from the style files that matter everywhere:
//   · Silhouettes must read in solid black: two leads that differ in shape, not only in colour.
//   · Local coordinates with the origin at the feet, y down; face = 1 looks right, -1 mirrors.
//   · Never copy a character from the style's demo. Invent the costume, the head shape, the props.
//
// `CAST.k` and `CAST.m` are called as CAST.k(t, {x, look, mouth, armR, ...}) so main.js stays stable
// while you change the bodies. Keep the two names, or update main.js.
import { clamp, lerp, hash, TAU } from '/core/lib.js';
import { INK, push, pop, translate, rotate, scale, shape, fillOnly, stroke, ell, arc, spline, rr, rect, noodle, dot, text } from './toon.js';
import { eye, mouth, hand } from './parts.js';

const fo = fillOnly;
const P = { skin: '#efc39a', skinS: '#d39d74', cloth: '#6b8577', clothS: '#4e6a5c', boot: '#2b2e3f', ink: INK };

// ——— lead A: boxy and still (yours: give it a shape only it has) ———
function k(t, o = {}) {
  const f = o.face ?? 1, tq = Math.floor(t * 12) / 12;
  push(); translate(o.x ?? 700, (o.y ?? 1000) + (o.bob || 0)); scale((o.s ?? 1) * f, (o.s ?? 1) * (o.sq ?? 1));
  const lean = o.lean ?? .03;
  const [lL, lR] = [o.legL || [0, 0], o.legR || [0, 0]];
  for (const [sx, lg] of [[-1, lL], [1, lR]]) {
    const hip = [sx * 34, -152], ank = [sx * 40 + lg[0], -28 + lg[1]];
    shape(noodle(hip, ank, sx * -7, 52, 44), { fill: P.clothS, lw: 7 });
    shape(spline([[ank[0] - 38, ank[1] + 30], [ank[0] - 32, ank[1] + 2], [ank[0] + 12, ank[1] - 4], [ank[0] + 56, ank[1] + 10], [ank[0] + 50, ank[1] + 32]]), { fill: P.boot, lw: 7 });
  }
  push(); rotate(lean);
  const drawArm = (sh, arm) => {
    const hp = [sh[0] + arm.h[0], sh[1] + arm.h[1]];
    shape(noodle(sh, hp, arm.bend ?? 0, 50, 40), { fill: P.cloth, lw: 7 });
    hand(hp[0], hp[1], Math.atan2(hp[1] - sh[1], hp[0] - sh[0]), 22, P.skin, { fist: !!o.holdR });
  };
  drawArm([-70, -430], o.armL || { h: [-16, 150], bend: -22 });
  shape(spline([[-42, -486], [-104, -462], [-118, -330], [-120, -168], [-30, -150], [34, -152], [122, -170], [116, -340], [100, -458], [42, -486]]), {
    fill: P.cloth, lw: 8, shade: () => fo(spline([[-130, -500], [-56, -478], [-70, -320], [-64, -150], [-140, -160], [-140, -480]]), P.clothS, { boil: .35 })
  });
  drawArm([66, -428], o.armR || { h: [16, 148], bend: 22 });
  shape(noodle([6, -478], [12, -506], 3, 54, 50), { fill: P.skinS, lw: 6 });
  push(); translate(12, -556); rotate(o.headTilt ?? 0);
  shape(rr(-98, -96, 196, 184, 30), { fill: P.skin, lw: 8, shade: () => fo(rect(60, -100, 60, 200), P.skinS, { boil: .4 }) });
  const lid = o.blink ? 1 : clamp(o.lid ?? .48, 0, 1);
  eye(-40, -6, 34, 36, { lid, look: o.look || [0, 0], pupil: 4.6, skin: P.skin });
  eye(46, -8, 32, 34, { lid, look: o.look || [0, 0], pupil: 4.4, skin: P.skin });
  stroke([[-72, -56], [90, -52]], 6);                                  // one heavy brow
  mouth(8, 108, 74, { o: (o.mouth || {}).o || 0, w: (o.mouth || {}).w ?? 1, sm: (o.mouth || {}).sm ?? -.3, lw: 6 });
  pop();
  pop(); pop();
}

// ——— lead B: tall and nervous ———
function m(t, o = {}) {
  const f = o.face ?? 1, ner = o.nerv ?? 0, tq = Math.floor(t * 12) / 12;
  const jit = ner ? (hash(Math.floor(t * 12) * 3.3) - .5) * 5 * ner : 0;
  push(); translate((o.x ?? 940) + jit, (o.y ?? 1000) + (o.bob || 0)); scale((o.s ?? 1) * f, (o.s ?? 1) * (o.sq ?? 1));
  const [lL, lR] = [o.legL || [0, 0], o.legR || [0, 0]];
  for (const [sx, lg] of [[-1, lL], [1, lR]]) {
    const hip = [sx * 24, -172], ank = [sx * 30 + lg[0], -26 + lg[1]];
    shape(noodle(hip, ank, 0, 30, 26), { fill: '#ff8a2b', lw: 6 });
    shape(spline([[ank[0] - 26, ank[1] + 24], [ank[0] - 22, ank[1] - 6], [ank[0] + 12, ank[1] - 8], [ank[0] + 44, ank[1] + 8], [ank[0] + 42, ank[1] + 26]]), { fill: '#43304a', lw: 6 });
  }
  push(); rotate(o.lean ?? 0);
  const drawArm = (sh, arm) => {
    const hp = [sh[0] + arm.h[0], sh[1] + arm.h[1]];
    shape(noodle(sh, hp, arm.bend ?? 0, 24, 20), { fill: P.skin, lw: 6 });
    hand(hp[0], hp[1], Math.atan2(hp[1] - sh[1], hp[0] - sh[0]), 16, P.skin, { fist: !!arm.fist });
  };
  drawArm([-52, -406], o.armL || { h: [8, 108], bend: -14 });
  shape(spline([[-10, -462], [52, -440], [72, -340], [64, -178], [0, -168], [-64, -180], [-74, -350], [-56, -444]]), {
    fill: '#ff8a2b', lw: 7, shade: () => fo(spline([[16, -470], [76, -446], [90, -330], [78, -180], [46, -180], [62, -340]]), '#dd6a10', { boil: .4 })
  });
  drawArm([50, -404], o.armR || { h: [-8, 108], bend: 14 });
  shape(noodle([2, -452], [4, -478], 2, 34, 32), { fill: P.skinS, lw: 5 });
  push(); translate(4, -522); rotate(o.headTilt ?? 0);
  shape(ell(0, 0, 88, 86, 54), { fill: P.skin, lw: 7, shade: () => fo(ell(46, 26, 46, 60, 26), P.skinS, { boil: .3 }) });
  shape(rr(-92, -40, 184, 20, 8), { fill: '#3a3340', lw: 5 });         // a strap worn the wrong way round
  const look = o.look || [0, 0], shake = ner ? (hash(Math.floor(t * 24) * 1.9) - .5) * 3 * ner : 0;
  for (const ex of [-34, 36]) eye(ex, 10, 33, 34, { lid: o.blink ? 1 : (o.lid ?? .08), look, pupil: o.pupil ?? 5.2, skin: P.skin, jitter: shake });
  mouth(2, 66, 44 * (o.mouthS ?? 1), { o: (o.mouth || {}).o || 0, w: (o.mouth || {}).w ?? 1, sm: (o.mouth || {}).sm ?? -.4, lw: 5 });
  pop(); pop(); pop();
}

export const CAST = { k, m, title: '' };
