// A flexible sheet of paper. A pose maps (u across, s down) to a point; poses can be blended.
import * as THREE from 'three';
import { SIZES, UNIT } from './engine.js';
import { PAPERS } from './ink.js';

export const R = .2;                                // platen radius
export const PLATEN = { y: 1.28, z: -.55 };         // platen axis, in world space
const TP = .3, T1 = .5, T0 = -Math.PI * 5 / 6;      // print point, where the front leaves the roller, where the back does
export const PRINT = { y: PLATEN.y + R * Math.sin(TP), z: PLATEN.z + R * Math.cos(TP) };
export const FEED_IN = (T0 - TP) * R - .02;         // feed at which the top edge just meets the roller
const NX = 8, NY = 84;

export function alongPlaten(d, off = .004) {        // d: distance up the paper from the print point
  const r = R + off, t = TP + d / R;
  if (t > T1) { const k = (t - T1) * R; return [PLATEN.y + r * Math.sin(T1) + k * Math.cos(T1), PLATEN.z + r * Math.cos(T1) - k * Math.sin(T1) - .035 * k * k]; }
  if (t < T0) { const k = (T0 - t) * R; return [PLATEN.y + r * Math.sin(T0) - k * Math.cos(T0) * 1, PLATEN.z + r * Math.cos(T0) + k * Math.sin(T0)]; }
  return [PLATEN.y + r * Math.sin(t), PLATEN.z + r * Math.cos(t)];
}

export class Sheet {
  constructor(size) {
    const S = SIZES[size]; this.w = S.w / UNIT; this.h = S.h / UNIT; this.size = size;
    const n = (NX + 1) * (NY + 1), uv = new Float32Array(n * 2), idx = [];
    this.pos = new Float32Array(n * 3);
    for (let j = 0, i = 0; j <= NY; j++) for (let k = 0; k <= NX; k++, i++) {
      uv[i * 2] = k / NX; uv[i * 2 + 1] = 1 - j / NY;
      if (j < NY && k < NX) idx.push(i, i + NX + 1, i + 1, i + 1, i + NX + 1, i + NX + 2);
    }
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);   // the shape changes constantly, so never cull a click by it
    this.front = new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.FrontSide, emissive: 0xffffff, emissiveIntensity: .05 });
    this.back = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.BackSide });
    this.obj = new THREE.Group();
    for (const m of [this.front, this.back]) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.obj.add(q); }
    this.front.shadowSide = THREE.DoubleSide;
  }
  setPage(page, canvas) {
    this.canvas = canvas; this.tex?.dispose();
    const t = this.tex = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.front.map = this.front.emissiveMap = t; this.front.needsUpdate = true;
    this.back.color.setRGB(...PAPERS[page.paper].rgb.map(v => v / 300), THREE.SRGBColorSpace);
  }
  pose(a, b, k = 0) {
    const p = this.pos, A = [0, 0, 0], B = [0, 0, 0];
    for (let j = 0, i = 0; j <= NY; j++) for (let q = 0; q <= NX; q++, i += 3) {
      const u = (q / NX - .5) * this.w, s = j / NY * this.h;
      a(u, s, A);
      if (b && k > 0) { b(u, s, B); for (let c = 0; c < 3; c++) A[c] += (B[c] - A[c]) * k; }
      p[i] = A[0]; p[i + 1] = A[1]; p[i + 2] = A[2];
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
  // In the machine: feed is how much paper stands above the print point; skew is a crooked sheet.
  inMachine(feed, x = 0, skew = 0, lift = 0) {
    return (u, s, o) => { const [y, z] = alongPlaten(feed - s - u * skew, .004 + lift); o[0] = x + u + (s - feed) * skew; o[1] = y; o[2] = z; };
  }
  flat(x, y, z, rot = 0, curl = .012) {
    const c = Math.cos(rot), n = Math.sin(rot);
    return (u, s, o) => { const v = s - this.h / 2, e = Math.max(0, Math.abs(v) / this.h * 2 - .72); o[0] = x + u * c + v * n; o[2] = z - u * n + v * c; o[1] = y + e * e * curl * 14 + Math.max(0, Math.abs(u) / this.w * 2 - .8) * curl; };
  }
  held(P, tilt, bend = 0, sway = 0, roll = 0) {
    const c = Math.cos(tilt), n = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
    return (u, s, o) => {
      const v = this.h / 2 - s, a = v / this.h * 2, b = u / this.w * 2, off = -bend * (a * a) * .5 - sway * b * a * .12 - Math.abs(bend) * .12 * b * b;
      const x = u * cr - v * sr, y = u * sr + v * cr;
      o[0] = P.x + x + sway * a * a * .1; o[1] = P.y + y * n + off * c; o[2] = P.z - y * c + off * n;
    };
  }
  dispose() { this.geo.dispose(); this.tex?.dispose(); this.front.dispose(); this.back.dispose(); this.obj.removeFromParent(); }
}
