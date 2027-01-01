// The bookshelf and the open book. Both work from the catalogue only; contents are opened when a book is.
import * as THREE from 'three';
import { cv, tex } from './textures.js';
import { rng } from './ink.js';
import { leaf } from './docs.js';
import { SHELF } from './place.js';

export const COVERS = { oxblood: ['Oxblood', '#5a1a1a'], forest: ['Forest', '#1f3b2c'], navy: ['Navy', '#1c2a4a'], tan: ['Tan', '#8a5a30'], black: ['Black', '#1b1a1c'], plum: ['Plum', '#40203c'], ochre: ['Ochre', '#8f6a1e'], slate: ['Slate', '#3b474d'] };
export const BOXES = { free: 'Sheets', letter: 'Letters', manuscript: 'Manuscripts', poem: 'Poems', journal: 'Journal', script: 'Scripts' };
const ROWS = [[3, 1.85], [4, 3.8], [2, -.1]], X0 = -2.58, X1 = 2.58, unit = new THREE.BoxGeometry(1, 1, 1), hash = s => { let h = 9; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };

function spine(item, w, h) {
  const W = 512, k = W / h; return tex(cv(Math.max(48, Math.round(w * k)), W, (x, cw, ch) => {
    const col = COVERS[item.colour]?.[1] || '#4a2a1c'; x.fillStyle = col; x.fillRect(0, 0, cw, ch); const g = x.createLinearGradient(0, 0, cw, 0); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.3, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g; x.fillRect(0, 0, cw, ch);
    if (item.box) { x.fillStyle = '#e6d6b0'; x.fillRect(cw * .12, ch * .16, cw * .76, ch * .56); x.strokeStyle = '#7d2b22'; x.lineWidth = 4; x.strokeRect(cw * .12 + 6, ch * .16 + 6, cw * .76 - 12, ch * .56 - 12); x.fillStyle = '#21170e'; x.save(); x.translate(cw / 2, ch * .44); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '44px "Special Elite", monospace'; x.fillText(item.title, 0, item.n ? -14 : 0, ch * .5); if (item.n) { x.font = '26px "Special Elite", monospace'; x.fillText(item.n + (item.n === 1 ? ' sheet' : ' sheets'), 0, 26); } x.restore(); x.beginPath(); x.arc(cw / 2, ch * .86, 16, 0, 7); x.lineWidth = 7; x.strokeStyle = '#c9a65a'; x.stroke(); return; }
    x.fillStyle = '#d9b665'; for (const y of [.05, .065, .2, .8, .935, .95]) x.fillRect(0, ch * y, cw, 3); x.save(); x.translate(cw / 2, ch * .5); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; const fs = Math.min(40, cw * .5); x.font = `${fs}px "EB Garamond", Georgia, serif`; let t = item.title || 'Untitled'; while (x.measureText(t).width > ch * .56 * 1.25 && t.length > 4) t = t.slice(0, -2).trimEnd() + (t.endsWith('\u2026') ? '' : '\u2026'); t = t.replace(/\u2026+$/, '\u2026'); x.fillText(t, 0, 2, ch * .56); x.restore();
    if (item.bookmarks?.length) { x.fillStyle = '#b3261e'; x.fillRect(cw * .6, 0, 9, ch * .12); }
  }), { aniso: 8 });
}

