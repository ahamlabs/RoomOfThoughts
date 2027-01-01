// Turns a page's strikes into paper and ink on a canvas.
import { SIZES, HALF, KIND, colW, cells } from './engine.js';

export const INKS = {
  black:    { name: 'Black',       rgb: [24, 22, 24] },
  faded:    { name: 'Faded black', rgb: [84, 78, 76] },
  navy:     { name: 'Navy',        rgb: [24, 36, 92] },
  green:    { name: 'Dark green',  rgb: [18, 66, 44] },
  burgundy: { name: 'Burgundy',    rgb: [112, 20, 38] },
};
export const PAPERS = {
  white:     { name: 'Classic white',   rgb: [243, 240, 232], fibre: 5,  edge: .05 },
  cream:     { name: 'Cream stationery', rgb: [240, 228, 200], fibre: 5, edge: .06 },
  aged:      { name: 'Aged manuscript', rgb: [222, 198, 154], fibre: 10, edge: .32, stain: 7 },
  newsprint: { name: 'Yellowed news',   rgb: [214, 201, 166], fibre: 17, edge: .2, stain: 2 },
  legal:     { name: 'Legal ruled',     rgb: [240, 230, 160], fibre: 4,  edge: .04, ruled: true },
  recycled:  { name: 'Rough recycled',  rgb: [204, 196, 180], fibre: 26, edge: .08, flecks: 900 },
  laid:      { name: 'Laid letter',     rgb: [232, 232, 226], fibre: 5,  edge: .05, laid: true },
};
export const FACES = {
  machine: { name: "The machine's own" },
  elite:   { name: 'Special Elite', css: '"Special Elite"', fit: 1.0 },
  courier: { name: 'Courier Prime', css: '"Courier Prime"', fit: 1.0 },
  cutive:  { name: 'Cutive Mono',   css: '"Cutive Mono"', fit: 1.02 },
  plain:   { name: 'Anonymous Pro', css: '"Anonymous Pro"', fit: 1.08 },
};
export const fontList = Object.values(FACES).filter(f => f.css).map(f => `40px ${f.css}`);

export const rng = seed => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

