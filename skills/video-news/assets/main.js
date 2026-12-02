// 今日 AI 日报 · 字幕新闻 Caption News — 1920×1080, 24 fps
// One timeline (timeline.json: chapters, captions, voice starts) drives picture, subtitles and mix.
const W = 1920, H = 1080, FPS = 24;
const cv = document.getElementById('out'), ctx = cv.getContext('2d');

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const eo = t => 1 - Math.pow(1 - clamp(t), 3);
const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const back = (t, s = 1.8) => { t = clamp(t) - 1; return 1 + t * t * ((s + 1) * t + s); };
const fmt = n => Math.round(n).toLocaleString('en-US');

const C = { bg: '#0E0E0C', panel: '#151512', ink: '#F7F5EF', honey: '#FFC21A', loss: '#FF4A3D', grey: '#8D8B83', rule: 'rgba(255,255,255,.045)', margin: 'rgba(255,74,61,.38)', dim: 'rgba(247,245,239,.74)' };
const F = { zh9: "'SC9'", zh5: "'SC5'", n8: "'IT8','SC9'", n5: "'IT5','SC5'", it: "'IT6I','IT5'" };
const CAP = { x: 120, zhY: 946, zh: 86, enY: 1014, en: 32 };

let TF = null, CH = [], CAPS = [], VO = {}, HITS = {}, DUR = 60;