export class Shelf {
  constructor(scene, brass) { this.g = new THREE.Group(); this.g.position.set(SHELF.x, 0, SHELF.z); scene.add(this.g); this.items = new Map(); this.side = new THREE.MeshStandardMaterial({ color: 0xcdbb94, roughness: .95 }); this.decor = null; const bar = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 3, 16).rotateZ(Math.PI / 2), brass); bar.position.set(0, 5.95, 1.15); bar.userData.ghost = true; this.g.add(bar); for (const x of [-1.1, 1.1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .75, 8).rotateX(Math.PI / 2 - .3), brass); a.position.set(x, 5.85, .85); a.userData.ghost = true; this.g.add(a); } this.light = new THREE.SpotLight(0xffc07a, 0, 12, .95, .9, 1); this.light.position.set(SHELF.x, 5.9, SHELF.z + 2.75); this.light.target.position.set(SHELF.x, 2.1, SHELF.z + .25); scene.add(this.light, this.light.target); }
  clear() { for (const o of this.items.values()) { o.mesh.removeFromParent(); o.mats.forEach(m => { m.map?.dispose(); m.dispose(); }); } this.items.clear(); if (this.decor) { this.decor.removeFromParent(); this.decor.material.dispose(); this.decor.dispose(); } }
  // boxes and bound volumes go at hand height, imported books on the shelf above, then overflow below
  layout(boxes, bound, books) {
    this.clear(); const rows = [[...boxes, ...bound], [], []], fit = it => (it.box ? .46 : .2 + Math.min(.16, (it.pages || 120) / 2600) + (hash(it.id) % 7) / 100), full = l => l.reduce((a, i) => a + fit(i) + .012, 0); for (const b of books) (full(rows[1]) < X1 - X0 - .4 ? rows[1] : full(rows[2]) < X1 - X0 - .4 ? rows[2] : rows[1]).push(b); const deco = [], r = rng(31);
    rows.forEach((list, k) => {
      const y0 = ROWS[k][1] + .06, room = X1 - X0, need = full(list), sq = Math.min(1, room / need); let x = X0;
      for (const it of list) { const w = fit(it) * sq, h = it.box ? 1.56 : 1.26 + (hash(it.id + 'h') % 40) / 100, d = it.box ? .82 : .74, cover = new THREE.MeshStandardMaterial({ color: COVERS[it.colour]?.[1] || '#4a2a1c', roughness: .7 }), face = new THREE.MeshStandardMaterial({ map: spine(it, w, h), roughness: .55 }), m = new THREE.Mesh(unit, [cover, cover, this.side, cover, face, cover]); m.scale.set(w, h, d); m.position.set(x + w / 2, y0 + h / 2, .06); m.castShadow = m.receiveShadow = true; m.userData = { act: 'book', id: it.id, z: .06 }; this.g.add(m); this.items.set(it.id, { mesh: m, mats: [cover, face], it }); x += w + .012 * sq; }
      x += list.length ? .12 : 0; while (x < X1 - .2) { if (r() < .05) { x += .25; continue; } const w = .14 + r() * .2, h = 1.02 + r() * .5; deco.push([x + w / 2, y0 + h / 2, -.06, w * .95, h, .66]); x += w; }
    });
    const pal = [0x35201a, 0x1e2a24, 0x20242e, 0x40331f, 0x2a2320, 0x453b2a], m = this.decor = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ roughness: .85 }), Math.max(1, deco.length)), M = new THREE.Matrix4(), C = new THREE.Color(); m.count = deco.length; deco.forEach((b, i) => { m.setMatrixAt(i, M.makeScale(b[3], b[4], b[5]).setPosition(b[0], b[1], b[2])); m.setColorAt(i, C.set(pal[Math.floor(r() * pal.length)]).multiplyScalar(.6 + r() * .5)); }); m.receiveShadow = true; m.userData.act = 'shelf'; this.g.add(m);
  }
  update(dt, hover, taken, near) { this.light.intensity += ((near ? 26 : 13) - this.light.intensity) * Math.min(1, dt * 2.5); for (const [id, o] of this.items) { const z = id === hover ? .34 : .06; if (id !== this.held) o.mesh.position.z += (z - o.mesh.position.z) * Math.min(1, dt * 11); o.mesh.visible = id !== taken; } }
  at(id) { const o = this.items.get(id); return o ? o.mesh.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(SHELF.x, 3, SHELF.z); }
}

const N = 18, PH = 2.3;
function page(side) { const g = new THREE.PlaneGeometry(1, 1, N, 1); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9); const u = g.attributes.uv; if (side < 0) for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); return g; }
const curve = u => .085 * (1 - Math.exp(-u * 9)) * (1 - u * .35);