const tiles = {};
function fibreTile(amount) {
  if (tiles[amount]) return tiles[amount];
  const c = canvas(384, 384), x = c.getContext('2d'), d = x.createImageData(384, 384), r = rng(amount + 3);
  for (let i = 0; i < d.data.length; i += 4) { const v = r() < .5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = r() * amount; }
  x.putImageData(d, 0, 0); x.lineWidth = 1;
  for (let i = 0; i < amount * 26; i++) {
    const a = r() * 6.3, X = r() * 384, Y = r() * 384, l = 4 + r() * 14;
    x.strokeStyle = r() < .5 ? `rgba(70,50,20,${amount / 260})` : `rgba(255,255,250,${amount / 160})`;
    x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * l, Y + Math.sin(a) * l, X + Math.cos(a + .6) * l * 1.6, Y + Math.sin(a + .6) * l * 1.6); x.stroke();
  }
  return tiles[amount] = c;
}
let grit;                                         // broken-up ink texture
function gritTile() {
  if (grit) return grit;
  grit = canvas(256, 256); const x = grit.getContext('2d'), r = rng(99);
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(0,0,0,${.15 + r() * .75})`; const s = .5 + r() * r() * 2.6; x.fillRect(r() * 256, r() * 256, s, s); }
  return grit;
}

export function paintPaper(x, p, W, H, worn) {
  const t = PAPERS[p.paper] || PAPERS.white, r = rng(hash(p.id)), rgb = a => `rgba(${t.rgb},${a})`;
  x.fillStyle = rgb(1); x.fillRect(0, 0, W, H);
  if (t.laid) { x.fillStyle = 'rgba(120,120,110,.06)'; for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2); for (let X = 60; X < W; X += 150) x.fillRect(X, 0, 2, H); }
  x.fillStyle = x.createPattern(fibreTile(t.fibre), 'repeat'); x.fillRect(0, 0, W, H);
  for (let i = 0; i < (t.flecks || 0); i++) { x.fillStyle = `rgba(${[[90, 60, 30], [40, 60, 90], [120, 40, 40], [60, 60, 50]][i & 3]},${.1 + r() * .3})`; x.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 2); }
  for (let i = 0; i < (t.stain || 0); i++) {
    const X = r() * W, Y = r() * H, R = 60 + r() * 300, g = x.createRadialGradient(X, Y, 0, X, Y, R);
    g.addColorStop(0, `rgba(120,76,24,${.05 + r() * .08})`); g.addColorStop(.85, 'rgba(120,76,24,.05)'); g.addColorStop(1, 'rgba(120,76,24,0)');
    x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2);
  }
  if (t.ruled) {
    x.fillStyle = 'rgba(70,110,170,.32)'; for (let y = HALF * 7 + 8; y < H; y += HALF * 3) x.fillRect(0, y, W, 2);
    x.fillStyle = 'rgba(190,60,60,.45)'; x.fillRect(colW(p) * 6.4, 0, 2, H); x.fillRect(colW(p) * 6.4 + 6, 0, 2, H);
  }
  if (p.size === 'envelope') {
    x.strokeStyle = 'rgba(90,70,40,.3)'; x.lineWidth = 3; const X = W - 190; x.strokeRect(X, 50, 140, 170);
    x.fillStyle = '#7d2e2a'; x.fillRect(X + 10, 60, 120, 150); x.strokeStyle = 'rgba(255,240,220,.7)'; x.strokeRect(X + 20, 70, 100, 130);
    x.beginPath(); x.moveTo(X + 34, 170); x.quadraticCurveTo(X + 50, 95, X + 108, 92); x.quadraticCurveTo(X + 92, 150, X + 34, 170); x.moveTo(X + 34, 184); x.lineTo(X + 90, 112); x.stroke();
  }
  const e = x.createLinearGradient(0, 0, W, 0), E = `rgba(96,58,20,${t.edge})`;
  e.addColorStop(0, E); e.addColorStop(.07, 'rgba(96,58,20,0)'); e.addColorStop(.93, 'rgba(96,58,20,0)'); e.addColorStop(1, E); x.fillStyle = e; x.fillRect(0, 0, W, H);
  if (worn) for (let i = 0; i < 7; i++) {           // handling creases
    const X = r() * W, Y = r() * H, a = r() * 6.3, l = 120 + r() * 420, bx = X + Math.cos(a) * l, by = Y + Math.sin(a) * l, q = [X + (r() - .5) * 200, Y + (r() - .5) * 200];
    for (const [d, c] of [[0, `rgba(60,40,20,${.05 + r() * .08})`], [2, 'rgba(255,255,255,.22)']]) { x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.moveTo(X + d, Y + d); x.quadraticCurveTo(q[0] + d, q[1] + d, bx + d, by + d); x.stroke(); }
  }
}

const G = 88; let tmp, tx;
export function drawStrike(x, p, s) {
  const face = FACES[s.f || p.face] || FACES.elite;
  const cw = colW(p), X = (s.c + .5) * cw, Y = s.r * HALF, size = cw / .6 * face.fit, r = rng(s.s + 1);
  if (s.k === KIND.TAPE || s.k === KIND.FLUID) {
    const fluid = s.k === KIND.FLUID, t = PAPERS[p.paper].rgb;
    x.save(); x.translate(X, Y - size * .26);
    x.fillStyle = fluid ? 'rgba(252,251,247,.96)' : `rgba(${t.map(v => Math.min(255, v + 9))},.9)`;
    if (fluid) { x.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, q = .9 + r() * .28; x.lineTo(Math.cos(a) * cw * .66 * q, Math.sin(a) * size * .52 * q); } x.fill(); }
    else { x.rotate((r() - .5) * .03); x.fillRect(-cw * .56, -size * .5, cw * 1.12, size * .96); }
    x.restore(); return;
  }
  const rgb = (INKS[s.i] || INKS.black).rgb;
  if (!p.vintage) {
    x.font = `${size}px ${face.css}, "Courier New", monospace`; x.textAlign = 'center'; x.fillStyle = `rgba(${rgb},${(1 - s.w * .7) * .95})`; x.fillText(s.ch, X, Y); return;
  }
  if (!tmp) { tmp = canvas(G, G); tx = tmp.getContext('2d', { willReadFrequently: false }); }
  // Every machine has its own fingerprint: the same letter always sits the same way off true.
  const f = rng(hash((s.m || p.machine) + s.ch)), fx = (f() - .5) * 2.2, fy = (f() - .5) * 3, fr = (f() - .5) * .035, lean = f();
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, G, G);
  tx.translate(G / 2, G * .66); tx.rotate(fr + (r() - .5) * .012);
  tx.font = `${size}px ${face.css}, "Courier New", monospace`; tx.textAlign = 'center'; tx.fillStyle = tx.strokeStyle = `rgb(${rgb})`;
  tx.fillText(s.ch, 0, 0);
  if (s.p > .86) { tx.lineWidth = (s.p - .86) * 7; tx.strokeText(s.ch, 0, 0); }
  if (s.d > .25 && 'aeogbdpqBDOPQR@&4689'.includes(s.ch)) {   // clogged type fills the counters
    tx.globalAlpha = (s.d - .25) * 1.1; const hi = 'bd'.includes(s.ch) ? -.2 : 'e'.includes(s.ch) ? -.36 : /[A-Z4689@&]/.test(s.ch) ? -.42 : -.2;
    tx.beginPath(); tx.arc(0, size * hi, size * .1, 0, 7); tx.fill(); tx.globalAlpha = 1;
  }
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'destination-out';
  tx.globalAlpha = Math.min(.95, .22 + (1 - s.p) * 1.1 + s.w * .7); tx.drawImage(gritTile(), r() * 160, r() * 160, G, G, 0, 0, G, G);
  tx.globalAlpha = 1; const a = lean * 6.283, g = tx.createLinearGradient(G / 2 - Math.cos(a) * 20, G / 2 - Math.sin(a) * 22, G / 2 + Math.cos(a) * 20, G / 2 + Math.sin(a) * 22);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${.12 + (1 - s.p) * .9 + s.w * .25})`); tx.fillStyle = g; tx.fillRect(0, 0, G, G);
  const px = X - G / 2 + fx + (r() - .5) * .8, py = Y - G * .66 + fy + (r() - .5) * .8, ink = Math.max(.1, (1 - s.w) ** 1.25) * (.62 + s.p * .38);
  x.globalAlpha = ink * .16; x.drawImage(tmp, px - 1.2, py + .6); x.drawImage(tmp, px + 1.2, py - .4);
  x.globalAlpha = ink; x.drawImage(tmp, px, py);
  if (s.db) { x.globalAlpha = ink * .35; x.drawImage(tmp, px + 3.4, py - 1); }
  x.globalAlpha = 1;
}

export function paintPage(p, { worn = false, scale = 1, into, clean = false } = {}) {
  const S = SIZES[p.size], W = Math.round(S.w * scale), H = Math.round(S.h * scale), c = into || canvas(W, H);
  c.width = W; c.height = H; const x = c.getContext('2d');
  x.scale(scale, scale); if (clean) { x.fillStyle = '#fff'; x.fillRect(0, 0, S.w, S.h); for (const [k, ch] of cells(p)) if (ch !== '\0') { const [r, c] = k.split(':').map(Number); drawStrike(x, { ...p, vintage: false }, { ch, c, r, k: KIND.INK, w: 0, i: 'black', s: 1, f: 'courier' }); } return c; } paintPaper(x, p, S.w, S.h, worn);
  for (const s of p.strikes) drawStrike(x, p, s);
  return c;
}
