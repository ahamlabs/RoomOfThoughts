// How much of the light, the shadows and the finish this machine is asked for. Four steps, remembered for each graphics card.
// No 3D here except in Lamps, which gives the lamps that matter most, from where you stand, a small fixed number of places.
import * as THREE from 'three';

export const TIERS = [
  { points: 3, spots: 1, candle: false, fire: false, spot: 1024, sun: 1024, samples: 0, bloom: 0, fur: .3, mirror: .4, glass: .09, pixels: 1.0e6, every: 6 },
  { points: 4, spots: 1, candle: false, fire: false, spot: 1024, sun: 2048, samples: 0, bloom: 0, fur: .45, mirror: .55, glass: .05, pixels: 1.5e6, every: 3 },
  { points: 6, spots: 2, candle: false, fire: true, spot: 2048, sun: 2048, samples: 2, bloom: .5, fur: .7, mirror: .8, glass: .03, pixels: 2.4e6, every: 2 },
  { points: 8, spots: 2, candle: true, fire: true, spot: 2048, sun: 4096, samples: 4, bloom: 1, fur: 1, mirror: 1, glass: .015, pixels: 3.4e6, every: 1 },
];
// A first guess from the name the browser gives the graphics card.
export const drawnBySoftware = name => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
export function guess(name = '') {
  if (drawnBySoftware(name)) return 0; const n = name.toLowerCase();
  if (/geforce (mx|gt )|geforce \d{3}m|geforce gtx? ?[6-9]\d\dm|quadro [km]\d/.test(n)) return 2;
  if (/nvidia|geforce|rtx|gtx|radeon (rx|pro)|arc(\(tm\))? ?(pro )?[ab]\d|apple/.test(n)) return 3;
  if (/iris.*xe|arc|radeon.*[678][4-9]0m|adreno.* [78]\d\d/.test(n)) return 2;
  if (/intel|radeon|vega|mali|adreno|powervr|videocore/.test(n)) return 1; return 2;
}
export function cardName(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch { return ''; } }
// What was learned last time on this card. It is tried one step higher again after a fortnight.
export function recall(name, now = Date.now(), store = globalThis.localStorage) { try { const m = JSON.parse(store.getItem('tw-tier') || 'null'); if (m && m.g === name && m.t >= 0 && m.t <= 3) return now - m.at > 12096e5 ? Math.min(guess(name), m.t + 1) : m.t; } catch { } return guess(name); }
export function learn(name, t, now = Date.now(), store = globalThis.localStorage) { try { store.setItem('tw-tier', JSON.stringify({ g: name, t, at: now })); } catch { } }

// Every lamp in the room costs something on every dot of the picture, lit or not. So the room's own lamps are only plans: the brightest ones near you are copied into a few real lights.
// The last of those fades out as another overtakes it, so nothing pops.
const A = new THREE.Vector3(), B = new THREE.Vector3(), P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
export function shares(scores, k) { const o = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]), edge = o[k]?.[0] || 0; return o.slice(0, k).filter(([s]) => s > 0).map(([s, i]) => { const t = Math.min(1, (1 - edge / s) / .4); return [i, t * t * (3 - 2 * t)]; }); }
export class Lamps {
  constructor(scene) { this.scene = scene; this.kinds = [{ is: 'isPointLight', plans: [], real: [] }, { is: 'isSpotLight', plans: [], real: [] }]; this.when = 0; this.want = [8, 2]; }
  gather() { this.scene.traverse(o => { if (!o.isLight || o.userData.real) return; for (const K of this.kinds) if (o[K.is]) { const i = K.plans.indexOf(o); if (!o.castShadow && i < 0) { K.plans.push(o); o.visible = false; } else if (o.castShadow && i >= 0) { K.plans.splice(i, 1); o.visible = true; } } }); }
  size(points, spots) { this.want = [points, spots]; this.kinds.forEach((K, j) => { while (K.real.length < this.want[j]) { const l = j ? new THREE.SpotLight(0xffffff, 0) : new THREE.PointLight(0xffffff, 0); l.userData.real = true; l.layers.enableAll(); this.scene.add(l); if (j) this.scene.add(l.target); K.real.push(l); } K.real.forEach((l, i) => { l.visible = i < this.want[j]; }); }); this.gather(); }
  update(time, cam) {
    if (time > this.when) { this.when = time + 3; this.gather(); } cam.getWorldDirection(A); P[0].copy(cam.position); P[1].copy(cam.position).addScaledVector(A, 8); P[2].copy(cam.position).addScaledVector(A, 20);
    this.kinds.forEach((K, j) => { const n = this.want[j], sc = K.plans.map(l => { if (l.intensity <= 0) return 0; l.updateWorldMatrix(true, false); B.setFromMatrixPosition(l.matrixWorld); let d = 1e9; for (const p of P) d = Math.min(d, p.distanceTo(B)); const w = l.distance ? Math.max(0, 1 - (d / l.distance) ** 4) ** 2 : 1; return l.intensity * Math.max(l.color.r, l.color.g, l.color.b) * w / Math.max(3, d) ** l.decay; }), got = shares(sc, n); for (let i = 0; i < n; i++) { const r = K.real[i], g = got[i]; if (!g) { r.intensity = 0; continue; } const l = K.plans[g[0]]; r.position.setFromMatrixPosition(l.matrixWorld); r.color.copy(l.color); r.intensity = l.intensity * g[1]; r.distance = l.distance; r.decay = l.decay; if (j) { r.angle = l.angle; r.penumbra = l.penumbra; l.target.updateWorldMatrix(true, false); r.target.position.setFromMatrixPosition(l.target.matrixWorld); r.target.updateMatrixWorld(); } r.updateMatrixWorld(); } });
  }
}
