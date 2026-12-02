// stage.js — the paper stage: layered printed scenery, a camera, weather.
import * as P from './paper.js';
const { card, patch, sprite, softShadow, rgba, mulberry32, clamp, lerp, PAL } = P;

export const W = 1080, H = 1440;

export function ridgePath(g, pts, bottom) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 6, x1, y1);
  }
  g.lineTo(pts[pts.length - 1][0], bottom);
  g.lineTo(pts[0][0], bottom);
  g.closePath();
}

function ridge(g, x0, x1, base, amp, seed, bottom, c1, c2, pale) {
  const r = mulberry32(seed);
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const pts = [];
  for (let x = x0; x <= x1; x += (x1 - x0) / 30) {
    const y = base + Math.sin(x * .0021 + ph[0]) * amp * .55
      + Math.sin(x * .0047 + ph[1]) * amp * .3
      + Math.sin(x * .011 + ph[2]) * amp * .12;
    pts.push([x, y]);
  }
  const shape = () => ridgePath(g, pts, bottom);
  card(g, shape, { box: [x0, base - amp, x1, bottom], c1, c2, innerAmt: .24, rimW: 2.2, lineW: 2 });
  // a pale printed band under the crest, so each ridge reads as its own card
  g.save(); shape(); g.clip();
  g.globalAlpha = .16; g.fillStyle = pale || '#f6efd6';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  for (let i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + amp * .34);
  g.closePath(); g.fill();
  g.globalAlpha = .1; g.fillStyle = '#5c6b42';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + amp * .5);
  pts.forEach(([x, y]) => g.lineTo(x, y + amp * .5));
  g.lineTo(pts[pts.length - 1][0], bottom); g.lineTo(pts[0][0], bottom); g.closePath(); g.fill();
  g.restore();
}

// ---------------------------------------------------------------- a printed tree
const TREE_GREENS = ['#74924a', '#63843d', '#84a05a', '#557633', '#8ea863'];
const BLOSSOMS = ['#e9b3a6', '#dd9c92', '#f0c6bb', '#cf8a84'];
const BLOSSOM_DEEP = '#a9655f';