// A book open in the hand, above the desk. Page i sits on the right when i is even.
export class OpenBook {
  constructor(scene) {
    const g = this.g = new THREE.Group(); g.visible = false; scene.add(g); this.cache = new Map(); this.spread = 0; const m = () => new THREE.MeshStandardMaterial({ roughness: .95, emissive: 0xffe9c8, emissiveIntensity: .58 }); this.coverMat = new THREE.MeshStandardMaterial({ roughness: .6 }); this.edge = new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 1 });
    const mesh = (geo, mat, act) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.act = act; g.add(o); return o; };
    this.cov = [-1, 1].map(() => mesh(unit, this.coverMat, 'openbook')); this.blk = [-1, 1].map(() => mesh(unit, this.edge, 'openbook')); this.L = mesh(page(1), m(), 'openbook'); this.R = mesh(page(1), m(), 'openbook'); this.T = mesh(page(1), m(), 'openbook'); this.U = mesh(page(1), m(), 'openbook'); this.T.visible = this.U.visible = false; for (const o of [this.L, this.R, this.T, this.U]) o.material.side = THREE.DoubleSide; this.T.material.side = THREE.FrontSide; this.U.material.side = THREE.BackSide;
    this.rib = mesh(new THREE.PlaneGeometry(.07, .62), new THREE.MeshStandardMaterial({ color: 0xa3211b, emissive: 0x7a1510, emissiveIntensity: .7, roughness: .5, side: THREE.DoubleSide })); this.slips = [-1, 1].map(() => { const s = mesh(new THREE.PlaneGeometry(.8, .8), m()); s.material.map = null; s.material.transparent = true; return s; });
  }
  open(item, doc, colour) { this.item = item; this.doc = doc; for (const c of this.cache.values()) c.tex.dispose(); this.cache.clear(); this.w = PH * doc.aspect; this.spread = Math.max(0, Math.min(this.last(), Math.ceil((item.at || 0) / 2))); this.coverMat.color.set(COVERS[colour]?.[1] || '#4a2a1c'); this.g.visible = true; this.place(); }
  close() { this.g.visible = false; this.doc?.close?.(); this.doc = null; for (const c of this.cache.values()) c.tex.dispose(); this.cache.clear(); }
  last() { return Math.ceil((this.doc.count - 1) / 2); }
  pages(s = this.spread) { return [s * 2 - 1, s * 2]; }
  has(i) { return i >= 0 && i < this.doc.count; }
  tex(i) {
    let c = this.cache.get(i); if (c) { this.cache.delete(i); this.cache.set(i, c); return c.tex; } const base = document.createElement('canvas'), show = document.createElement('canvas'), H = 1412; base.width = show.width = Math.round(H * this.doc.aspect); base.height = show.height = H; leaf(base.getContext('2d'), base.width, H, i); show.getContext('2d').drawImage(base, 0, 0); const t = tex(show); c = { base, show, tex: t }; this.cache.set(i, c);
    if (this.has(i)) { const doc = this.doc; doc.draw(i, base).then(() => { if (this.doc !== doc) return; if (show.width !== base.width || show.height !== base.height) { show.width = base.width; show.height = base.height; t.dispose(); } this.mark(i); }).catch(() => { const x = base.getContext('2d'); x.fillStyle = '#5a3a2a'; x.font = '34px Georgia'; x.textAlign = 'center'; x.fillText('This page could not be drawn.', base.width / 2, base.height / 2); this.mark(i); }); }
    while (this.cache.size > 10) { const [k, o] = this.cache.entries().next().value; if (this.pages().includes(k)) { this.cache.delete(k); this.cache.set(k, o); break; } o.tex.dispose(); this.cache.delete(k); } return t;
  }
  mark(i, live) { const c = this.cache.get(i); if (!c) return; const x = c.show.getContext('2d'), w = c.show.width, h = c.show.height; x.globalCompositeOperation = 'source-over'; x.drawImage(c.base, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#ffe27a'; for (const r of [...(this.item.marks?.[i] || []), ...(live ? [live] : [])]) x.fillRect(r[0] * w, r[1] * h, (r[2] - r[0]) * w, (r[3] - r[1]) * h); x.globalCompositeOperation = 'source-over'; c.tex.needsUpdate = true; }
  skin(o, i) { const t = this.tex(i); if (o.material.map !== t) { o.material.map = o.material.emissiveMap = t; o.material.needsUpdate = true; } }
  shape(o, side, a, bend) {                          // a: angle from flat on the right (0) to flat on the left (pi)
    const p = o.geometry.attributes.position, d = this.w / N; let x = 0, z = 0; for (let k = 0; k <= N; k++) { const u = k / N; if (k) { const q = a + bend * (u - .5); x += Math.cos(q) * d; z += Math.sin(q) * d; } const zz = z + curve(u) * Math.abs(Math.cos(a)) + .03 * (1 - Math.abs(Math.cos(a)) * .0) ; for (const j of [0, 1]) { const n = j * (N + 1) + k; p.setXYZ(n, x, (j ? -.5 : .5) * PH, zz); } } p.needsUpdate = true; o.geometry.computeVertexNormals();
  }
  still(o, side, d) { const p = o.geometry.attributes.position; for (let k = 0; k <= N; k++) for (const j of [0, 1]) { const u = side > 0 ? k / N : 1 - k / N, n = j * (N + 1) + k; p.setXYZ(n, side * (u * this.w - (u ? 0 : .012)), (j ? -.5 : .5) * PH, d + curve(u)); } p.needsUpdate = true; o.geometry.computeVertexNormals(); }
  place(quiet) {
    const f = this.last() ? this.spread / this.last() : 0, thick = .05 + Math.min(.2, this.doc.count / 2400), a = .02 + thick * f, b = .02 + thick * (1 - f); [[-1, a], [1, b]].forEach(([s, t], i) => { this.cov[i].scale.set(this.w + .07, PH + .1, .035); this.cov[i].position.set(s * (this.w + .07) / 2, 0, -.05); this.blk[i].scale.set(this.w - .02, PH - .02, t); this.blk[i].position.set(s * this.w / 2, 0, t / 2 - .03); }); this.dL = a - .02; this.dR = b - .02; this.still(this.L, -1, this.dL); this.still(this.R, 1, this.dR); const [l, r] = this.pages(); this.skin(this.L, l); this.skin(this.R, r); this.tags(); if (!quiet) for (const i of [l - 1, l - 2, r + 1, r + 2]) if (this.has(i)) this.tex(i);
  }
  tags() { const [l, r] = this.pages(), bm = this.item.bookmarks || [], k = bm.includes(r) ? 1 : bm.includes(l) ? -1 : 0; this.rib.visible = !!k; this.rib.position.set(k * this.w * .82, PH / 2 - .22, .14 + Math.max(this.dL, this.dR)); [l, r].forEach((p, i) => { const s = this.slips[i], t = this.item.notes?.[p]; s.visible = !!t && !this.T.visible; if (!t) return; s.position.set((i ? 1 : -1) * (this.w + .25), .55, .16 + Math.max(this.dL, this.dR)); s.rotation.z = i ? -.04 : .05; if (s.userData.t !== t) { s.userData.t = t; s.material.map?.dispose(); s.material.map = s.material.emissiveMap = tex(cv(460, 460, x => { x.fillStyle = '#ecd98c'; x.fillRect(0, 0, 460, 460); x.fillStyle = '#25304f'; let size = 40; const wrap = () => { x.font = `${size}px Caveat, cursive`; const out = []; for (const para of t.split('\n')) { let c = ''; for (const w of para.split(' ')) { if (c && x.measureText(c + ' ' + w).width > 400) { out.push(c); c = w; } else c = c ? c + ' ' + w : w; } out.push(c); } return out; }; let ls = wrap(); while (ls.length * size > 410 && size > 20) { size -= 4; ls = wrap(); } ls.forEach((q, n) => x.fillText(q, 28, 30 + size * (n + .8))); })); s.material.needsUpdate = true; } }); }
  // one leaf turning; dir 1 goes forward
  startTurn(dir) { const [l, r] = this.pages(); this.dir = dir; if (dir > 0) { this.skin(this.T, r); this.skin(this.U, r + 1); this.skin(this.R, r + 2); } else { this.skin(this.T, l - 1); this.skin(this.U, l); this.skin(this.L, l - 2); } const u = this.U.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - (i % (N + 1)) / N); u.needsUpdate = true; this.T.visible = this.U.visible = true; this.rib.visible = false; for (const s of this.slips) s.visible = false; this.turn(0); }
  turn(k) { const q = this.dir > 0 ? k : 1 - k, a = q * Math.PI, bend = Math.sin(q * Math.PI) * -1.5 * this.dir; for (const o of [this.T, this.U]) { this.shape(o, 1, a, bend); o.position.z = .012 + this.dR + (this.dL - this.dR) * q; } }
  endTurn() { this.spread += this.dir; this.T.visible = this.U.visible = false; this.place(); }
  hit(h) { const p = this.g.worldToLocal(h.point.clone()), i = this.pages()[p.x > 0 ? 1 : 0]; return { i, u: p.x > 0 ? p.x / this.w : 1 + p.x / this.w, v: .5 - p.y / PH, right: p.x > 0 }; }
}
