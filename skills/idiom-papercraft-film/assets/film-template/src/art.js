// art.js — the papercut cast: a fox, a tiger, forest critters, props.
// Parts are printed cardstock sprites drawn in the character's own design coordinates,
// then pinned at pivots and rotated, like a paper puppet.

import { PAL, card, patch, sprite, blit, softShadow, rgba, mulberry32, clamp, lerp } from './paper.js';

// ------------------------------------------------------------------ path helpers
export function ribbon(g, pts, widths) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = widths[i] * .5;
    L.push([p[0] - dy * w, p[1] + dx * w]);
    R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  g.beginPath();
  g.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) {
    const m = [(L[i - 1][0] + L[i][0]) / 2, (L[i - 1][1] + L[i][1]) / 2];
    g.quadraticCurveTo(L[i - 1][0], L[i - 1][1], m[0], m[1]);
  }
  g.quadraticCurveTo(L[n - 1][0], L[n - 1][1], R[n - 1][0], R[n - 1][1]);
  for (let i = n - 2; i >= 0; i--) {
    const m = [(R[i + 1][0] + R[i][0]) / 2, (R[i + 1][1] + R[i][1]) / 2];
    g.quadraticCurveTo(R[i + 1][0], R[i + 1][1], m[0], m[1]);
  }
  g.closePath();
}

function ruffPath(g, cx, cy, rx, ry, n = 7, deep = .34) {
  const pts = [];
  const steps = n * 2;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (i / steps);
    const k = i % 2 ? 1 - deep : 1;
    pts.push([cx - Math.cos(a) * rx * k, cy + Math.sin(a) * ry * (i % 2 ? .72 : 1)]);
  }
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.quadraticCurveTo(pts[i][0], pts[i][1] - (i % 2 ? 6 : 0), pts[i][0], pts[i][1]);
  g.lineTo(cx + rx, cy - ry * .1);
  g.lineTo(cx - rx, cy - ry * .1);
  g.closePath();
}

function stripe(g, pts, widths, color = '#4a3222') {
  g.save(); g.fillStyle = color; ribbon(g, pts, widths); g.fill(); g.restore();
}

function blob(g, cx, cy, rx, ry, wob = 0, seed = 1, lobes = 8) {
  const r = mulberry32(seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  g.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const k = 1 + wob * (Math.sin(a * lobes + ph[0]) * .5 + Math.sin(a * (lobes + 3) + ph[1]) * .3 + Math.sin(a * 2 + ph[2]) * .2);
    const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}

function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }

function smoothClosed(g, pts) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  g.beginPath(); g.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], m = mid(p, q);
    g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  g.closePath();
}

function glint(g, x, y, r = 6) {
  g.fillStyle = 'rgba(255,252,240,0.96)';
  g.beginPath(); g.ellipse(x, y, r, r * .82, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,245,220,0.5)';
  g.beginPath(); g.arc(x + r * 1.6, y + r * 1.5, r * .4, 0, 7); g.fill();
}

// part(): a sprite whose canvas pixel (0,0) is design point (ox,oy)
function part(ox, oy, w, h, draw, ss = 2) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * ss); c.height = Math.round(h * ss);
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.scale(ss, ss); g.translate(-ox, -oy);
  draw(g);
  return { c, w, h, ox, oy, ss, get sil() { if (!this._sil) { const q = document.createElement('canvas'); q.width = c.width; q.height = c.height; const qg = q.getContext('2d'); qg.drawImage(c, 0, 0); qg.globalCompositeOperation = 'source-in'; qg.fillStyle = '#4a2a12'; qg.fillRect(0, 0, q.width, q.height); this._sil = q; } return this._sil; } };
}

function drawPart(g, s, P, rot = 0, flip = false, k = 1) {
  g.save(); g.translate(P[0], P[1]); if (rot) g.rotate(rot); g.scale((flip ? -1 : 1) * k, k);
  g.drawImage(s.c, s.ox - P[0], s.oy - P[1], s.w, s.h);
  g.restore();
}

// a stepping foot: a cream paw card that slides and lifts with the walk phase (no shank under a chibi body)
function foot(g, cx, cy, w, h, dx, lift, ang) {
  g.save(); g.translate(cx + dx, cy + lift); g.rotate(ang);
  card(g, () => blob(g, 0, 0, w, h, .03, 9, 6),
    { box: [-w - 6, -h * 2, w + 6, h * 1.6], c1: '#f8e9c6', c2: '#e2c99e', lineW: 1.8, rimW: 2.2 });
  g.strokeStyle = 'rgba(170,120,80,.45)'; g.lineWidth = 2.8; g.lineCap = 'round';
  for (const o of [-w * .34, 0, w * .34]) { g.beginPath(); g.moveTo(o, -h * .1); g.lineTo(o * 1.06, h * .98); g.stroke(); }
  g.restore();
}

// a leg on a hip pivot (rotation only: the shank is one card, the foot another)
function leg(g, hx, hy, len, w, c1, c2, ang, foot = '#f6e6c0', footD = '#dfc599') {
  g.save(); g.translate(hx, hy); g.rotate(ang);
  card(g, () => ribbon(g, [[0, -6], [0, len * .5], [0, len]], [w * 1.04, w * .9, w * .8]),
    { box: [-w, -10, w, len + 8], c1, c2, lineW: 1.7, rimW: 2.2 });
  card(g, () => blob(g, 0, len + 2, w * .58, w * .34, .03, 7, 6),
    { box: [-w, len - 10, w, len + 14], c1: foot, c2: footD, lineW: 1.5, rimW: 1.8 });
  g.strokeStyle = 'rgba(170,120,80,.4)'; g.lineWidth = 2.4; g.lineCap = 'round';
  for (const o of [-w * .16, 0, w * .16]) { g.beginPath(); g.moveTo(o, len - 4); g.lineTo(o, len + 8); g.stroke(); }
  g.restore();
}