export function tree(g, x, y, h, kind = 'green', seed = 1) {
  const r = mulberry32(seed * 97);
  const tw = h * .13;
  const trunkTop = y - h * .5;
  g.save(); g.translate(x, y);
  const trunk = [[-tw * 2.1, 6], [-tw * 1.1, -h * .16], [-tw * .78, -h * .4], [-tw * .58, trunkTop], [tw * .58, trunkTop], [tw * .78, -h * .4], [tw * 1.1, -h * .16], [tw * 2.1, 6]];
  const trunkShape = () => { g.beginPath(); trunk.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); };
  card(g, trunkShape, { box: [-tw * 2.4, trunkTop, tw * 2.4, 8], c1: '#8d6547', c2: '#573b28', lineW: 2.2 });
  g.save(); trunkShape(); g.clip();
  g.strokeStyle = 'rgba(48,29,17,.42)'; g.lineWidth = Math.max(2, h * .008);
  for (let i = 0; i < 8; i++) {
    const bx = -tw * 1.7 + r() * tw * 3.4;
    g.beginPath(); g.moveTo(bx, -h * .06); g.quadraticCurveTo(bx + (r() - .5) * 12, -h * .3, bx + (r() - .5) * 8, trunkTop + 6); g.stroke();
  }
  g.fillStyle = 'rgba(255,240,210,.16)'; g.fillRect(-tw * .5, trunkTop, tw * .5, h * .5);
  g.restore();
  // branches into the canopy
  g.strokeStyle = '#6b4630'; g.lineWidth = Math.max(5, h * .02); g.lineCap = 'round';
  for (const sd of [-1, 1]) {
    g.beginPath(); g.moveTo(sd * tw * .4, -h * .3); g.quadraticCurveTo(sd * tw * 2.0, -h * .5, sd * tw * 2.6, -h * .62); g.stroke();
  }
  // canopy: chunky overlapping lobes, layered print, dark under-shadow
  const lobes = kind === 'blossom'
    ? [[-.02, -.74, .40], [-.30, -.64, .29], [.30, -.64, .29], [-.05, -.54, .30], [.20, -.84, .24], [-.33, -.82, .21]]
    : [[-.02, -.72, .43], [-.30, -.62, .31], [.32, -.62, .31], [-.06, -.52, .32], [.21, -.84, .26], [-.35, -.80, .23], [.36, -.86, .19]];
  // the whole crown casts a sheet edge: one dark copy of every lobe, shifted down-right under the print
  for (const [fx, fy, fr] of lobes) {
    const rad = h * fr * .62, cx = h * fx * .82, cy = h * fy;
    g.save(); g.translate(h * .016, h * .022);
    g.fillStyle = 'rgba(66,38,16,.34)';
    P.blobPath(g, cx, cy, rad * 1.01, rad * .91, .09, seed * 7, 6); g.fill();
    g.restore();
  }
  lobes.forEach(([fx, fy, fr], i) => {
    const rad = h * fr * .62, cx = h * fx * .82, cy = h * fy;
    const base = kind === 'blossom' ? BLOSSOMS[i % 4] : TREE_GREENS[i % 5];
    const dark = kind === 'blossom' ? BLOSSOM_DEEP : '#4d6a32';
    card(g, () => P.blobPath(g, cx, cy, rad, rad * .9, .09, seed * 7 + i, 6),
      { box: [cx - rad - 12, cy - rad - 12, cx + rad + 12, cy + rad * 1.1], c1: base, c2: dark, innerAmt: .32, rimW: 2.6, lineW: 2.2 });
    g.save(); P.blobPath(g, cx, cy, rad, rad * .9, .09, seed * 7 + i, 6); g.clip();
    if (kind === 'blossom') {
      for (let k = 0; k < 10; k++) {
        const a = r() * 6.28, rr = Math.sqrt(r()) * rad * .78;
        const lx = cx + Math.cos(a) * rr, ly = cy + Math.sin(a) * rr * .9;
        g.fillStyle = 'rgba(252,236,228,.95)';
        for (let p = 0; p < 5; p++) {
          const ang = p / 5 * 6.28 + r() * .3;
          g.beginPath(); g.arc(lx + Math.cos(ang) * rad * .07, ly + Math.sin(ang) * rad * .07, rad * .055, 0, 7); g.fill();
        }
        g.fillStyle = 'rgba(190,110,100,.55)'; g.beginPath(); g.arc(lx, ly, rad * .03, 0, 7); g.fill();
      }
    } else {
      for (let k = 0; k < 12; k++) {
        const a = r() * 6.28, rr = Math.sqrt(r()) * rad * .78;
        const lx = cx + Math.cos(a) * rr, ly = cy + Math.sin(a) * rr * .9;
        g.fillStyle = r() > .5 ? 'rgba(48,72,28,.34)' : 'rgba(186,204,140,.3)';
        g.save(); g.translate(lx, ly); g.rotate(r() * 3);
        g.beginPath(); g.ellipse(0, 0, rad * .14, rad * .06, 0, 0, 7); g.fill(); g.restore();
      }
    }
    // the shadow this lobe casts on the ones behind it
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgba(66,42,20,.2)';
    g.beginPath(); g.ellipse(cx, cy + rad * .7, rad * .82, rad * .3, 0, 0, 7); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.restore();
  });
  g.restore();
}

function grassTuft(g, x, y, h, seed) {
  const r = mulberry32(seed * 13);
  const n = 4 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const bx = x + (r() - .5) * h * .7, bh = h * (.55 + r() * .5), bend = (r() - .5) * h * .5;
    const wd = h * .075;
    card(g, () => {
      g.beginPath(); g.moveTo(bx - wd, y);
      g.quadraticCurveTo(bx - wd * .7, y - bh * .55, bx + bend, y - bh);
      g.quadraticCurveTo(bx + wd * .5, y - bh * .5, bx + wd, y);
      g.closePath();
    }, { box: [bx - h * .5, y - bh - 4, bx + h * .5, y + 2], c1: '#9fb271', c2: '#72884a', edge: false, inner: false, lineW: 1.2 });
  }
}

