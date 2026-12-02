// parts.js — parametric cartoon face parts: eyes, mouths, hands, sweat.
// Flat fills only; shadows are hard-edged shapes clipped inside the fill (see toon.js shape()).
import { clamp, lerp, hash, TAU } from '/core/lib.js';
import { INK, push, pop, translate, rotate, shape, fillOnly, stroke, ell, arc, spline, quad, rr, dot } from './toon.js';

export const F = {
  white: '#ffffff', tongue: '#e8637a', mouthIn: '#4a1a2a', tooth: '#ffffff',
  ink: INK, sweat: '#bfe9ff', blush: '#f08a8a',
};

// Eyes: big white ellipse + tiny pupil + heavy lids. lid 0..1 covers from the top.
export function eye(cx, cy, rx, ry, { lid = 0, look = [0, 0], pupil = 4.5, skin = '#f2c9a0', closed = false, lw = 6, jitter = 0, lower = 0, shine = true } = {}) {
  if (closed) { stroke(arc(cx, cy + ry * .15, rx * .82, ry * .42, Math.PI * .08, Math.PI * .92, 14), lw); return; }
  shape(ell(cx, cy, rx, ry, 36), {
    fill: F.white, lw, shade: () => {
      const px = cx + look[0] * rx * .58 + jitter, py = cy + look[1] * ry * .52;
      dot(px, py, pupil);
      if (shine) dot(px + pupil * .55, py - pupil * .7, pupil * .32, '#ffffff');
      if (lid > 0) {
        const yl = cy - ry + lid * 1.85 * ry;
        fillOnly([[cx - rx * 1.4, cy - ry * 1.6], [cx + rx * 1.4, cy - ry * 1.6], [cx + rx * 1.4, yl], [cx - rx * 1.4, yl + ry * .1]], skin, { boil: .5 });
        stroke([[cx - rx * 1.25, yl + ry * .1], [cx + rx * 1.25, yl]], lw);
      }
      if (lower > 0) { const yb = cy + ry - lower * 1.9 * ry; fillOnly([[cx - rx * 1.4, yb], [cx + rx * 1.4, yb], [cx + rx * 1.4, cy + ry * 1.6], [cx - rx * 1.4, cy + ry * 1.6]], skin, { boil: .5 }); stroke([[cx - rx * 1.25, yb], [cx + rx * 1.25, yb]], lw * .8); }
    }
  });
}

// Mouth: o open 0..1, w width mult, sm corner up(+)/down(−), skew lopsided.
export function mouth(cx, cy, mw, { o = 0, w = 1, sm = 0, skew = 0, lw = 6, teeth = true, tongue = true, dark = F.mouthIn } = {}) {
  const hw = mw * w / 2, k = mw * .2, lc = [cx - hw, cy - sm * k + skew * k], rc = [cx + hw, cy - sm * k - skew * k];
  if (o < .07) {
    stroke(quad(lc, [cx, cy + sm * k * 1.1], rc, 12), lw);
    stroke([[lc[0] - 5, lc[1] - 5 * Math.sign(sm || 1)], [lc[0] + 3, lc[1] + 3]], lw * .65);
    return;
  }
  const h = o * mw * .6;
  shape([...quad(lc, [cx, cy - h * .22 + sm * k * .4], rc, 12), ...quad(rc, [cx, cy + h + sm * k * .6], lc, 14)], {
    fill: dark, lw, shade: () => {
      if (teeth && o > .2) fillOnly(rr(cx - hw * .92, cy - h * .05, hw * 1.84, h * .3, 4), F.tooth, { boil: .3 });
      if (tongue && o > .35) fillOnly(ell(cx + hw * .12, cy + h * .92, hw * .52, h * .4, 18), F.tongue, { boil: .3 });
    }
  });
}

export function hand(x, y, ang, r = 20, col = '#f2c9a0', { fist = false, lw = 6 } = {}) {
  push(); translate(x, y); rotate(ang);
  const p = fist
    ? spline([[-r * .55, -r * .85], [r * .65, -r * .9], [r * 1.05, -.1 * r], [r * .75, r * .85], [-r * .5, r * .9], [-r * .85, 0]])
    : spline([[-r * .45, -r * .8], [r * .45, -r * .95], [r * 1.25, -r * .7], [r * .95, -r * .35], [r * 1.35, -r * .05], [r * 1.0, r * .3], [r * 1.2, r * .65], [r * .5, r * .9], [-r * .55, r * .75], [-r * .9, 0]]);
  shape(p, { fill: col, lw });
  stroke([[r * .15, -r * .25], [r * .7, -r * .5]], lw * .55);
  pop();
}

export const sweat = (x, y, s = 1) => shape(spline([[x, y - 15 * s], [x + 8 * s, y + 3 * s], [x, y + 11 * s], [x - 8 * s, y + 3 * s]]), { fill: F.sweat, lw: 5 });

// A blob that rises out of a container (coffee creature, frost creature…)
export function blob(cx, cy, r, t, { look = [0, 0], o = 0, blink = false, happy = 0, wob = 1 } = {}) {
  const w = Math.sin(t * 7) * r * .05 * wob;
  shape(spline([[cx - r, cy], [cx - r * .92, cy - r * .8], [cx - r * .3 + w, cy - r * 1.25], [cx + r * .35 + w, cy - r * 1.2], [cx + r * .95, cy - r * .75], [cx + r, cy]]), {
    fill: '#8a5a3a', lw: 7, shade: () => {
      fillOnly(ell(cx + r * .3, cy - r * .5, r * .34, r * .3, 18), '#6b3e26', { boil: .3 });
      fillOnly(ell(cx - r * .4, cy - r * .8, r * .12, r * .2, 10), 'rgba(255,255,255,.45)', { boil: .2 });
    }
  });
  const ey = cy - r * .62;
  for (const ex of [-r * .34, r * .34]) {
    if (blink) stroke([[ex - r * .2, ey], [ex + r * .2, ey]], 6);
    else if (happy > .5) stroke(arc(ex, ey + 4, r * .17, r * .14, Math.PI * 1.1, Math.PI * 1.9, 10), 6);
    else shape(ell(ex, ey, r * .22, r * .24, 22), { fill: F.white, lw: 5, shade: () => { dot(ex + look[0] * r * .1, ey + look[1] * r * .1, r * .09); } });
  }
  mouth(cx, cy - r * .26, r * .45, { o, sm: .6 + happy * .5, lw: 5, teeth: false });
}