// ================================================================== FOX
const FX = 378, FY = 930;               // design origin: between the feet
const FOX = {
  head: [378, 500], armL: [312, 552], armR: [444, 552], tail: [470, 840],
};

function foxHeadSprite() {
  return part(180, 70, 400, 420, (g) => {
    // ears, behind the skull
    for (const sx of [-1, 1]) {
      const mir = (pts) => pts.map(([x, y]) => [sx < 0 ? x : 756 - x, y]);
      const axis = mir([[322, 258], [306, 186], [286, 112]]);
      const earPath = () => ribbon(g, axis, [104, 74, 16]);
      card(g, earPath, { box: [264, 96, 400, 280], c1: '#da7b3d', c2: '#b15527' });
      g.save(); earPath(); g.clip();
      const innerAxis = mir([[320, 250], [308, 194], [294, 148]]);
      patch(g, () => ribbon(g, innerAxis, [56, 38, 6]), { c1: '#eab5a3', c2: '#d3947f', box: [280, 130, 366, 260], dx: 2, dy: 3, lip: false });
      g.restore();
    }
    // skull: wide cheeks, narrow chin
    const head = [[378, 182], [440, 190], [490, 218], [512, 268], [516, 326], [506, 378], [482, 420], [442, 452], [400, 470], [378, 474], [356, 470], [314, 452], [274, 420], [250, 378], [240, 326], [244, 268], [266, 218], [316, 190]];
    card(g, () => smoothClosed(g, head), { box: [232, 176, 524, 480], c1: '#df8144', c2: '#b4552a' });
    // muzzle mask
    const muzzle = [[378, 322], [412, 330], [438, 354], [444, 390], [428, 418], [402, 430], [378, 432], [354, 430], [328, 418], [312, 390], [318, 354], [344, 330]];
    patch(g, () => smoothClosed(g, muzzle), { c1: '#fdf3da', c2: '#eed7ad', box: [308, 320, 448, 438], dx: 2, dy: 3 });
    // forehead fur marks
    g.save(); smoothClosed(g, head); g.clip();
    g.strokeStyle = rgba('#a1551f', .5); g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(378, 190); g.quadraticCurveTo(370, 212, 377, 234); g.stroke();
    g.beginPath(); g.moveTo(344, 208); g.quadraticCurveTo(358, 228, 354, 250); g.stroke();
    g.beginPath(); g.moveTo(412, 208); g.quadraticCurveTo(398, 228, 402, 250); g.stroke();
    g.restore();
    // eyes
    for (const [ex, sd] of [[332, 1], [424, -1]]) {
      const ey = 318;
      g.save(); g.translate(ex, ey);
      g.fillStyle = rgba('#7c3c16', .45);
      g.beginPath(); g.ellipse(0, 0, 34, 31, 0, 0, 7); g.fill();
      g.fillStyle = '#fdf6e2';
      g.beginPath(); g.ellipse(0, 0, 29, 26, 0, 0, 7); g.fill();
      const gr = g.createRadialGradient(-4, -5, 2, 0, 0, 23);
      gr.addColorStop(0, '#f8c45c'); gr.addColorStop(.58, '#bf7a24'); gr.addColorStop(1, '#87501a');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(sd * 2, 2, 21, 21, 0, 0, 7); g.fill();
      g.fillStyle = '#2b1a10';
      g.beginPath(); g.ellipse(sd * 3, 3, 9, 15, 0, 0, 7); g.fill();
      glint(g, -8, -9, 6);
      g.strokeStyle = '#4a2a16'; g.lineWidth = 4.2;
      g.beginPath(); g.moveTo(-28, -8); g.quadraticCurveTo(0, -24, 28, -8); g.stroke();
      g.restore();
      g.strokeStyle = rgba('#8a4a1c', .62); g.lineWidth = 4.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - 20, 281); g.quadraticCurveTo(ex, 272, ex + 18, 283); g.stroke();
    }
    // nose + mouth
    g.fillStyle = '#3c2418';
    g.beginPath(); g.moveTo(378, 366); g.quadraticCurveTo(392, 358, 398, 368); g.quadraticCurveTo(388, 384, 378, 384); g.quadraticCurveTo(368, 384, 358, 368); g.quadraticCurveTo(364, 358, 378, 366); g.fill();
    g.fillStyle = 'rgba(255,250,235,.55)';
    g.beginPath(); g.ellipse(371, 367, 4.5, 2.4, -.4, 0, 7); g.fill();
    g.strokeStyle = '#5b3520'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(378, 384); g.lineTo(378, 396);
    g.moveTo(378, 396); g.quadraticCurveTo(366, 408, 355, 400);
    g.moveTo(378, 396); g.quadraticCurveTo(390, 408, 401, 400); g.stroke();
  });
}

