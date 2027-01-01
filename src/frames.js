// Which file hangs in which frame, and the fading that every picture gets. No 3D here.
export const COUNT = 12;
export const TYPES = ['jpg', 'png', 'webp', 'jpeg', 'avif', 'gif'];
const NAME = /^0*(\d{1,2})\.(jpe?g|png|webp|avif|gif)$/i;
export function hang(list) { const m = new Map(); for (const f of list) { const k = NAME.exec(f), n = k && +k[1]; if (n >= 1 && n <= COUNT && !m.has(n)) m.set(n, f); } return m; }

// Old print: colours drawn back towards grey, blacks lifted, whites turned to cream, corners a little browner, a trace of paper grain.
export function fade(d, w, h) {
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { let r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; const l = r * .3 + g * .59 + b * .11, s = .56; r = l + (r - l) * s; g = l + (g - l) * s; b = l + (b - l) * s; const dx = x / w - .5, dy = y / h - .5, v = 1 - Math.max(0, (dx * dx + dy * dy) - .16) * .7, n = (((x * 73856093) ^ (y * 19349663)) & 255) / 255 * .022 - .011; d[i] = (.15 + r * .7 + n) * v * 262; d[i + 1] = (.138 + g * .675 + n) * v * 258; d[i + 2] = (.125 + b * .615 + n) * v * 252; }
  return d;
}
