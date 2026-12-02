// text.js — Chinese text for a paper page: rasterised once at print resolution in the round childlike 娃娃体 (Wawati SC),
// with 圆体 / 楷体 / 苹方 as fallbacks, then glued onto a print upright with blit().
import { printScale } from 'papercraft/lib/paperkit-3d.js';

export const FONT = '"Wawati SC","Yuanti SC","Kaiti SC","PingFang SC","Hiragino Sans GB","Noto Sans SC",sans-serif';

/** A block of text: one string per line. Returns { canvas, w, h } in shape units. */
export function textBlock({ lines, size = 1.05, lineH = 1.42, color = '#3a2616', weight = '' }) {
  const k = 46 * printScale(), c = document.createElement('canvas'), g = c.getContext('2d');
  const font = `${weight} ${size * k}px ${FONT}`.trim();
  g.font = font; g.textBaseline = 'alphabetic';
  let w = 0; for (const l of lines) w = Math.max(w, g.measureText(l).width);
  c.width = Math.ceil(w + k * 0.3); c.height = Math.ceil(((lines.length - 1) * lineH + size * 1.25) * k);
  g.font = font; g.fillStyle = color; g.textBaseline = 'alphabetic';
  lines.forEach((l, i) => g.fillText(l, k * 0.12, size * k * 1.02 + i * lineH * k));
  return { canvas: c, w: c.width / k, h: c.height / k };
}
/** Draw a raster upright on a print: (x, y) = its top-left corner in shape units (y up). */
export function blit(g, img, x, y, { w = img.w, h = img.h } = {}) {
  g.save(); g.translate(x, y); g.scale(1, -1); g.drawImage(img.canvas, 0, 0, w, h); g.restore();
}