export function buildFox() {
  const parts = {};
  parts.head = foxHeadSprite();
  parts.ruff = part(280, 448, 320, 190, (g) => {
    card(g, () => ruffPath(g, 378, 486, 116, 62, 6, .3), { box: [252, 440, 504, 566], c1: '#fcf4e0', c2: '#e6cfa6' });
    g.save(); ruffPath(g, 378, 486, 116, 62, 6, .3); g.clip();
    g.strokeStyle = rgba(PAL.shadow, .22); g.lineWidth = 5;
    for (const [x0, y0, x1, y1] of [[330, 470, 322, 528], [378, 462, 378, 540], [426, 470, 434, 528]]) {
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.restore();
  });

  parts.tail = part(430, 600, 360, 340, (g) => {
    const pts = [[478, 856], [548, 880], [622, 872], [676, 828], [702, 762], [694, 700], [660, 662]];
    const wid = [104, 136, 152, 150, 138, 112, 72];
    const path = () => ribbon(g, pts, wid);
    card(g, path, { box: [450, 620, 730, 906], c1: '#e08446', c2: '#b4552a' });
    g.save(); path(); g.clip();
    patch(g, () => blob(g, 690, 706, 58, 64, .06, 9, 7), { c1: '#fbf1d4', c2: '#e7d0a5', box: [620, 630, 748, 782], dx: 2, dy: 3 });
    g.strokeStyle = rgba('#8f3f18', .3); g.lineWidth = 5; g.lineCap = 'round';
    for (const [x, y] of [[516, 866], [556, 884], [598, 878], [640, 858]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y + 8, x + 34, y); g.stroke(); }
    g.restore();
  });

  parts.body = part(240, 450, 300, 500, (g) => {
    // haunches, behind the trunk
    for (const sx of [-1, 1]) {
      const cx = 378 + sx * 66;
      card(g, () => blob(g, cx, 846, 74, 66, .03, 60 + sx, 6), { box: [cx - 84, 772, cx + 84, 918], c1: '#d8783c', c2: '#ab4f24' });
    }
    const bodyPts = [[378, 468], [332, 476], [300, 506], [282, 556], [270, 620], [262, 702], [266, 784], [276, 848], [300, 894], [334, 918], [378, 926], [422, 918], [456, 894], [480, 848], [490, 784], [494, 702], [486, 620], [474, 556], [456, 506], [424, 476]];
    card(g, () => smoothClosed(g, bodyPts), { box: [270, 462, 486, 930], c1: '#e08446', c2: '#b25628' });
    // cream chest
    const chest = [[378, 498], [352, 508], [336, 552], [330, 620], [334, 704], [344, 782], [356, 852], [378, 880], [400, 852], [412, 782], [422, 704], [426, 620], [420, 552], [404, 508]];
    patch(g, () => smoothClosed(g, chest), { c1: '#fbf2da', c2: '#e5cba0', box: [320, 492, 436, 886], dx: 2, dy: 3 });
    g.save(); smoothClosed(g, chest); g.clip();
    const fg = g.createLinearGradient(0, 560, 0, 860);
    fg.addColorStop(0, 'rgba(196,160,110,0)'); fg.addColorStop(1, 'rgba(196,160,110,.22)');
    g.fillStyle = fg; g.fillRect(306, 520, 150, 360);
    g.restore();
    g.save(); smoothClosed(g, bodyPts); g.clip();
    g.strokeStyle = rgba('#8f3f18', .3); g.lineWidth = 7;
    g.beginPath(); g.moveTo(288, 630); g.quadraticCurveTo(306, 700, 302, 780); g.stroke();
    g.beginPath(); g.moveTo(468, 630); g.quadraticCurveTo(450, 700, 454, 780); g.stroke();
    g.restore();
  });

  parts.arm = part(232, 520, 168, 258, (g) => {
    const pts = [[312, 552], [286, 594], [272, 646], [270, 690], [280, 712], [298, 706], [300, 664], [310, 612], [330, 566]];
    card(g, () => smoothClosed(g, pts), { box: [258, 540, 340, 724], c1: '#db7f41', c2: '#ab4f24' });
    patch(g, () => blob(g, 278, 712, 27, 25, .03, 12, 6), { c1: '#f7e3bc', c2: '#e3c99c', box: [244, 684, 312, 744], dx: 2, dy: 3 });
    g.strokeStyle = 'rgba(170,120,80,.45)'; g.lineWidth = 3; g.lineCap = 'round';
    for (const o of [-9, 1, 11]) { g.beginPath(); g.moveTo(270 + o, 702); g.lineTo(271 + o, 720); g.stroke(); }
  });

  return { name: 'fox', parts, origin: [FX, FY], headPivot: FOX.head, armL: FOX.armL, armR: FOX.armR, tailPivot: FOX.tail, size: [780, 990] };
}

// ================================================================== TIGER
const TIGER = { head: [500, 500], legL: [418, 566], legR: [582, 566], tail: [660, 900] };
const TY = 1010, TX = 500;

export function buildTiger() {
  const parts = {};
  parts.ruff = part(310, 478, 400, 200, (g) => {
    card(g, () => ruffPath(g, 500, 526, 156, 74, 7, .3), { box: [330, 470, 670, 610], c1: '#fcf4e0', c2: '#e6cfa6' });
    g.save(); ruffPath(g, 500, 526, 156, 74, 7, .3); g.clip();
    g.strokeStyle = rgba(PAL.shadow, .2); g.lineWidth = 5;
    for (const x of [430, 500, 570]) { g.beginPath(); g.moveTo(x, 500); g.lineTo(x, 590); g.stroke(); }
    g.restore();
  });

  parts.tail = part(620, 650, 300, 310, (g) => {
    const outer = [[664, 900], [744, 930], [818, 900], [862, 832], [862, 752], [826, 692], [770, 664]];
    const inner = [[758, 706], [792, 742], [806, 792], [792, 838], [742, 862], [694, 846], [664, 812]];
    const pts = outer.concat(inner);
    card(g, () => smoothClosed(g, pts), { box: [650, 654, 880, 940], c1: '#e3944a', c2: '#bf6527' });
    g.save(); smoothClosed(g, pts); g.clip();
    for (const [x, y, rot, w, h] of [[700, 900, -.2, 80, 11], [790, 900, -.9, 80, 12], [848, 842, -1.2, 74, 11], [862, 772, -.4, 66, 11], [838, 712, -1.5, 56, 10]]) {
      g.save(); g.translate(x, y); g.rotate(rot);
      stripe(g, [[-w / 2, 4], [0, 0], [w / 2, -4]], [h, h, 3]);
      g.restore();
    }
    patch(g, () => blob(g, 768, 678, 34, 26, .05, 12, 6), { c1: '#3c2a20', c2: '#2a1c14', box: [726, 646, 812, 712], dx: 2, dy: 3 });
    g.restore();
  });

  parts.body = part(280, 460, 440, 560, (g) => {
    const bodyPts = [[500, 478], [438, 486], [382, 516], [350, 570], [334, 640], [326, 720], [330, 800], [344, 880], [374, 936], [420, 976], [500, 1000], [580, 976], [626, 936], [656, 880], [670, 800], [674, 720], [666, 640], [650, 570], [618, 516], [562, 486]];
    card(g, () => smoothClosed(g, bodyPts), { box: [318, 470, 682, 1006], c1: '#e79a4e', c2: '#c26828' });
    // cream belly, wide and soft
    const chest = [[500, 512], [444, 530], [416, 594], [412, 686], [428, 786], [456, 872], [500, 918], [544, 872], [572, 786], [588, 686], [584, 594], [556, 530]];
    patch(g, () => smoothClosed(g, chest), { c1: '#faf0d2', c2: '#e9d3a8', box: [406, 508, 594, 924], dx: 2, dy: 4 });
    g.save(); smoothClosed(g, chest); g.clip();
    g.strokeStyle = rgba('#cfae7c', .4); g.lineWidth = 4; g.lineCap = 'round';
    for (const x of [470, 500, 530]) { g.beginPath(); g.moveTo(x, 548); g.quadraticCurveTo(x + 5, 600, x, 636); g.stroke(); }
    g.restore();
    // stripes: bold bands that wrap the flanks and taper toward the belly
    g.save(); smoothClosed(g, bodyPts); g.clip();
    for (const sx of [-1, 1]) {
      const rows = [[566, .5], [640, .4], [716, .32], [792, .28], [866, .22]];
      for (const [y, k] of rows) {
        const x0 = 500 + sx * 196, x1 = 500 + sx * 128, x2 = 500 + sx * 112;
        stripe(g, [[x0, y - 30 * k], [x0 - sx * 26, y - 16 * k], [x1, y + 2 * k], [x2, y + 8 * k]],
          [6, 24 * k + 6, 22 * k + 6, 3], PAL.stripe);
      }
      // two short stripes on the shoulder, under the head
      stripe(g, [[500 + sx * 196, 470], [500 + sx * 120, 486], [500 + sx * 84, 496]], [6, 20, 9], PAL.stripe);
    }
    g.restore();
    // belly-side creases
    g.save(); smoothClosed(g, bodyPts); g.clip();
    g.strokeStyle = rgba('#8e4413', .26); g.lineWidth = 7;
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(500 + sx * 150, 750); g.quadraticCurveTo(500 + sx * 186, 880, 500 + sx * 150, 986); g.stroke(); }
    g.restore();
  });

  parts.head = part(240, 90, 520, 450, (g) => {
    // ears
    for (const sx of [-1, 1]) {
      const ex = 500 + sx * 150;
      const axis = [[ex, 272], [ex + sx * 12, 206], [ex + sx * 30, 152]];
      const wid = [112, 86, 40];
      card(g, () => ribbon(g, axis, wid), { box: [ex - 70, 138, ex + 70, 296], c1: '#e5944a', c2: '#bc6326' });
      g.save(); ribbon(g, axis, wid); g.clip();
      const inAxis = [[ex + sx * 2, 262], [ex + sx * 12, 212], [ex + sx * 26, 176]];
      patch(g, () => ribbon(g, inAxis, [58, 42, 16]), { c1: '#f8dfbc', c2: '#e8c79c', box: [ex - 50, 158, ex + 50, 274], dx: 2, dy: 3, lip: false });
      g.restore();
    }
    const head = [[500, 152], [592, 162], [656, 196], [700, 252], [714, 318], [708, 384], [684, 442], [636, 486], [572, 512], [500, 520], [428, 512], [364, 486], [316, 442], [292, 384], [286, 318], [300, 252], [344, 196], [408, 162]];
    card(g, () => smoothClosed(g, head), { box: [280, 144, 720, 528], c1: '#e99a4e', c2: '#c4692a' });
    // cheek blush and fur ticks
    for (const sx of [-1, 1]) {
      patch(g, () => blob(g, 500 + sx * 168, 404, 34, 22, .05, 70 + sx, 6), { c1: '#e79c7e', c2: '#d88a68', box: [500 + sx * 168 - 40, 378, 500 + sx * 168 + 40, 430], dx: 1, dy: 2, lip: false, amt: .18 });
      g.strokeStyle = rgba('#8f4a18', .35); g.lineWidth = 3.4; g.lineCap = 'round';
      for (const [x, y, x2, y2] of [[300, 380, 288, 392], [304, 404, 292, 414], [310, 428, 300, 436]]) {
        const X = sx < 0 ? x : 1000 - x, X2 = sx < 0 ? x2 : 1000 - x2;
        g.beginPath(); g.moveTo(X, y); g.lineTo(X2, y2); g.stroke();
      }
    }
    // muzzle
    const muzzle = [[500, 352], [546, 360], [578, 390], [590, 430], [580, 470], [548, 494], [518, 504], [500, 506], [482, 504], [452, 494], [420, 470], [410, 430], [422, 390], [454, 360]];
    patch(g, () => smoothClosed(g, muzzle), { c1: '#fbf2d6', c2: '#ecd5ab', box: [404, 348, 596, 512], dx: 2, dy: 4 });
    // brow patches
    for (const sx of [-1, 1]) {
      patch(g, () => blob(g, 500 + sx * 96, 296, 44, 24, .04, 55 + sx, 5), { c1: '#fbf2d6', c2: '#eed9b0', box: [500 + sx * 96 - 50, 268, 500 + sx * 96 + 50, 324], dx: 1, dy: 2 });
    }
    // 王 + stripes
    g.save(); smoothClosed(g, head); g.clip();
    g.fillStyle = PAL.stripe;
    g.globalAlpha = .88; g.fillRect(468, 206, 64, 11); g.fillRect(483, 234, 34, 10); g.fillRect(468, 262, 64, 11); g.fillRect(494, 217, 12, 50); g.globalAlpha = 1;
    for (const sx of [-1, 1]) {
      g.save(); g.translate(500 + sx * 152, 246); g.rotate(sx * -.4); g.fillRect(-42, -8, 84, 16); g.restore();
      g.save(); g.translate(500 + sx * 196, 318); g.rotate(sx * -.52); g.fillRect(-40, -8, 80, 16); g.restore();
      g.save(); g.translate(500 + sx * 202, 396); g.rotate(sx * -.62); g.fillRect(-34, -7, 68, 14); g.restore();
      g.save(); g.translate(500 + sx * 176, 462); g.rotate(sx * -.72); g.fillRect(-28, -6, 56, 12); g.restore();
    }
    g.restore();
    // eyes
    for (const sx of [-1, 1]) {
      const ex = 500 + sx * 92, ey = 356;
      g.save(); g.translate(ex, ey);
      g.fillStyle = rgba('#7a3a12', .5);
      g.beginPath(); g.ellipse(0, 0, 42, 36, 0, 0, 7); g.fill();
      g.fillStyle = '#fdf5df';
      g.beginPath(); g.ellipse(0, 0, 36, 30, 0, 0, 7); g.fill();
      const gr = g.createRadialGradient(-5, -6, 2, 0, 0, 27);
      gr.addColorStop(0, '#faca60'); gr.addColorStop(.55, '#c98a2c'); gr.addColorStop(1, '#8b5216');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(sx * 2, 2, 26, 25, 0, 0, 7); g.fill();
      g.fillStyle = '#2a1a10';
      g.beginPath(); g.ellipse(sx * 3, 3, 11, 17, 0, 0, 7); g.fill();
      glint(g, -9, -10, 6.5);
      g.strokeStyle = '#4a2a16'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(-34, -6); g.quadraticCurveTo(0, -24, 34, -6); g.stroke();
      g.restore();
      g.strokeStyle = rgba('#7a3f16', .62); g.lineWidth = 5.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - 26, 308); g.quadraticCurveTo(ex, 296, ex + 24, 304); g.stroke();
    }
    // nose + mouth
    g.fillStyle = PAL.tigerNose;
    g.beginPath(); g.moveTo(500, 412); g.quadraticCurveTo(524, 400, 534, 420); g.quadraticCurveTo(520, 442, 500, 444); g.quadraticCurveTo(480, 442, 466, 420); g.quadraticCurveTo(476, 400, 500, 412); g.fill();
    g.fillStyle = 'rgba(255,248,230,.5)';
    g.beginPath(); g.ellipse(486, 414, 6, 3, -.4, 0, 7); g.fill();
    g.strokeStyle = '#5b3520'; g.lineWidth = 4.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(500, 444); g.lineTo(500, 458);
    g.moveTo(500, 458); g.quadraticCurveTo(476, 476, 458, 464);
    g.moveTo(500, 458); g.quadraticCurveTo(524, 476, 542, 464); g.stroke();
    g.fillStyle = 'rgba(120,80,50,.4)';
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(500 + sx * (78 + i * 13), 424 + i * 7, 3, 0, 7); g.fill(); }
  });

  return { name: 'tiger', parts, origin: [TX, TY], headPivot: TIGER.head, legL: TIGER.legL, legR: TIGER.legR, tailPivot: TIGER.tail, size: [1000, 1050] };
}

