// worlds.js — one background per world. This starter is one flat room; replace it with your own.
//
// Rules that carry across styles: one palette per world (3–5 colours, jumping in hue and value), the
// line colour and eye white never change, and anything drawn in front of the actors goes in `front()`
// so they can stand behind it. `ring()` is the transition device — draw whatever the film travels by;
// an agent that has no device can leave it out (main.js guards with `?.`).
import { clamp, lerp, hash, vnoise, TAU } from '/core/lib.js';
import { INK, g, push, pop, translate, rotate, scale, shape, fillOnly, stroke, ell, arc, spline, rr, rect, noodle, dot, text, bands } from './toon.js';

const X0 = -1400, X1 = 3400;
const fo = fillOnly;

export const PAL = { wall: '#2b2c58', wall2: '#212250', floor: '#191a3c', warm: '#ffb648', cream: '#f7f1e0' };

export function main(t, { warm = 1, lit = .4 } = {}) {
  fo(rect(X0, -900, X1 - X0, 2100), PAL.wall, { boil: 0 });
  for (let x = -1200; x < 3400; x += 240) stroke([[x, 0], [x, 830]], 4, { line: PAL.wall2 });
  // a back wall of small screens: the place is a workshop, and it should read as one
  for (let r = 0; r < 3; r++) for (let c = 0; c < 20; c++) {
    const x = -1180 + c * 166, y = 96 + r * 108, on = lit > hash(r * 7.3 + c * 1.7) * 1.02;
    shape(rr(x, y, 152, 92, 6), { fill: on ? '#141c2e' : '#2b2c58', lw: 4, boil: .5, shade: on ? () => {
      const col = hash(c * 3.1 + r * 5.7) > .6 ? '#b98a3e' : '#5fa77f';
      for (let i = 0; i < 5; i++) fo(rect(x + 18 + i * 24, y + 74 - hash(i + c + r) * 46, 14, 56), col, { boil: .2 });
    } : null });
  }
  fo(rect(X0, 452, X1 - X0, 18), '#35366b', { boil: 0 });
  shape(rect(X0, 830, X1 - X0, 40), { fill: '#25264f', lw: 6 });
  fo(rect(X0, 866, X1 - X0, 900), PAL.floor, { boil: 0 });
  for (let k = 0; k < 4; k++) stroke([[X0, 916 + k * 66], [X1, 916 + k * 66]], 3, { line: '#24254c' });
  if (warm) {
    fo(ell(700, 760, 300, 26, 26), 'rgba(255,196,110,.14)', { boil: .4 });
    fo(ell(700, 740, 130, 14, 20), 'rgba(255,214,150,.2)', { boil: .4 });
  }
}

// anything that must stand in front of the actors (desk, rail, foreground props)
export function front(t) {
  shape(rect(-700, 772, 1820, 34), { fill: '#8f7bb0', lw: 7, shade: () => fo(rect(-700, 772, 1820, 12), '#a892c8', { boil: .3 }) });
  shape(rect(-700, 806, 1820, 300), { fill: '#4a4166', lw: 7 });
  for (const x of [-560, -260, 40, 340, 640]) {
    shape(rr(x, 852, 240, 200, 6), { fill: '#3d3559', lw: 5 });
    shape(rr(x + 30, 872, 180, 16, 4), { fill: '#2f2947', lw: 4 });
  }
}

// the transition device: a lumpy ring, the only thing that glows
export function ring(cx, cy, r, t, { open = 1 } = {}) {
  if (open <= .002) return;
  const R = r * open;
  push(); translate(cx, cy); scale(.82, 1);
  fo(ell(0, 0, R * 1.7, R * 1.6, 44), 'rgba(255,182,72,.1)', { boil: .6 });
  const N = 26, pts = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, k = 1 + .055 * (vnoise(i * 2.1 + t * 1.6) - .5) * 2;
    pts.push([Math.cos(a) * R * k, Math.sin(a) * R * k]);
  }
  const rim = spline(pts);
  shape(rim, { fill: '#4c4460', lw: 0, stroke: false });
  shape(ell(0, 0, R * .84, R * .84, 44), { fill: '#241a33', lw: 0, stroke: false });
  for (let k = 0; k < 3; k++) {
    const a0 = k / 3 * TAU + t * 2.4, p1 = [], p2 = [];
    for (let j = 0; j <= 24; j++) {
      const u = j / 24, rr_ = R * .82 * Math.pow(1 - u, .78), a = a0 + u * 4.2;
      p1.push([Math.cos(a) * rr_, Math.sin(a) * rr_]);
      p2.push([Math.cos(a + .64) * rr_ * .97, Math.sin(a + .64) * rr_ * .97]);
    }
    fo([...p1, ...p2.reverse()], k % 2 ? '#ffb648' : '#e08a2a', { boil: .45 });
  }
  shape(rim, { fill: null, stroke: true, lw: 9 });
  pop();
}
