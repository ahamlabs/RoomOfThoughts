// Procedural surfaces. Nothing is downloaded.
import * as THREE from 'three';
import { rng } from './ink.js';

export const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
export const tex = (c, { rep, srgb = true, aniso = 8 } = {}) => {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
};
const perm = new Uint8Array(512); { const r = rng(5); for (let i = 0; i < 512; i++) perm[i] = i < 256 ? r() * 256 : perm[i - 256]; }
const L = (a, b, t) => a + (b - a) * t;
export function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => perm[perm[(X + i) & 255] + ((Y + j) & 255)] / 255;
  return L(L(h(0, 0), h(1, 0), a), L(h(0, 1), h(1, 1), a), b);
}
const pixels = (w, h, f) => cv(w, h, x => {
  const d = x.createImageData(w, h), o = d.data;
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) { const c = f(k, j); o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = 255; }
  x.putImageData(d, 0, 0);
});

// Grain runs along x. Returns colour and relief from the same field so highlights follow the grain.
export function wood(dark, light, planks = 4, size = 1024) {
  const rel = new Float32Array(size * size);
  const map = pixels(size, size, (x, y) => {
    const pl = Math.floor(y / size * planks), fy = (y / size * planks) % 1, ox = pl * 371.3, oy = pl * 97.7;
    const warp = noise((x + ox) * .0035, (y + oy) * .011) * 9 + noise((x + ox) * .012, (y + oy) * .03) * 1.6;
    const ring = .5 + .5 * Math.sin((y * .045 + warp) * 3.1);
    const pore = noise((x + ox) * .03, (y + oy) * .9), fine = noise((x + ox) * .008, (y + oy) * .42);
    let t = ring * .42 + fine * .4 + noise((x + ox) * .002, pl * 7) * .3 - (pore > .74 ? (pore - .74) * 1.7 : 0);
    const seam = Math.min(fy, 1 - fy) * size / planks; if (seam < 2.2) t -= .5;
    rel[y * size + x] = t;
    return [0, 1, 2].map(i => L(dark[i], light[i], Math.max(0, Math.min(1, t))));
  });
  const relief = pixels(size, size, (x, y) => { const v = 90 + rel[y * size + x] * 120; return [v, v, v]; });
  return { map, relief };
}
export const plaster = rgb => pixels(512, 512, (x, y) => {
  const n = noise(x * .012, y * .012) * .5 + noise(x * .05, y * .05) * .3 + noise(x * .4, y * .4) * .2, stripe = Math.floor(x / 32) & 1 ? .93 : 1, k = (.72 + n * .45) * stripe;
  return rgb.map(v => v * k);
});
export const leather = rgb => pixels(512, 512, (x, y) => { const n = Math.abs(noise(x * .11, y * .11) - .5) * 2, m = noise(x * .02, y * .02), k = .62 + n * .35 + m * .25; return rgb.map(v => v * k); });
export const crinkle = () => pixels(256, 256, (x, y) => { const v = 90 + noise(x * .35, y * .35) * 110 + noise(x * .8, y * .8) * 50; return [v, v, v]; });

export function skyline(kind) {                    // alpha = land, rgb = its own light
  return cv(1024, 512, (x, w, h) => {
    const r = rng(kind.length * 11);
    if (kind === 'hills') {
      for (let l = 0; l < 3; l++) { x.fillStyle = ['#1c2733', '#141d26', '#0b1117'][l]; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, h * (.62 + l * .09) - noise(i * .006 + l * 40, l) * 90 - (l === 2 ? noise(i * .12, 3) * 26 : 0)); x.lineTo(w, h); x.fill(); }
      x.fillStyle = '#ffc877'; for (const [a, b] of [[240, 432], [252, 436], [702, 408]]) x.fillRect(a, b, 5, 6);
    } else if (kind === 'sea') {
      const g = x.createLinearGradient(0, h * .66, 0, h); g.addColorStop(0, '#22384a'); g.addColorStop(1, '#0a141d'); x.fillStyle = g; x.fillRect(0, h * .66, w, h);
      for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(190,210,225,${r() * .22})`; x.fillRect(r() * w, h * .67 + r() * r() * h * .33, 8 + r() * 40, 1.5); }
      x.fillStyle = '#0a1017'; x.beginPath(); x.moveTo(780, h * .67); x.lineTo(1024, h * .6); x.lineTo(1024, h * .7); x.fill(); x.fillRect(872, h * .47, 12, 80); x.fillStyle = '#ffe2a0'; x.fillRect(872, h * .47, 12, 10);
    } else {
      for (let l = 0; l < 3; l++) for (let X = -20; X < w;) {
        const bw = 34 + r() * 74, bh = (190 - l * 42) * (.45 + r() * .75), y = h - bh - 60 + l * 26;
        x.fillStyle = ['#1b2430', '#121922', '#0a0e14'][l]; x.fillRect(X, y, bw, h - y); if (r() < .4) x.fillRect(X + bw * .3, y - 16, 9, 18); if (r() < .3) { x.beginPath(); x.moveTo(X, y); x.lineTo(X + bw / 2, y - 24); x.lineTo(X + bw, y); x.fill(); }
        for (let a = X + 7; a < X + bw - 8; a += 12) for (let b = y + 10; b < h; b += 17) if (r() < .17) { x.fillStyle = ['#ffcf85', '#f2b25c', '#ffe3b0', '#9fc0d8'][Math.floor(r() * 3.3)]; x.globalAlpha = .4 + r() * .6; x.fillRect(a, b, 5, 8); x.globalAlpha = 1; }
        X += bw + r() * 8;
      }
    }
  });
}
export const curtainWeave = rgb => pixels(256, 256, (x, y) => { const k = .8 + ((x ^ y) & 1) * .06 + noise(x * .3, y * .04) * .25; return rgb.map(v => v * k); });
export const soft = cv(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