// ================================================================== puppeteers
export function drawFox(g, x, y, s, pose = {}) {
  const p = pose.parts;
  g.save(); g.translate(x, y); g.scale(s * (pose.flip ? -1 : 1), s); g.translate(-FX, -FY);
  if (pose.shadow !== false) {
    softShadow(g, FX + 10, FY + 2, 148, 22, { a: .42 });
    g.save(); g.translate(FX + 46, FY + 8); g.rotate(-.08); softShadow(g, 0, 0, 118, 13, { a: .15 }); g.restore();
  }
  g.translate(0, pose.bob || 0);
  if (pose.tilt) { g.translate(0, FY); g.rotate(pose.tilt); g.translate(0, -FY); }
  drawPart(g, p.tail, FOX.tail, pose.tail || 0);
  const wk = pose.walk;
  drawPart(g, p.body, [378, 900], 0);
  // shadow under the chin, printed on the chest
  g.save(); g.beginPath(); g.ellipse(378, 512, 100, 26, 0, 0, 7); g.clip();
  g.filter = 'blur(9px)'; g.fillStyle = rgba(PAL.shadow, .18); g.fill(); g.restore();
  {
    const A = 22 * (wk ? (wk.gait == null ? 1 : wk.gait) : 0), ph = wk ? wk.phase : 0;
    foot(g, 342, 916, 42, 29, Math.sin(ph) * A, -Math.max(0, Math.sin(ph)) * 17, Math.sin(ph) * .07);
    foot(g, 414, 916, 42, 29, Math.sin(ph + Math.PI) * A, -Math.max(0, Math.sin(ph + Math.PI)) * 17, Math.sin(ph + Math.PI) * .07);
  }

  drawPart(g, p.head, FOX.head, pose.head || 0, false, 1.06);
  g.save(); g.translate(FOX.head[0], FOX.head[1]); g.rotate(pose.head || 0); g.translate(-FOX.head[0], -FOX.head[1]);
  if (pose.blink) {
    g.fillStyle = '#d0743a';
    for (const ex of [332, 424]) {
      g.save(); g.translate(ex, 318);
      g.beginPath(); g.ellipse(0, -3, 31, 32 * pose.blink, 0, 0, 7); g.fill();
      g.strokeStyle = '#5b2f16'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(-26, 1); g.quadraticCurveTo(0, 9 * pose.blink, 26, 1); g.stroke();
      g.restore();
    }
  }
  if (pose.mouth) {
    g.fillStyle = '#5b2a1a';
    g.beginPath(); g.ellipse(378, 400, 18, 3 + 15 * pose.mouth, 0, 0, 7); g.fill();
    g.fillStyle = '#c4675a';
    g.beginPath(); g.ellipse(378, 396 + 13 * pose.mouth, 10, 2 + 6 * pose.mouth, 0, 0, 7); g.fill();
  }
  g.restore();
  g.restore();
}

