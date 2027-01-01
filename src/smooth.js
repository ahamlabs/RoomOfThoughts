// Everything that keeps the room smooth: cheaper light, fewer things to draw, and a picture size that follows the machine.
import * as THREE from 'three';

// ---- light ----
// Most of the room's lamps are off, or too far from any one spot to matter. Skip those before the expensive part, and skip
// surfaces that face away. The picture is the same, because each of them would have added nothing.
{ const k = 'lights_fragment_begin', C = THREE.ShaderChunk, call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'; if (C[k].includes(call)) C[k] = C[k].replaceAll(call, `if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0. ) { ${call} }`); }

// ---- fewer, larger things to draw ----
export const ASIDE = 9;                                     // a layer for originals: the pointer still finds them, the camera does not draw them
const noRay = () => { }, M = new THREE.Matrix4(), I = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
const plain = o => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.morphTargetInfluences && !Array.isArray(o.material) && !o.material.transparent && !o.material.vertexColors && !o.userData.fused && !o.userData.base && o.geometry.attributes.position && o.geometry.attributes.normal && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender;
function seen(o, top) { for (let p = o; p && p !== top; p = p.parent) if (!p.visible) return false; return true; }
function join(list, top) {
  let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), U = new Float32Array(nv * 2), X = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let a = 0, b = 0; I.copy(top.matrixWorld).invert();
  for (const o of list) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, flip = M.multiplyMatrices(I, o.matrixWorld).determinant() < 0; N.getNormalMatrix(M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(Q, (a + i) * 3); if (u) { U[(a + i) * 2] = u.getX(i); U[(a + i) * 2 + 1] = u.getY(i); } } const m = g.index ? g.index.count : p.count; for (let i = 0; i < m; i += 3) for (let k = 0; k < 3; k++) { const j = i + (flip ? [0, 2, 1][k] : k); X[b + i + k] = a + (g.index ? g.index.getX(j) : j); } a += p.count; b += m; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(X, 1)); const f = list[0], o = new THREE.Mesh(g, f.material); o.castShadow = f.castShadow; o.receiveShadow = f.receiveShadow; o.renderOrder = f.renderOrder; o.raycast = noRay; o.userData.fused = true; o.userData.act = f.userData.act; return o;
}
const sorted = l => { const by = new Map(); for (const o of l) { const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask].join(); (by.get(k) || by.set(k, []).get(k)).push(o); } return [...by.values()]; };
// Furniture that never changes inside itself: parts of one material become one mesh, which still moves and hides with its group.
export function fuse(top, skip = []) { if (!top) return 0; top.updateWorldMatrix(true, true); const l = []; let n = 0; (function walk(o) { if (skip.includes(o)) return; if (plain(o) && o.layers.mask === 1 && seen(o, top)) l.push(o); for (const c of o.children) walk(c); })(top); for (const s of sorted(l)) if (s.length > 1) { top.add(join(s, top)); for (const o of s) o.layers.set(ASIDE); n += s.length - 1; } return n; }
// Things that move only when you are at them: from across the room a still copy stands in.
export class Still {
  constructor(top, parts, sign, far) { Object.assign(this, { top, parts, sign, far, on: false, at: null, copy: [], hid: [] }); }
  wake() { if (!this.on) return; this.on = false; for (const [o, m] of this.hid) o.layers.mask = m; this.hid = []; for (const c of this.copy) c.visible = false; }
  drop() { this.wake(); for (const c of this.copy) { c.geometry.dispose(); c.removeFromParent(); } this.copy = []; this.at = null; }
  tick() { const top = this.top(); if (!top) return; if (top !== this.was) { this.drop(); this.was = top; } if (!this.far()) return void this.wake(); const s = this.sign(); if (s !== this.last) { this.last = s; return void this.wake(); } if (this.on) return; if (this.at !== s) { this.drop(); this.at = s; top.updateWorldMatrix(true, true); const l = []; for (const p of this.parts()) p.traverse(o => { if (plain(o) && o.layers.mask === 1 && seen(o, top)) l.push(o); }); this.src = l; this.copy = sorted(l).map(q => { const m = join(q, top); top.add(m); return m; }); } for (const c of this.copy) c.visible = true; this.hid = this.src.map(o => [o, o.layers.mask]); for (const o of this.src) o.layers.set(ASIDE); this.on = true; }
}

// ---- no stutter the first time something appears: build its shaders and send its pictures to the GPU beforehand ----
let hot = null; export const heat = (r, cam, scene, target) => { hot = { r, cam, scene, target }; };
export async function warm(o, most = 6000) { if (!hot) return; const { r, cam, scene, target } = hot, was = r.getRenderTarget(); try { r.setRenderTarget(target()); const p = r.compileAsync(o, cam, o === scene ? null : scene); r.setRenderTarget(was); await Promise.race([p, new Promise(k => setTimeout(k, most))]); const T = new Set(); o.traverse(m => { for (const q of [m.material].flat()) if (q) for (const k in q) if (q[k]?.isTexture && !q[k].isRenderTargetTexture && q[k].image) T.add(q[k]); }); let t = performance.now(); for (const x of T) { try { r.initTexture(x); } catch { } if (performance.now() - t > 8) { await new Promise(k => setTimeout(k)); t = performance.now(); } } } catch { r.setRenderTarget(was); } }