function text(s, x, y, font, color, align = 'left', base = 'alphabetic') { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y); }
function tw(s, font) { ctx.font = font; return ctx.measureText(s).width; }
function num(s, x, y, size, color, align = 'left', font = F.n8) {
  const f = `800 ${size}px ${font}`; ctx.font = f; const cw = ctx.measureText('0').width;
  const wOf = ch => /[0-9]/.test(ch) ? cw : ctx.measureText(ch).width;
  let total = 0; for (const ch of s) total += wOf(ch);
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
  for (const ch of s) { const w = wOf(ch); ctx.textAlign = 'center'; ctx.fillText(ch, cx + w / 2, y); cx += w; }
  return total;
}
function shade(top = 560, a = .84) {
  const g = ctx.createLinearGradient(0, top, 0, H); g.addColorStop(0, 'rgba(14,14,12,0)'); g.addColorStop(.55, `rgba(14,14,12,${a * .7})`); g.addColorStop(1, `rgba(14,14,12,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
  const r = ctx.createRadialGradient(0, H, 0, 0, H, 1100); r.addColorStop(0, 'rgba(14,14,12,.45)'); r.addColorStop(1, 'rgba(14,14,12,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
}
function topShade() { const g = ctx.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, 'rgba(14,14,12,.55)'); g.addColorStop(1, 'rgba(14,14,12,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, 200); }
function flash(t, t0, d = .1) { const k = seg(t, t0, t0 + d); if (k <= 0 || k >= 1) return; ctx.fillStyle = `rgba(255,255,255,${(1 - k) * .85})`; ctx.fillRect(0, 0, W, H); }
function camPush(t, a, b, z1 = 1.03, cx = W / 2, cy = H / 2) { const z = lerp(1, z1, eio(seg(t, a, b))); ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy); }

// ---------- backplate: the newsroom wall (procedural ground: grid, scan band, ghost type) ----------
let GHOST = ['DAILY', 'AI', '12', 'WIRE', '2026', '11.12'];
function wall(t) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(-((t * 8) % 120), -((t * 5) % 120));
  ctx.strokeStyle = 'rgba(247,245,239,.045)'; ctx.lineWidth = 1;
  for (let x = 0; x < W + 140; x += 120) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H + 140; y += 120) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // ghost words
  ctx.save(); ctx.globalAlpha = .05; ctx.fillStyle = C.ink; ctx.font = `900 220px ${F.n8}`;
  GHOST.forEach((s, i) => { const x = (i * 420 + t * 14) % (W + 500) - 250, y = 180 + (i % 3) * 330 + Math.sin(t * .3 + i) * 10; ctx.fillText(s, x, y); });
  ctx.restore();
  // scan band
  const p = (t * .16) % 1, bx = -520 + p * (W + 1040);
  const g = ctx.createLinearGradient(bx - 300, 0, bx + 300, 0);
  g.addColorStop(0, 'rgba(255,194,26,0)'); g.addColorStop(.5, 'rgba(255,194,26,.07)'); g.addColorStop(1, 'rgba(255,194,26,0)');
  ctx.fillStyle = g; ctx.fillRect(bx - 300, 0, 600, H);
  ctx.fillStyle = 'rgba(247,245,239,.05)'; ctx.fillRect(bx, 0, 2, H);
  const v = ctx.createRadialGradient(W * .5, H * .35, 200, W * .5, H * .35, 1200); v.addColorStop(0, 'rgba(255,255,255,.03)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// ---------- ledger data card ground ----------
function ledger(t, a) {
  const k = eo(seg(t, a, a + .18)), ox = (1 - k) * 140;
  ctx.fillStyle = C.panel; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(ox, 0);
  ctx.strokeStyle = C.rule; ctx.lineWidth = 2;
  for (let y = 120; y < H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = C.margin; ctx.lineWidth = 2; [78, 86].forEach(x => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); });
  ctx.restore();
  if (k < 1) { ctx.fillStyle = `rgba(255,194,26,${(1 - k) * .45})`; for (let i = 0; i < 6; i++) ctx.fillRect(W - (1 - k) * 900 - i * 120, 140 + i * 150, 600 * (1 - k), 3); }
  const p = (t * .11) % 1, bx = -400 + p * (W + 800);
  const g = ctx.createLinearGradient(bx - 260, 0, bx + 260, 0);
  g.addColorStop(0, 'rgba(255,194,26,0)'); g.addColorStop(.5, 'rgba(255,194,26,.05)'); g.addColorStop(1, 'rgba(255,194,26,0)');
  ctx.fillStyle = g; ctx.fillRect(bx - 260, 0, 520, H);
}

// ---------- HUD ----------
function bug(t) {
  const B = TF.bug || {};
  const k = eo(seg(t, HITS.sting + 2.15, HITS.sting + 2.4)); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; const x = 96, y = 52;
  ctx.fillStyle = C.honey; ctx.fillRect(x, y, 96, 46); text(B.name || 'AI 日报', x + 8, y + 34, `900 26px ${F.zh9}`, C.bg);
  ctx.fillStyle = 'rgba(14,14,12,.66)'; ctx.fillRect(x + 96, y, 330, 46);
  text(B.topic || '今日 12 件', x + 112, y + 33, `900 25px ${F.zh9}`, C.ink);
  text(B.en || 'DAILY WIRE', x + 272, y + 32, `800 16px ${F.n8}`, C.honey);
  ctx.restore();
  TX.push({ id: 'bug', text: B.topic || '今日 12 件', x0: x + 96, y0: y, x1: x + 428, y1: y + 46 });
}
function sourceTag(t, t0, label = '来源 AIHOT 日报 · 2026.11.12') {
  const k = eo(seg(t, t0, t0 + .2)); if (k <= 0) return;
  ctx.save(); ctx.globalAlpha = k; const x = 96 - (1 - k) * 40, y = 110;
  const w1 = tw('来源', `900 21px ${F.zh9}`) + 18, w2 = tw(label, `500 20px ${F.n5}`) + 20;
  ctx.fillStyle = C.ink; ctx.fillRect(x, y, w1, 34); text('来源', x + 9, y + 25, `900 21px ${F.zh9}`, C.bg);
  ctx.fillStyle = 'rgba(14,14,12,.84)'; ctx.fillRect(x + w1, y, w2, 34); text(label, x + w1 + 10, y + 24, `500 20px ${F.n5}`, C.ink);
  ctx.restore();
  TX.push({ id: 'src', text: label, x0: x, y0: y, x1: x + w1 + w2, y1: y + 34 });
}

// ---------- caption card ----------
function capCard(c, t) {
  if (t < c.t0 || t >= c.t1) return;
  const size = CAP.zh, parts = c.zh.split('|'), y = CAP.zhY; let cx = CAP.x;
  parts.forEach((p, i) => {
    const t0 = c.t0 + .04 + i * .12, k = seg(t, t0, t0 + .13);
    if (t < t0) { cx += chunkW(p, size) + size * .14; return; }
    const sc = lerp(1.3, 1, back(k, 1.6));
    ctx.save(); ctx.translate(cx, y); ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 3);
    let x = 0;
    for (const q of p.split(/(\{[^}]+\})/).filter(Boolean)) {
      const hot = q[0] === '{', s = hot ? q.slice(1, -1) : q, f = `900 ${size}px ${F.zh9}`, w = tw(s, f);
      if (hot) { const wk = eo(seg(t, t0 + .05, t0 + .17)); ctx.fillStyle = C.honey; ctx.fillRect(x - 12, -size * .9, (w + 24) * wk, size * 1.1); }
      else { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 4; }
      text(s, x, 0, f, hot ? C.bg : C.ink); ctx.shadowColor = 'transparent'; x += w + (hot ? 24 : 0);
    }
    ctx.restore(); cx += chunkW(p, size) + size * .14;
  });
  const ke = eo(seg(t, c.t0 + .1, c.t0 + .28));
  ctx.save(); ctx.globalAlpha = ke; ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 12;
  text(c.en, CAP.x, CAP.enY + (1 - ke) * 10, `500 ${CAP.en}px ${F.n5}`, C.ink); ctx.restore();
  TX.push({ id: 'cap' + c.t0, text: c.zh.replace(/[|{}]/g, ''), x0: CAP.x, y0: CAP.zhY - 90, x1: CAP.x + 1500, y1: CAP.zhY + 20 });
}
function chunkW(p, size) { let w = 0; for (const q of p.split(/(\{[^}]+\})/).filter(Boolean)) { const hot = q[0] === '{'; w += tw(hot ? q.slice(1, -1) : q, `900 ${size}px ${F.zh9}`) + (hot ? 24 : 0); } return w; }

// ---------- shots ----------
function chAt(t) { let c = CH[0]; for (const x of CH) if (t >= x.a) c = x; return c; }
// the picture is re-framed on the 5th and 9th caption of a long chapter: a cut without a new scene
function reframe(ch) {
  const cs = CAPS.filter(c => c.t0 >= ch.a && c.t0 < ch.b).map(c => c.t0);
  const B = [ch.a, cs[4], cs[8], ch.b].filter((v, i, a) => v != null && v > ch.a - .01);
  return B.sort((x, y) => x - y);
}
function frameAt(t, B) {
  let i = 0; for (let k = 0; k < B.length; k++) if (t >= B[k]) i = k;
  const z = [1.0, 1.035, 1.02, 1.05][i % 4], dx = [0, -22, 14, -8][i % 4], dy = [0, -10, 6, -4][i % 4];
  return { z, dx, dy, t0: B[i], i };
}
function capsIn(ch) { return CAPS.filter(c => c.t0 >= ch.a - .05 && c.t0 < ch.b); }

function intro(t) {
  const I = TF.intro || {};
  wall(t);
  if (t < HITS.sting) {                     // hook: the film's biggest number lands on frame 4
    const k = seg(t, .13, .26), roll = Math.round((I.number || 12) * eo(seg(t, .13, .58)));
    if (t > .13) {
      ctx.save(); ctx.translate(120, 700); const sc = lerp(1.45, 1, back(k, 1.4)); ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 3);
      const cw = tw('0', `800 300px ${F.n8}`);
      ctx.fillStyle = C.honey; ctx.fillRect(-26, -268, cw * 2 + 56, 344);
      num(String(roll).padStart(2, ' '), cw * 2, 10, 300, C.bg, 'right');
      ctx.restore();
      const kb = seg(t, .42, .55);
      if (t > .42) { ctx.save(); ctx.translate(120 + cw * 2 + 130, 700); ctx.scale(lerp(1.3, 1, back(kb, 1.6)), lerp(1.3, 1, back(kb, 1.6))); ctx.globalAlpha = clamp(kb * 3); text(I.label || '件大事', 0, 0, `900 130px ${F.zh9}`, C.ink); ctx.restore(); }
      TX.push({ id: 'hook', text: (I.number || 12) + (I.label || '件大事'), x0: 100, y0: 400, x1: 900, y1: 760 });
    }
    const ke = eo(seg(t, .28, .5)); ctx.save(); ctx.globalAlpha = ke;
    text(I.dateline || '2026.11.12 · 北京时间', 120, 830, `500 34px ${F.n5}`, C.dim); ctx.restore();
  } else if (t < HITS.sting + 2.4) {        // title sting: yellow ruled page wipes in
    const kin = eo(seg(t, HITS.sting, HITS.sting + .22)), off = eio(seg(t, HITS.sting + 2.15, HITS.sting + 2.4));
    if (off > 0) wall(t);
    ctx.save(); ctx.translate(-off * 2000, 0);
    const PW = 1010;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW * kin, H); ctx.clip();
    ctx.fillStyle = C.honey; ctx.fillRect(0, 0, PW, H);
    ctx.strokeStyle = 'rgba(14,14,12,.13)'; ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) { const y = 120 + i * 54, kl = eo(seg(t, HITS.sting + .1 + i * .02, HITS.sting + .4 + i * .02)); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW * kl, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(200,40,30,.5)'; [78, 86].forEach(x => { const kl = eo(seg(t, HITS.sting + .15, HITS.sting + .55)); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H * kl); ctx.stroke(); });
    const kt = seg(t, HITS.sting + .2, HITS.sting + .36);
    if (t > HITS.sting + .2) {
      const TL2 = I.title || ['模型在变便宜', '账单在变贵'];
      ctx.save(); ctx.translate(124, TL2.length > 1 ? 470 : 530); const sc = lerp(1.35, 1, back(kt, 1.5)); ctx.scale(sc, sc); ctx.globalAlpha = clamp(kt * 3);
      TL2.forEach((l, i) => text(l, 0, i * 140, `900 116px ${F.zh9}`, C.bg));
      ctx.restore();
      TX.push({ id: 'title', text: TL2.join(''), x0: 120, y0: 320, x1: 1000, y1: 640 });
    }
    const k2 = eo(seg(t, HITS.sting + .5, HITS.sting + .7)); ctx.save(); ctx.globalAlpha = k2;
    text(I.title_en || 'THE DAILY WIRE', 128, 700, `800 44px ${F.n8}`, C.bg);
    ctx.fillStyle = C.bg; const wl = tw(I.date_line || '2026.11.12 · 今日 AI 日报', `800 26px ${F.zh9}`) + 40;
    ctx.fillRect(128, 748, wl, 52); ctx.fillStyle = C.loss; ctx.beginPath(); ctx.arc(150, 774, 7, 0, 7); ctx.fill();
    text(I.date_line || '2026.11.12 · 今日 AI 日报', 168, 783, `800 26px ${F.zh9}`, C.honey); ctx.restore();
    ctx.restore(); ctx.restore();
  } else {
    // opening narration over the wall
    ctx.save(); ctx.translate(120, 430); ctx.globalAlpha = .9;
    text(I.open_label || '今日 AI 日报', 0, 0, `900 64px ${F.zh9}`, C.honey);
    text(I.open_sub || 'THE DAILY WIRE · 12 STORIES', 4, 62, `800 26px ${F.n8}`, C.dim);
    ctx.restore();
    ctx.strokeStyle = 'rgba(247,245,239,.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(120, 530); ctx.lineTo(120 + 520 * eo(seg(t, HITS.sting + 2.4, HITS.sting + 3.0)), 530); ctx.stroke();
  }
  if (t >= HITS.sting) shade(430, .6);
}

function card(t, ch) {
  ledger(t, ch.a);
  const caps = capsIn(ch);
  ctx.save(); camPush(t, ch.a, ch.b, 1.03, 1250, 470);
  text(ch.title, 150, 250, `900 76px ${F.zh9}`, C.ink);
  text(ch.kicker, 152, 304, `500 25px ${F.n5}`, C.grey);
  TX.push({ id: 'title' + ch.id, text: ch.title, x0: 140, y0: 170, x1: 700, y1: 270 });
  const rows = ch.rows || [];
  rows.forEach((r, i) => {
    const t0 = ch.a + 1.0 + i * 1.8;
    const y = 520 + i * 150;
    const k = eo(seg(t, t0, t0 + .25)); if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k * 1.6); ctx.translate(-(1 - k) * 90, 0);
    if (r.k === 'num') {
      const kr = eo(seg(t, t0 + .1, t0 + .75)), v = Math.round(r.v * kr);
      text(r.label, 150, y - 78, `500 30px ${F.zh5}`, C.grey);
      const wn = num(fmt(v), 148, y + 10, 84, C.honey);
      text(r.unit, 152 + wn, y - 4, `900 34px ${F.zh9}`, C.ink);
      TX.push({ id: 'r' + ch.id + i, text: r.label + fmt(r.v) + r.unit, x0: 140, y0: y - 90, x1: 140 + 520, y1: y + 60 });
    } else {
      text(r.label, 150, y - 62, `500 26px ${F.n5}`, C.grey);
      text(r.value, 148, y + 10, `900 50px ${F.zh9}`, C.ink);
      if (r.unit) text(r.unit, 150, y + 52, `500 24px ${F.n5}`, C.dim);
      TX.push({ id: 'r' + ch.id + i, text: r.label + r.value, x0: 140, y0: y - 60, x1: 140 + tw(r.value, `900 62px ${F.zh9}`) + 40, y1: y + 60 });
    }
    ctx.restore();
  });
  if (ch.tag) {                              // dateline chip, bottom right of the sheet
    const k = eo(seg(t, ch.a + 1.2, ch.a + 1.5)); if (k > 0) {
      ctx.save(); ctx.globalAlpha = k; const f = `900 35px ${F.zh9}`, w = tw(ch.tag, f) + 48;
      ctx.fillStyle = C.honey; ctx.fillRect(W - 150 - w, 360, w, 70); text(ch.tag, W - 126 - w, 410, f, C.bg); ctx.restore();
      TX.push({ id: 'tag' + ch.id, text: ch.tag, x0: W - 150 - w, y0: 360, x1: W - 150, y1: 430 });
    }
  }
  ctx.restore();
  shade(820, .5);
  sourceTag(t, ch.a + 1.0);
}

function bars(t, ch) {
  ledger(t, ch.a); ctx.save(); camPush(t, ch.a, ch.b, 1.025, 1100, 470);
  text(ch.title, 150, 240, `900 76px ${F.zh9}`, C.ink);
  text(ch.kicker, 152, 294, `500 25px ${F.n5}`, C.grey);
  text(ch.unit, 150, 380, `500 24px ${F.n5}`, C.grey);
  const caps = capsIn(ch), bx = 620, ppx = 980 / ch.max;
  ch.bars.forEach(([lab, v, hot], i) => {
    const t0 = ch.a + 1.0 + i * 1.4;
    const k = eio(seg(t, t0, t0 + (hot ? .8 : .45))), y = 470 + i * 120;
    if (k <= 0) return;
    text(lab, bx - 30, y + 40, `900 ${hot ? 42 : 32}px ${F.zh9}`, hot ? C.honey : C.ink, 'right');
    ctx.fillStyle = hot ? C.honey : '#5E5C55'; ctx.fillRect(bx, y, v * ppx * k, hot ? 60 : 48);
    if (k > .4) num(v.toFixed(1) + '%', bx + v * ppx * k + 20, y + 46, hot ? 48 : 34, hot ? C.honey : C.dim);
    TX.push({ id: 'b' + ch.id + i, text: lab + v + '%', x0: 120, y0: y - 10, x1: bx + v * ppx + 200, y1: y + 70 });
  });
  ctx.restore(); shade(820, .5); sourceTag(t, ch.a + .9);
}

function delta(t, ch) {
  wall(t);
  ctx.save(); ctx.globalAlpha = .45;
  for (let i = 0; i < 26; i++) for (let j = 0; j < 14; j++) {
    const x = 960 + i * 38, y = 120 + j * 62, on = ((i * 7 + j * 13) % 11) < 4;
    ctx.fillStyle = on ? 'rgba(255,194,26,.5)' : 'rgba(247,245,239,.06)'; ctx.beginPath(); ctx.arc(x, y, on ? 3 : 2, 0, 7); ctx.fill();
  }
  ctx.restore();
  text(ch.title, 150, 250, `900 76px ${F.zh9}`, C.ink);
  text(ch.kicker, 152, 304, `500 25px ${F.n5}`, C.grey);
  const tA = ch.a + 1.0, tB = ch.a + 2.6, H0 = 300, base = 780;
  const ka = eio(seg(t, tA, tA + .45)), kb = eio(seg(t, tB, tB + .45));
  const ha = H0 * (ch.v1 / 40) * ka, hb = H0 * (ch.v2 / 40) * kb;
  const A = { x: 420, w: 200 }, B = { x: 960, w: 200 };
  ctx.fillStyle = '#6B6961'; ctx.fillRect(A.x, base - ha, A.w, ha);
  ctx.fillStyle = C.honey; ctx.fillRect(B.x, base - hb, B.w, hb);
  ctx.strokeStyle = 'rgba(247,245,239,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(340, base + 1); ctx.lineTo(1700, base + 1); ctx.stroke();
  if (ka > 0) { num(String(ch.v1) + '%', A.x + A.w / 2, base - ha - 26, 86, C.ink, 'center'); text('第一代', A.x + A.w / 2, base + 56, `900 32px ${F.zh9}`, C.dim, 'center'); }
  if (kb > 0) { num(String(ch.v2) + '%', B.x + B.w / 2, base - hb - 26, 86, C.honey, 'center'); text('AlphaGenome 2', B.x + B.w / 2, base + 56, `900 32px ${F.zh9}`, C.dim, 'center'); }
  const kp = eo(seg(t, ch.a + 4.4, ch.a + 4.7));
  if (kp > 0) { ctx.save(); ctx.globalAlpha = kp; ctx.fillStyle = C.honey; ctx.fillRect(1260, 470, 420, 90); text(ch.sub, 1284, 530, `900 40px ${F.zh9}`, C.bg); ctx.restore(); }
  shade(840, .5); sourceTag(t, ch.a + 1.2);
  TX.push({ id: 'd' + ch.id + 'a', text: ch.v1 + '%', x0: 380, y0: 420, x1: 720, y1: 560 });
  TX.push({ id: 'd' + ch.id + 'b', text: ch.v2 + '%', x0: 920, y0: 420, x1: 1260, y1: 560 });
}

function doc(t, ch) {
  const u = eio(seg(t, ch.a, ch.b)), z = lerp(.98, 1.03, u);
  ctx.fillStyle = '#1F1E1A'; ctx.fillRect(0, 0, W, H);
  const PX = 1240, PY = 350;
  ctx.save(); ctx.translate(1215, 500); ctx.rotate(-.012); ctx.scale(z, z); ctx.translate(-PX / 2, -PY / 2);
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#FAF8F2'; ctx.fillRect(0, 0, PX, PY); ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(20,20,16,.82)';
  ch.lines.forEach((l, i) => text(l, 64, 72 + i * 54, `${i === 0 ? 900 : 500} ${i === 0 ? 30 : 23}px ${F.n5}`, 'rgba(20,20,16,.84)'));
  // highlighter sweep over the two money lines
  const caps = capsIn(ch);
  const hl = [[ch.a + 1.2, 1], [ch.a + 3.0, 3]];
  hl.forEach(([t0, li]) => {
    const k = eo(seg(t, t0, t0 + .42)); if (k <= 0) return;
    const f = `${500} 23px ${F.n5}`, w = tw(ch.lines[li], f) + 16;
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,200,30,.9)';
    ctx.fillRect(56, 72 + li * 54 - 26, w * k, 32); ctx.globalCompositeOperation = 'source-over';
  });
  ctx.restore();
  const v = ctx.createRadialGradient(W * .62, H * .44, 300, W * .62, H * .44, 1100); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // the two numbers fly out of the paper as honey blocks
  [['472', '微软下限 · 亿美元'], ['1213', '谷歌承诺 · 亿美元']].forEach(([n, lab], i) => {
    const t0 = Math.max(ch.a + 1.4 + i * 3.4, caps[i + 2] ? caps[i + 2].t0 : ch.a + 9 + i * 4);
    const k = seg(t, t0, t0 + .16); if (k <= 0) return;
    const y = 560 + i * 210;
    ctx.save(); ctx.translate(250, y); const sc = lerp(1.35, 1, back(k, 1.5)); ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 3);
    ctx.fillStyle = C.honey; ctx.fillRect(-20, -96, 360, 128);
    num(n, 10, 0, 92, C.bg);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = eo(seg(t, t0 + .1, t0 + .3)); text(lab, 250, y + 62, `500 24px ${F.n5}`, C.dim); ctx.restore();
    TX.push({ id: 'doc' + ch.id + i, text: n + '亿' + lab, x0: 220, y0: y - 120, x1: 700, y1: y + 60 });
  });
  shade(820, .5); sourceTag(t, ch.a + 1.0, '来源 Anthropic · Form S-1 修订 · 2026.11.12');
}

function split(t, ch) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  wall(t);
  const k = eo(seg(t, ch.a - .1, ch.a + .2)), hw = 950 * k;
  ctx.save(); ctx.globalAlpha = .9;
  ctx.fillStyle = ch.left.col === 'loss' ? 'rgba(255,74,61,.10)' : 'rgba(255,194,26,.08)'; ctx.fillRect(0, 0, hw, H);
  ctx.fillStyle = 'rgba(247,245,239,.03)'; ctx.fillRect(968, 0, hw, H);
  ctx.restore();
  ctx.fillStyle = C.honey; ctx.fillRect(958, 0, 4, H * eo(seg(t, ch.a - .1, ch.a + .25)));
  const caps = capsIn(ch);
  [[120, ch.left, 0], [1020, ch.right, 1]].forEach(([x, o, i]) => {
    const t0 = ch.a + 1.0 + i * 1.3;
    const kk = eo(seg(t, t0, t0 + .25)); if (kk <= 0) return;
    const col = o.col === 'loss' ? C.loss : C.honey;
    ctx.save(); ctx.globalAlpha = kk;
    const wl = tw(o.lab, `900 52px ${F.zh9}`) + 34; ctx.fillStyle = col; ctx.fillRect(x, 200, wl, 72); text(o.lab, x + 17, 256, `900 52px ${F.zh9}`, C.bg);
    const kr = eo(seg(t, t0 + .2, t0 + 1.8)), v = o.v * kr;
    const s = o.v >= 1000 ? fmt(v) : (o.v % 1 ? v.toFixed(1) : fmt(v));
    const wn = num(s, x, 400, 104, kr >= 1 ? col : C.ink);
    text(o.unit, x + wn + 14, 392, `500 26px ${F.n5}`, C.ink);
    ctx.restore();
    TX.push({ id: 's' + ch.id + i, text: o.lab + s + o.unit, x0: x, y0: 190, x1: x + 620, y1: 420 });
  });
  const kc = eo(seg(t, ch.a + 3.8, ch.a + 4.05));
  if (kc > 0) {
    ctx.save(); ctx.globalAlpha = kc; const lab = ch.note, w = tw(lab, `900 26px ${F.zh9}`) + 40;
    ctx.fillStyle = C.ink; ctx.fillRect(W / 2 - w / 2, 70, w, 50); text(lab, W / 2, 105, `900 26px ${F.zh9}`, C.bg, 'center'); ctx.restore();
    TX.push({ id: 'sn' + ch.id, text: lab, x0: W / 2 - w / 2, y0: 70, x1: W / 2 + w / 2, y1: 120 });
  }
  shade(560, .8); sourceTag(t, ch.a + .9);
}

function grid(t, ch) {
  ledger(t, ch.a);
  const PW = 560, G = 24, xs = [150, 150 + PW + G, 150 + 2 * (PW + G)];
  const caps = capsIn(ch);
  ch.panels.forEach(([lab, en], i) => {
    const t0 = ch.a + 1.0 + i * 1.8;
    const k = eo(seg(t, t0, t0 + .3)), y = (1 - k) * 240, x = xs[i], on = t >= t0 + .1;
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k * 1.4); ctx.translate(0, y);
    ctx.fillStyle = 'rgba(247,245,239,.05)'; ctx.fillRect(x, 250, PW, 520);
    if (on) { ctx.strokeStyle = C.honey; ctx.lineWidth = 6; ctx.strokeRect(x + 3, 253, PW - 6, 514); }
    ctx.fillStyle = on ? C.honey : 'rgba(14,14,12,.7)'; ctx.fillRect(x + 34, 690, tw(lab, `900 52px ${F.zh9}`) + 34, 70);
    text(lab, x + 51, 742, `900 52px ${F.zh9}`, on ? C.bg : C.ink);
    text(en, x + 36, 800, `500 24px ${F.n5}`, C.dim);
    num(String(i + 1), x + 34, 320, 34, C.honey);
    // glyphs: a stack of heads / a knot
    ctx.strokeStyle = on ? C.honey : 'rgba(247,245,239,.35)'; ctx.lineWidth = 4;
    if (i === 0) { ctx.beginPath(); ctx.arc(x + PW / 2, 450, 56, 0, 7); ctx.stroke(); for (let d = 0; d < 4; d++) { const a = d * Math.PI / 2 - Math.PI / 4; ctx.beginPath(); ctx.arc(x + PW / 2 + Math.cos(a) * 120, 450 + Math.sin(a) * 120, 34, 0, 7); ctx.stroke(); } }
    if (i === 1) { for (let d = 0; d < 5; d++) { ctx.beginPath(); ctx.arc(x + 170 + (d % 3) * 110, 400 + Math.floor(d / 3) * 100, 32, 0, 7); ctx.stroke(); } }
    if (i === 2) { ctx.beginPath(); ctx.moveTo(x + 150, 400); ctx.lineTo(x + PW - 150, 400); ctx.moveTo(x + 150, 400); ctx.lineTo(x + 300, 520); ctx.moveTo(x + PW - 150, 400); ctx.lineTo(x + PW - 300, 520); ctx.stroke(); ctx.strokeStyle = C.loss; ctx.beginPath(); ctx.moveTo(x + 280, 520); ctx.lineTo(x + PW - 280, 520); ctx.stroke(); }
    ctx.restore();
    TX.push({ id: 'g' + ch.id + i, text: lab, x0: x, y0: 640, x1: x + PW, y1: 760 });
  });
  shade(820, .5); sourceTag(t, ch.a + 1.0);
}

function cost(t, ch) {
  ledger(t, ch.a); ctx.save(); camPush(t, ch.a, ch.b, 1.02, 1000, 500);
  text(ch.title, 150, 250, `900 76px ${F.zh9}`, C.ink);
  text(ch.kicker, 152, 304, `500 25px ${F.n5}`, C.grey);
  const caps = capsIn(ch), bx = 560;
  ch.rows.forEach(([lab, cheap], i) => {
    const t0 = ch.a + 1.0 + i * 1.6;
    const k = eio(seg(t, t0, t0 + .5)), y = 470 + i * 140;
    if (k <= 0) return;
    text(lab, bx - 40, y + 42, `900 48px ${F.zh9}`, cheap ? C.honey : C.ink, 'right');
    const wFull = cheap ? 300 : 900;
    ctx.fillStyle = cheap ? C.honey : '#5E5C55'; ctx.fillRect(bx, y, wFull * k, 66);
    if (cheap) { const kb = eo(seg(t, t0 + .3, t0 + .6)); ctx.fillStyle = C.honey; ctx.fillRect(bx + 330, y + 18, 190 * kb, 32); text('最低', bx + 350, y + 44, `900 30px ${F.zh9}`, C.bg); }
    TX.push({ id: 'c' + ch.id + i, text: lab + (cheap ? '最低' : ''), x0: 120, y0: y - 10, x1: bx + 620, y1: y + 80 });
  });
  const kn = eo(seg(t, ch.a + 6.0, ch.a + 6.4));
  if (kn > 0) { ctx.save(); ctx.globalAlpha = kn; text(ch.note, 150, 940, `500 28px ${F.n5}`, C.dim); ctx.restore(); }
  ctx.restore(); shade(820, .5); sourceTag(t, ch.a + 1.0);
}

function quote(t, ch) {
  wall(t);
  const k = eo(seg(t, ch.a + .2, ch.a + .6));
  ctx.save(); ctx.globalAlpha = k * .9; text('“', 120, 470, `900 300px ${F.n8}`, C.honey); ctx.restore();
  const kq = seg(t, ch.a + .3, ch.a + .5);
  if (t > ch.a + .3) {
    ctx.save(); ctx.translate(210, 560); const sc = lerp(1.2, 1, back(kq, 1.5)); ctx.scale(sc, sc); ctx.globalAlpha = clamp(kq * 3);
    text(ch.quote, 0, 0, `900 92px ${F.zh9}`, C.ink); ctx.restore();
    TX.push({ id: 'q' + ch.id, text: ch.quote, x0: 200, y0: 460, x1: 1500, y1: 590 });
  }
  const caps = capsIn(ch);
  const kb = eo(seg(t, ch.a + 3.4, ch.a + 3.7));
  if (kb > 0) { ctx.save(); ctx.globalAlpha = kb; text('—— ' + ch.by, 214, 660, `500 34px ${F.zh5}`, C.dim); text(ch.sub, 214, 716, `500 30px ${F.n5}`, C.honey); ctx.restore(); }
  shade(600, .55); sourceTag(t, ch.a + .8);
}

function quick(t, ch) {
  ledger(t, ch.a);
  const caps = capsIn(ch);
  text(ch.title, 150, 250, `900 76px ${F.zh9}`, C.ink);
  text(ch.kicker, 152, 304, `500 25px ${F.n5}`, C.grey);
  ch.rows.forEach((r, i) => {
    const t0 = ch.a + 1.2 + i * 1.9;
    const k = eo(seg(t, t0, t0 + .28)), y = 430 + i * 100;
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k * 1.5); ctx.translate((1 - k) * -80, 0);
    ctx.fillStyle = 'rgba(247,245,239,.06)'; ctx.fillRect(150, y - 56, 1620, 76);
    ctx.fillStyle = i === 4 ? C.honey : C.ink; ctx.fillRect(150, y - 56, 8, 76);
    num(String(i + 1).padStart(2, '0'), 190, y, 40, i === 4 ? C.honey : C.grey);
    text(r, 290, y, `900 38px ${F.zh9}`, i === 4 ? C.honey : C.ink);
    ctx.restore();
    TX.push({ id: 'qk' + ch.id + i, text: r, x0: 280, y0: y - 60, x1: 1750, y1: y + 20 });
  });
  shade(820, .55); sourceTag(t, ch.a + 1.0);
}

function verdict(t, ch) {
  wall(t);
  shade(420, .55);
  text(TF.intro && TF.intro.outro ? TF.intro.outro : 'THAT’S THE DAILY WIRE', 120, 300, `800 30px ${F.n8}`, C.grey);
  const t0 = HITS.verdict + .1;
  ch.lines.forEach((l, i) => {
    const k = seg(t, t0 + i * .9, t0 + i * .9 + .16); if (k <= 0) return;
    ctx.save(); ctx.translate(120, 520 + i * 150); const sc = lerp(1.3, 1, back(k, 1.5)); ctx.scale(sc, sc); ctx.globalAlpha = clamp(k * 3);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 22; text(l, 0, 0, `900 112px ${F.zh9}`, i === 0 ? C.ink : C.honey); ctx.restore();
    TX.push({ id: 'v' + i, text: l, x0: 120, y0: 400 + i * 150, x1: 1200, y1: 560 + i * 150 });
  });
  const ke = eo(seg(t, DUR - 3.4, DUR - 2.6));
  if (ke > 0) {
    ctx.save(); ctx.globalAlpha = ke;
    text(TF.credits || '旁白 MiniMax TTS · 画面由代码绘制', 120, 960, `500 24px ${F.n5}`, C.dim);
    ctx.restore();
  }
}

// ---------- main ----------
let TX = [];
function draw(t) {
  TX = []; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none';
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const ch = chAt(t);
  const B = ch.kind === 'intro' ? [ch.a] : reframe(ch);
  const FR = frameAt(t, B);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(FR.z, FR.z); ctx.translate(-W / 2 + FR.dx, -H / 2 + FR.dy);
  if (ch.kind === 'intro') intro(t);
  else if (ch.kind === 'card') card(t, ch);
  else if (ch.kind === 'bars') bars(t, ch);
  else if (ch.kind === 'delta') delta(t, ch);
  else if (ch.kind === 'doc') doc(t, ch);
  else if (ch.kind === 'split') split(t, ch);
  else if (ch.kind === 'grid') grid(t, ch);
  else if (ch.kind === 'cost') cost(t, ch);
  else if (ch.kind === 'quote') quote(t, ch);
  else if (ch.kind === 'quick') quick(t, ch);
  else if (ch.kind === 'verdict') verdict(t, ch);
  ctx.restore();
  if (FR.i > 0) { const k = seg(t, FR.t0, FR.t0 + .05); if (k < 1) { ctx.fillStyle = `rgba(255,255,255,${(1 - k) * .12})`; ctx.fillRect(0, 0, W, H); } }
  bug(t);
  for (const c of CAPS) capCard(c, t);
}

window.DUR = 60;
async function render(t) { draw(t); }
window.render = render;
window.TEXTS = () => TX;

(async () => {
  await Promise.all([[900, 'SC9'], [500, 'SC5'], [800, 'IT8'], [500, 'IT5']].map(([w, f]) => document.fonts.load(`${w} 40px ${f}`)));
  await document.fonts.load(`italic 600 40px IT6I`);
  TF = await (await fetch('timeline.json')).json();
  DUR = TF.dur; CH = TF.chapters; CAPS = TF.caps; VO = TF.vo; HITS = TF.hits;
  if (TF.intro && TF.intro.ghost) GHOST = TF.intro.ghost;
  window.DUR = DUR;
  draw(0); window.READY = true;
})();