export function drawTiger(g, x, y, s, pose = {}) {
  const p = pose.parts;
  g.save(); g.translate(x, y); g.scale(s * (pose.flip ? -1 : 1), s); g.translate(-TX, -TY);
  if (pose.shadow !== false) {
    softShadow(g, TX + 16, TY + 3, 280, 34, { a: .42 });
    g.save(); g.translate(TX + 66, TY + 10); g.rotate(-.05); softShadow(g, 0, 0, 226, 22, { a: .14 }); g.restore();
  }
  g.translate(0, pose.bob || 0);
  if (pose.tilt) { g.translate(0, TY); g.rotate(pose.tilt); g.translate(0, -TY); }
  g.save(); g.shadowColor = rgba(PAL.shadow, .32); g.shadowBlur = 16; g.shadowOffsetX = 6; g.shadowOffsetY = 8;
  drawPart(g, p.tail, TIGER.tail, pose.tail || 0);
  g.restore();
  const wk = pose.walk;
  drawPart(g, p.body, [500, 990], 0);
  {
    const A = 26 * (wk ? (wk.gait == null ? 1 : wk.gait) : 0), ph = wk ? wk.phase : 0;
    foot(g, 456, 932, 52, 37, Math.sin(ph) * A, -Math.max(0, Math.sin(ph)) * 19, Math.sin(ph) * .07);
    foot(g, 544, 932, 52, 37, Math.sin(ph + Math.PI) * A, -Math.max(0, Math.sin(ph + Math.PI)) * 19, Math.sin(ph + Math.PI) * .07);
  }
  g.save(); g.beginPath(); g.ellipse(500, 522, 130, 30, 0, 0, 7); g.clip();
  g.filter = 'blur(10px)'; g.fillStyle = rgba(PAL.shadow, .2); g.fill(); g.restore();
  drawPart(g, p.head, TIGER.head, pose.head || 0, false, 1.04);
  g.save(); g.translate(TIGER.head[0], TIGER.head[1]); g.rotate(pose.head || 0); g.translate(-TIGER.head[0], -TIGER.head[1]);
  if (pose.blink) {
    g.fillStyle = '#dd8b3f';
    for (const ex of [408, 592]) {
      g.save(); g.translate(ex, 356);
      g.beginPath(); g.ellipse(0, -3, 37, 38 * pose.blink, 0, 0, 7); g.fill();
      g.strokeStyle = '#5b2f16'; g.lineWidth = 3.8;
      g.beginPath(); g.moveTo(-30, 1); g.quadraticCurveTo(0, 10 * pose.blink, 30, 1); g.stroke();
      g.restore();
    }
  }
  if (pose.mouth) {
    g.fillStyle = '#58241a';
    g.beginPath(); g.ellipse(500, 460, 26, 4 + 19 * pose.mouth, 0, 0, 7); g.fill();
    g.fillStyle = '#c4675a';
    g.beginPath(); g.ellipse(500, 456 + 15 * pose.mouth, 15, 2 + 7 * pose.mouth, 0, 0, 7); g.fill();
  }
  g.restore();
  g.restore();
}