function bushAt(g, x, y, s, seed, kind = 'green') {
  const r = mulberry32(seed * 7);
  softShadow(g, x + s * .1, y + 2, s * 1.05, s * .22, { a: .2 });
  const n = 3 + Math.floor(r() * 2);
  const greens = ['#8ba55f', '#7a9450', '#99b06d'];
  for (let i = 0; i < n; i++) {
    const cx = x + (r() - .5) * s * 1.3, cy = y + (r() - .5) * s * .16;
    const rad = s * (.4 + r() * .2);
    const base = kind === 'blossom' ? BLOSSOMS[i % 4] : greens[i % 3];
    card(g, () => P.blobPath(g, cx, cy - rad * .5, rad, rad * .9, .18, seed * 5 + i, 8),
      { box: [cx - rad - 8, cy - rad * 1.5, cx + rad + 8, cy + rad * .6], c1: base, c2: kind === 'blossom' ? BLOSSOM_DEEP : '#597436', innerAmt: .24, rimW: 2.2, lineW: 1.8 });
    g.save(); P.blobPath(g, cx, cy - rad * .5, rad, rad * .9, .18, seed * 5 + i, 8); g.clip();
    for (let k = 0; k < 6; k++) {
      const lx = cx + (r() - .5) * rad * 1.4, ly = cy - rad * .5 + (r() - .5) * rad * 1.1;
      if (kind === 'blossom') {
        g.fillStyle = 'rgba(253,232,226,.9)';
        for (let p = 0; p < 5; p++) { const a = p / 5 * 6.28; g.beginPath(); g.arc(lx + Math.cos(a) * 4.4, ly + Math.sin(a) * 4.4, 3.6, 0, 7); g.fill(); }
      } else {
        g.fillStyle = 'rgba(52,74,30,.3)';
        g.save(); g.translate(lx, ly); g.rotate(r() * 3);
        g.beginPath(); g.ellipse(0, 0, rad * .15, rad * .065, 0, 0, 7); g.fill(); g.restore();
      }
    }
    g.restore();
  }
}

function stoneAt(g, x, y, s, seed) {
  const r = mulberry32(seed * 11);
  softShadow(g, x + s * .1, y + s * .06, s * 1.25, s * .26, { a: .2 });
  const pts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + i / (n - 1) * Math.PI;
    const rad = s * (.9 + r() * .22);
    pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad * .58]);
  }
  pts.push([x + s, y + s * .12], [x - s, y + s * .12]);
  const shape = () => { g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); };
  card(g, shape, { box: [x - s * 1.3, y - s * .9, x + s * 1.3, y + s * .2], c1: '#c8c0a9', c2: '#99907a', innerAmt: .3, rimW: 2.2, lineW: 1.7 });
  g.save(); shape(); g.clip();
  g.strokeStyle = 'rgba(88,76,56,.24)'; g.lineWidth = Math.max(2, s * .06);
  for (let i = 0; i < 2; i++) {
    g.beginPath(); g.moveTo(x - s * .7, y - s * (.55 - i * .2));
    g.quadraticCurveTo(x, y - s * (.62 - i * .2), x + s * .6, y - s * (.5 - i * .2)); g.stroke();
  }
  g.restore();
}