// ================================================================== CRITTERS
function critterLegs(g, kind) {
  const col = kind === 'rabbit' ? ['#f1e5cd', '#dccbaa'] : kind === 'deer' ? ['#b8814f', '#8d5c31'] : ['#7d5e44', '#5e452f'];
  const set = kind === 'rabbit'
    ? [[146, 226, 140, 268], [222, 222, 230, 264]]
    : kind === 'deer' ? [[138, 196, 132, 258], [236, 190, 244, 252]]
    : [[142, 200, 136, 262], [234, 196, 242, 258]];
  set.forEach(([x0, y0, x1, y1], i) => {
    const w = kind === 'rabbit' ? 26 : 30;
    card(g, () => ribbon(g, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], [w, w * .8, w * .72]),
      { box: [x0 - 20, y0 - 10, x1 + 20, y1 + 12], c1: col[0], c2: col[1], lineW: 1.8, rimW: 2 });
    card(g, () => blob(g, x1, y1 + 2, w * .74, w * .46, .05, i + 5, 5),
      { box: [x1 - w, y1 - 12, x1 + w, y1 + 16], c1: col[0], c2: col[1], lineW: 1.5, rimW: 1.8 });
  });
}

function smallCritter(kind) {
  return sprite(340, 300, (g) => {
    critterLegs(g, kind);
    if (kind === 'rabbit') {
      const body = [[166, 126], [214, 132], [240, 158], [236, 206], [212, 244], [166, 254], [124, 244], [104, 206], [108, 158], [134, 132]];
      card(g, () => smoothClosed(g, body), { box: [95, 118, 255, 262], c1: '#f1e5cd', c2: '#dbcab0' });
      card(g, () => blob(g, 112, 126, 42, 40, .03, 41, 6), { box: [62, 80, 166, 175], c1: '#f4e9d1', c2: '#ddccb2' });
      for (const [ex, rot] of [[98, -.3], [126, .18]]) {
        g.save(); g.translate(ex, 96); g.rotate(rot);
        card(g, () => ribbon(g, [[0, 0], [5, -28], [7, -56]], [24, 19, 10]), { box: [-22, -76, 34, 22], c1: '#f2e6ce', c2: '#ddcbaa' });
        patch(g, () => ribbon(g, [[0, -5], [4, -30], [6, -52]], [12, 10, 5]), { c1: '#e2b0a4', c2: '#c9938a', box: [-10, -64, 20, 0], dx: 1, dy: 2 });
        g.restore();
      }
      g.fillStyle = '#3b2a1c'; g.beginPath(); g.ellipse(100, 120, 6.5, 7.5, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,250,240,.9)'; g.beginPath(); g.arc(98, 117, 2.4, 0, 7); g.fill();
      g.fillStyle = '#b8624a'; g.beginPath(); g.ellipse(78, 132, 5.5, 4.5, 0, 0, 7); g.fill();
      card(g, () => blob(g, 242, 186, 22, 22, .05, 7, 6), { box: [214, 158, 270, 214], c1: '#f9efdc', c2: '#e4d4b6' });
    } else if (kind === 'deer') {
      const body = [[166, 106], [232, 110], [264, 140], [262, 188], [232, 214], [166, 218], [118, 208], [102, 170], [112, 128]];
      card(g, () => smoothClosed(g, body), { box: [95, 98, 275, 228], c1: '#cd9360', c2: '#a76e3e' });
      g.save(); smoothClosed(g, body); g.clip();
      g.fillStyle = 'rgba(248,232,200,.7)';
      for (const [x, y] of [[148, 142], [178, 136], [208, 144], [168, 166], [198, 168]]) { g.beginPath(); g.ellipse(x, y, 5, 4, 0, 0, 7); g.fill(); }
      g.restore();
      card(g, () => smoothClosed(g, [[122, 128], [156, 120], [166, 84], [152, 60], [128, 62], [114, 90]]), { box: [105, 50, 180, 140], c1: '#d39a66', c2: '#a76e3e' });
      card(g, () => blob(g, 132, 60, 27, 21, .04, 9, 6), { box: [98, 36, 168, 88], c1: '#d99f6b', c2: '#ac7443' });
      card(g, () => ribbon(g, [[118, 50], [108, 24], [112, 10]], [11, 8, 3]), { box: [95, 2, 130, 56], c1: '#c48a58', c2: '#a4703f' });
      g.strokeStyle = '#8a5c36'; g.lineWidth = 4.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(136, 46); g.quadraticCurveTo(146, 16, 140, 4); g.stroke();
      g.beginPath(); g.moveTo(142, 22); g.lineTo(158, 10); g.stroke();
      g.fillStyle = '#2f2016'; g.beginPath(); g.ellipse(142, 58, 5, 6, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,250,238,.9)'; g.beginPath(); g.arc(140, 55, 2, 0, 7); g.fill();
      card(g, () => ribbon(g, [[264, 128], [280, 116], [288, 100]], [13, 8, 4]), { box: [250, 88, 300, 142], c1: '#f2e6cf', c2: '#ddc9a8' });
    } else {
      const body = [[166, 114], [238, 118], [268, 150], [264, 194], [230, 218], [162, 220], [112, 206], [102, 166], [120, 128]];
      card(g, () => smoothClosed(g, body), { box: [95, 105, 278, 228], c1: '#8a6a52', c2: '#684c39' });
      g.save(); smoothClosed(g, body); g.clip();
      g.strokeStyle = 'rgba(60,42,30,.55)'; g.lineWidth = 4;
      for (let i = 0; i < 8; i++) { const x = 122 + i * 19; g.beginPath(); g.moveTo(x, 118); g.lineTo(x + 4, 100); g.stroke(); }
      g.restore();
      card(g, () => smoothClosed(g, [[128, 130], [108, 114], [82, 122], [72, 150], [86, 176], [114, 182], [132, 164]]), { box: [60, 105, 150, 190], c1: '#94745b', c2: '#6d503c' });
      patch(g, () => blob(g, 78, 152, 17, 14, .03, 4, 6), { c1: '#b09078', c2: '#8f7159', box: [55, 132, 102, 172], dx: 1, dy: 2 });
      g.fillStyle = '#4a3324'; g.beginPath(); g.arc(72, 152, 3.5, 0, 7); g.fill(); g.beginPath(); g.arc(83, 152, 3.5, 0, 7); g.fill();
      g.fillStyle = '#2b1c12'; g.beginPath(); g.ellipse(108, 136, 5, 5, 0, 0, 7); g.fill();
      g.strokeStyle = '#f3e7cc'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(92, 168); g.quadraticCurveTo(106, 172, 104, 158); g.stroke();
      g.strokeStyle = '#5a4130'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(266, 140); g.quadraticCurveTo(282, 132, 278, 118); g.stroke();
    }
  }, 2);
}