// ---------------------------------------------------------------- world
export function buildWorld() {
  const layers = {};

  const sky = sprite(W, H, (g) => {
    const sk = g.createLinearGradient(0, 0, 0, H * .82);
    sk.addColorStop(0, '#dfe9d6'); sk.addColorStop(.4, '#e3e8cf'); sk.addColorStop(.72, '#f3e6c8'); sk.addColorStop(1, '#f0e2c4');
    g.fillStyle = sk; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * .66, H * .2, 0, W * .66, H * .2, W * .95);
    glow.addColorStop(0, 'rgba(255,248,222,.6)'); glow.addColorStop(1, 'rgba(255,248,222,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
  });

  // far mountains: five nested cards, deepening as they come forward
  const far = sprite(2400, 900, (g) => {
    ridge(g, -80, 2480, 250, 190, 11, 900, '#c3cbb0', '#aeb99c');
    ridge(g, -80, 2480, 330, 170, 23, 900, '#b0bb9f', '#9aa98a');
    ridge(g, -80, 2480, 420, 140, 31, 900, '#9cab8a', '#879a72');
    ridge(g, -80, 2480, 500, 110, 43, 900, '#8d9f79', '#7a8e64');
    // a far forest edge along the bottom of the mountains
    const r = mulberry32(5);
    for (let i = 0; i < 170; i++) {
      const x = -40 + i * 15 + r() * 7, hh = 70 + r() * 120, yy = 610 + r() * 16;
      g.fillStyle = i % 3 ? '#7b9159' : '#70864f';
      g.beginPath(); g.moveTo(x - 26, yy); g.quadraticCurveTo(x - 6, yy - hh, x + 3, yy - hh * .9); g.quadraticCurveTo(x + 22, yy - hh * .7, x + 26, yy); g.closePath(); g.fill();
    }
  }, 1);

  // mid: hills, and a far bank the tree line stands on
  const mid = sprite(2400, 1100, (g) => {
    ridge(g, -80, 2480, 300, 190, 41, 1100, '#93a67c', '#7d9463');
    ridge(g, -80, 2480, 388, 150, 53, 1100, '#879c6e', '#71875a');
    // far bank: sand from y 430
    const bank = (g2) => {
      g2.beginPath(); g2.moveTo(-80, 436);
      g2.bezierCurveTo(420, 420, 780, 448, 1200, 434);
      g2.bezierCurveTo(1700, 420, 2100, 450, 2480, 432);
      g2.lineTo(2480, 1100); g2.lineTo(-80, 1100); g2.closePath();
    };
    card(g, bank, { box: [-80, 400, 2480, 1100], c1: '#e7d8b6', c2: '#c8b58f', innerAmt: .2, rimW: 2.6, lineW: 2.2 });
    g.save(); bank(g); g.clip();
    g.fillStyle = 'rgba(150,164,104,.22)';
    for (let i = 0; i < 18; i++) {
      const x = -60 + i * 140, y = 470 + (i % 3) * 24;
      P.blobPath(g, x + 40, y, 60 + (i % 4) * 20, 12, .3, i, 7); g.fill();
    }
    g.restore();
    // the tree line: two rows, the nearer bigger and darker
    const r = mulberry32(77);
    for (let i = 0; i < 9; i++) {
      const x = -80 + i * 290 + r() * 110, hh = 190 + r() * 120;
      tree(g, x, 464 + r() * 26, hh, r() > .8 ? 'blossom' : 'green', 3 + i);
    }
    for (let i = 0; i < 7; i++) {
      const x = 60 + i * 355 + r() * 120, hh = 260 + r() * 140;
      tree(g, x, 556 + r() * 30, hh, r() > .72 ? 'blossom' : 'green', 41 + i);
    }
    // grass along the far bank, so the tree row is not a hedge on a line
    for (let i = 0; i < 40; i++) grassTuft(g, r() * 2400, 600 + r() * 90, 40 + r() * 40, i + 3);
    // a shrine hut and a torii-ish gate, small, in the distance
    for (const [hx, hy, hs] of [[520, 470, .78], [1900, 462, .7]]) {
      g.save(); g.translate(hx, hy); g.scale(hs, hs);
      card(g, () => { g.beginPath(); g.rect(-92, -112, 184, 112); g.closePath(); }, { box: [-98, -118, 98, 6], c1: '#efe3c6', c2: '#cfc09e', lineW: 2 });
      card(g, () => { g.beginPath(); g.moveTo(-128, -104); g.quadraticCurveTo(0, -206, 128, -104); g.lineTo(100, -94); g.quadraticCurveTo(0, -176, -100, -94); g.closePath(); },
        { box: [-132, -210, 132, -88], c1: '#84614c', c2: '#54392c', lineW: 2.2 });
      g.fillStyle = 'rgba(78,54,38,.5)'; g.fillRect(-28, -78, 56, 78);
      g.restore();
    }
  }, 1);

  // near: framing trees at the edges
  const near = sprite(2400, 900, (g) => {
    tree(g, 40, 830, 860, 'green', 101);
    tree(g, 2300, 850, 900, 'blossom', 113);
    const r = mulberry32(31);
    for (let i = 0; i < 10; i++) {
      const e = r() > .5;
      bushAt(g, e ? 2100 + r() * 320 : r() * 300, 720 + r() * 110, 54 + r() * 44, i + 3, r() > .8 ? 'blossom' : 'green');
    }
  }, 1);

  const ground = sprite(2400, 1000, (g) => {
    const r = mulberry32(19);
    const topY = (x) => 78 + Math.sin(x * .0062) * 9 + Math.sin(x * .017 + 2) * 5 + Math.sin(x * .041) * 2.4;
    const groundPath = (g2) => {
      g2.beginPath(); g2.moveTo(-40, topY(-40));
      for (let x = -40; x <= 2440; x += 40) g2.lineTo(x, topY(x));
      g2.lineTo(2440, 1010); g2.lineTo(-40, 1010); g2.closePath();
    };
    card(g, groundPath, { box: [-40, 40, 2440, 1010], c1: '#e8dab8', c2: '#c5b088', innerAmt: .2, rimW: 2.8, lineW: 2.2 });
    g.save(); groundPath(g); g.clip();
    g.beginPath(); g.moveTo(300, 1010); g.bezierCurveTo(520, 720, 940, 560, 1120, 330);
    g.lineTo(1230, 330); g.bezierCurveTo(1010, 580, 660, 740, 500, 1010); g.closePath();
    g.fillStyle = 'rgba(216,198,160,.75)'; g.fill();
    g.strokeStyle = 'rgba(146,120,82,.2)'; g.lineWidth = 4; g.stroke();
    for (let i = 0; i < 110; i++) {
      const x = r() * 2400, y = 90 + r() * 900;
      g.fillStyle = r() > .5 ? 'rgba(196,174,134,.08)' : 'rgba(246,234,206,.1)';
      g.beginPath(); g.ellipse(x, y, 50 + r() * 150, 12 + r() * 30, r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 80; i++) {
      const x = r() * 2400, y = 100 + r() * 880;
      g.fillStyle = 'rgba(152,132,98,.22)';
      g.beginPath(); g.ellipse(x, y, 2 + r() * 3.4, 1.6 + r() * 2, r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 24; i++) {
      const x = r() * 2400, y = 240 + r() * 740;
      g.fillStyle = 'rgba(150,166,106,.2)';
      P.blobPath(g, x, y, 26 + r() * 56, 8 + r() * 16, .3, i, 7); g.fill();
    }
    g.restore();
    // a shaft of late light across the floor
    g.save(); groundPath(g); g.clip();
    const lg = g.createLinearGradient(600, 200, 1400, 900);
    lg.addColorStop(0, 'rgba(255,244,208,.28)'); lg.addColorStop(1, 'rgba(255,244,208,0)');
    g.fillStyle = lg; g.fillRect(0, 0, 2400, 1010); g.restore();
    for (let i = 0; i < 26; i++) grassTuft(g, r() * 2400, 200 + r() * 800, 46 + r() * 40, i + 40);
    for (let i = 0; i < 10; i++) stoneAt(g, r() * 2400, 240 + r() * 760, 14 + r() * 22, i + 60);
    for (let i = 0; i < 10; i++) bushAt(g, r() * 2400, 240 + r() * 760, 44 + r() * 40, i + 80);
    for (let i = 0; i < 7; i++) { const bx = 420 + r() * 700, by = 560 + r() * 380; stoneAt(g, bx, by, 16 + r() * 22, i + 120); }
    for (let i = 0; i < 22; i++) {
      const x = r() * 2400, y = 240 + r() * 780, s2 = .7 + r() * .5;
      g.save(); g.translate(x, y); g.scale(s2, s2);
      for (let p2 = 0; p2 < 5; p2++) {
        const a = p2 / 5 * 6.28;
        g.fillStyle = 'rgba(250,240,224,.9)';
        g.beginPath(); g.arc(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 3.2, 0, 7); g.fill();
      }
      g.fillStyle = 'rgba(206,150,96,.9)'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill();
      g.restore();
    }
  }, 1);

  // foreground dressing: only the bottom band of the frame
  const fg = sprite(2400, 620, (g) => {
    const r = mulberry32(63);
    const edge = () => (r() > .5 ? 2160 + r() * 300 : r() * 260);
    for (let i = 0; i < 10; i++) bushAt(g, edge(), 300 + r() * 280, 76 + r() * 66, i + 5, r() > .85 ? 'blossom' : 'green');
    for (let i = 0; i < 10; i++) grassTuft(g, edge(), 330 + r() * 260, 96 + r() * 60, i + 33);
    for (let i = 0; i < 5; i++) stoneAt(g, edge(), 360 + r() * 220, 28 + r() * 30, i + 44);
  }, 1);

  layers.sky = sky; layers.far = far; layers.mid = mid; layers.near = near; layers.ground = ground; layers.fg = fg;
  return layers;
}

// camera: {x, y, z} — x,y are the world point under the frame centre
export function camTransform(g, cam, depth = 1) {
  const z = 1 + (cam.z - 1) * depth;
  g.translate(W / 2, H / 2);
  g.scale(z, z);
  g.translate(-(cam.x - W / 2) * depth - W / 2, -(cam.y - H / 2) * depth - H / 2);
}

export function drawLayer(g, layer, cam, depth, x, y, blur = 0) {
  g.save();
  if (blur) g.filter = `blur(${blur}px)`;
  camTransform(g, cam, depth);
  g.drawImage(layer.c, x, y, layer.w, layer.h);
  g.restore();
}