let _critters = null;
export function critters() {
  if (!_critters) _critters = { rabbit: smallCritter('rabbit'), deer: smallCritter('deer'), boar: smallCritter('boar') };
  return _critters;
}

// ================================================================== PROPS
export function buildProps() {
  const props = {};

  props.bush = (seed = 1) => sprite(320, 230, (g) => {
    const r = mulberry32(seed * 13);
    for (const [x, y, rx, ry, i] of [[110, 158, 80, 60, 0], [198, 164, 72, 54, 1], [156, 126, 68, 56, 2]]) {
      const col = i === 2 ? '#a8bd7c' : i ? '#90a766' : '#849b5c';
      card(g, () => blob(g, x, y, rx, ry, .11, seed * 7 + i, 7), { box: [x - rx - 10, y - ry - 10, x + rx + 10, y + ry + 10], c1: col, c2: '#5d7442' });
    }
    g.save(); blob(g, 156, 126, 68, 56, .11, seed * 7 + 2, 7); g.clip();
    g.fillStyle = 'rgba(58,78,40,.3)';
    for (let i = 0; i < 12; i++) {
      const x = 100 + r() * 112, y = 82 + r() * 82;
      g.save(); g.translate(x, y); g.rotate(r() * 3);
      g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, 7); g.fill(); g.restore();
    }
    g.restore();
  }, 2);

  props.tree = (seed = 1, h = 700, kind = 'green') => {
    const w = Math.round(h * .64);
    return sprite(w, h, (g) => {
      const r = mulberry32(seed * 31);
      const cx = w / 2, tw = h * .08;
      card(g, () => smoothClosed(g, [[cx - tw * 1.8, h], [cx - tw, h * .46], [cx - tw * .7, h * .2], [cx + tw * .7, h * .2], [cx + tw, h * .46], [cx + tw * 1.8, h]]),
        { box: [cx - tw * 3, h * .18, cx + tw * 3, h], c1: '#8a6444', c2: '#5a3d29' });
      g.save(); g.beginPath(); g.rect(cx - tw * 2, 0, tw * 4, h); g.clip();
      g.strokeStyle = 'rgba(50,32,20,.45)'; g.lineWidth = 4;
      for (let i = 0; i < 6; i++) { const x = cx - tw * 1.6 + r() * tw * 3.2; g.beginPath(); g.moveTo(x, h * .34); g.quadraticCurveTo(x + 5, h * .62, x, h * .94); g.stroke(); }
      g.restore();
      const clusters = kind === 'blossom'
        ? [[.5, .17, .40], [.27, .29, .26], [.73, .29, .26], [.5, .37, .30]]
        : [[.5, .16, .40], [.28, .28, .27], [.72, .28, .27], [.45, .40, .26], [.62, .41, .23]];
      clusters.forEach(([fx, fy, fr], i) => {
        const rad = h * fr * .52, x = w * fx, y = h * fy;
        const col = kind === 'blossom' ? ['#e7b4aa', '#d9948c', '#eec4b9', '#cf8f88'][i % 4]
          : ['#8fae68', '#7b9a55', '#a0ba75', '#6f8f4c'][i % 4];
        card(g, () => blob(g, x, y, rad, rad * .9, .16, seed * 5 + i, 9), { box: [x - rad - 8, y - rad - 8, x + rad + 8, y + rad + 8], c1: col, c2: kind === 'blossom' ? '#b4706b' : '#5c7a3f' });
        g.save(); blob(g, x, y, rad, rad * .9, .16, seed * 5 + i, 9); g.clip();
        const n = kind === 'blossom' ? 10 : 15;
        for (let k = 0; k < n; k++) {
          const a = r() * 6.28, rr = Math.sqrt(r()) * rad * .84;
          const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * .9;
          g.save(); g.translate(px, py); g.rotate(r() * 3);
          if (kind === 'blossom') {
            g.fillStyle = 'rgba(250,214,206,.92)';
            for (let p = 0; p < 5; p++) { const ang = p / 5 * 6.28; g.beginPath(); g.arc(Math.cos(ang) * rad * .07, Math.sin(ang) * rad * .07, rad * .055, 0, 7); g.fill(); }
            g.fillStyle = 'rgba(200,110,100,.55)'; g.beginPath(); g.arc(0, 0, rad * .035, 0, 7); g.fill();
          } else {
            g.fillStyle = 'rgba(52,74,32,.4)';
            g.beginPath(); g.ellipse(0, 0, rad * .14, rad * .062, 0, 0, 7); g.fill();
          }
          g.restore();
        }
        g.restore();
      });
    }, 2);
  };

  props.rock = (seed = 1, w = 260) => sprite(w, w * .56, (g) => {
    const h = w * .56;
    card(g, () => smoothClosed(g, [[w * .08, h * .92], [w * .04, h * .55], [w * .2, h * .26], [w * .5, h * .14], [w * .8, h * .24], [w * .96, h * .55], [w * .92, h * .92]]),
      { box: [0, 0, w, h], c1: '#c6bca2', c2: '#9d937b' });
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.strokeStyle = 'rgba(90,80,60,.25)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(w * .22, h * .36); g.quadraticCurveTo(w * .5, h * .28, w * .78, h * .4); g.stroke();
    g.restore();
  }, 2);

  props.tuft = (seed = 1) => sprite(120, 90, (g) => {
    const r = mulberry32(seed * 7);
    for (let i = 0; i < 7; i++) {
      const x = 20 + r() * 80, hh = 30 + r() * 48, bend = (r() - .5) * 26;
      card(g, () => ribbon(g, [[x, 88], [x + bend * .4, 88 - hh * .6], [x + bend, 88 - hh]], [9, 6, 2]),
        { box: [x - 20, 0, x + 20, 90], c1: '#9caf6d', c2: '#71894a', edge: false, inner: false, tex: .8 });
    }
  }, 2);

  return props;
}
