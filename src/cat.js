// One cat: a model with a skeleton, legs that find the floor, a tail that hangs and curls, and a real coat of fur.
// The fur is a stack of thin skins, each a little further out, keeping only the dots where a hair passes through.
// The bodies in cats/ come from CC0 models by Mint (mint.gg); the skeletons, weights and fur lengths were added for this room.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// name, body, repaint, lid colour
export const COATS = [
  { id: 'calico', name: 'the calico', body: 'calico', lid: 0xb86a34 }, { id: 'black', name: 'the black cat', body: 'tuxedo', paint: 'black', lid: 0x0d0c0c }, { id: 'bengal', name: 'the bengal', body: 'bengal', lid: 0x8d6c40 },
  { id: 'tuxedo', name: 'the tuxedo cat', body: 'tuxedo', lid: 0x111112 }, { id: 'ginger', name: 'the ginger', body: 'calico', paint: 'ginger', lid: 0xb9743a }, { id: 'smoke', name: 'the grey cat', body: 'tuxedo', paint: 'smoke', lid: 0x54575c },
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1), Y = V(0, 1), Z = V(0, 0, 1), rx = a => new THREE.Quaternion().setFromAxisAngle(X, a), ry = a => new THREE.Quaternion().setFromAxisAngle(Y, a), rz = a => new THREE.Quaternion().setFromAxisAngle(Z, a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bodies = new Map(), loader = new GLTFLoader().register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'plain-images' }; });       // plain images: some hosts block fetching blob: addresses
const load = b => { if (!bodies.has(b)) bodies.set(b, loader.loadAsync(`cats/${b}.glb`)); return bodies.get(b); };

function repaint(tex, how) {
  const i = tex.image, c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let k = 0; k < a.length; k += 4) { const r = a[k], g = a[k + 1], b = a[k + 2], eye = g > r * 1.05 && g > b * 1.18 && g > 60, l = r * .3 + g * .59 + b * .11; if (how === 'ginger') { if (l < 95 || (l < 150 && r > b * 1.5)) { const m = clamp(l / 120, 0, 1); a[k] = 146 + m * 74; a[k + 1] = 78 + m * 58; a[k + 2] = 34 + m * 34; } continue; } if (eye) { if (how === 'black') { a[k] = Math.min(255, g * 1.28); a[k + 1] = g * .98; a[k + 2] = b * .3; } else { a[k] = g * 1.1; a[k + 1] = g * .82; a[k + 2] = b * .4; } continue; } if (how === 'black') { const v = 27 + l * .075; a[k] = v * 1.06; a[k + 1] = v; a[k + 2] = v * .97; } else { const v = 78 + l * .3; a[k] = v * .97; a[k + 1] = v; a[k + 2] = v * 1.07; } }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const COMMON = 'varying vec3 vRest; varying float vF; uniform float shell,lid; uniform vec3 eye,lidC;\nfloat h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }\n';
function coat(map, normalMap, h, shared) {                    // h: 0 is the skin, up to 1 the tips
  const m = new THREE.MeshStandardMaterial({ map, roughness: .92, color: 0xffffff }); if (!h) { m.normalMap = normalMap; m.normalScale.set(.5, .5); } else { m.transparent = true; m.depthWrite = false; }
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { shell: { value: h } }); s.vertexShader = 'attribute float _fur; varying vec3 vRest; varying float vF; uniform float shell,len; uniform vec3 blow;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position; vRest=position; vF=_fur; { vec3 comb=vec3(0.,-.42,-.95)+blow*shell; comb-=normal*dot(comb,normal); transformed+=(normal*shell+comb*shell*shell*.62)*_fur*len; }`);
    s.fragmentShader = COMMON + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 E=vec2(abs(vRest.x)-eye.x,vRest.y-eye.y)/vec2(.155,.098); float inE=vRest.z>eye.z-.25?1.-smoothstep(.86,1.,length(E)):0.;
      ${h ? `if(vF<.07) discard; vec3 q=vRest*52.+vec3(h13(floor(vRest*9.))*.6); vec3 cell=floor(q),f=fract(q)-.5; float r1=h13(cell),r2=h13(cell+7.7); float d=length(f-(vec3(r1,r2,fract(r1*7.3+r2*3.1))-.5)*.5); float tall=.55+.45*h13(cell+3.3); float rad=.56*(1.-shell/tall); if(rad<=0.) discard; float aa=fwidth(d)*.75+.02; float al=1.-smoothstep(rad-aa,rad+aa,d); al*=1.-shell*.35; if(al<.03) discard; diffuseColor.a=al; diffuseColor.rgb*=mix(.62,1.16,shell)*(.86+.28*r2);` : `diffuseColor.rgb*=mix(1.,.72,clamp(vF,0.,1.)*(1.-inE)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,.62)*.86,inE); float cut=mix(1.25,-.62,lid); float shutE=inE*max(smoothstep(.93,.99,lid),smoothstep(cut-.12,cut,E.y+E.x*E.x*.25)); diffuseColor.rgb=mix(diffuseColor.rgb,lidC*.95,shutE); diffuseColor.rgb*=1.-inE*.75*(1.-smoothstep(.0,.16,abs(E.y+E.x*E.x*.25-cut+.06)))*step(.02,lid);`}`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=' + (h ? '.32;' : 'mix(.3,1.,inE);'))
      .replace('#include <roughnessmap_fragment>', h ? 'float roughnessFactor=.95;' : 'float roughnessFactor=mix(.92,.13,inE*(1.-shutE));');
  }; m.customProgramCacheKey = () => 'cat' + (h ? 'shell' : 'skin'); return m;
}

// ---- poses: how the body is carried. Lengths are in room units (10 cm), angles in radians. ----
const foot = (x = 0, y = 0, z = 0, a = 0) => [x, y, z, a], base = { px: 0, py: 0, pz: 0, hp: 0, hr: 0, s1p: 0, s1y: 0, s2p: 0, s2y: 0, nk: 0, look: 0, te: -.75, tc: .16, ta: 0, tw: 0, lid: .12, ear: 0, fL: foot(), fR: foot(), hL: foot(), hR: foot() };
const pose = o => ({ ...structuredClone(base), ...o });
export const POSE = {
  stand: pose({}), alert: pose({ te: .15, tc: .1, lid: 0 }), up: pose({ te: 1.35, tc: -.12, lid: .3 }),
  sit: pose({ py: -1.36, pz: .28, hp: -.72, s1p: -.1, s2p: .12, nk: .18, te: -.6, tc: .3, ta: .5, tw: .42, fL: foot(0, 0, -.12), fR: foot(0, 0, -.12), hL: foot(.16, -.04, 1.02, -1.22), hR: foot(-.16, -.04, 1.02, -1.22) }),
  loaf: pose({ py: -1.28, hp: -.03, s2p: -.05, nk: -.05, te: -.3, tc: .1, ta: .6, tw: .46, lid: .45, fL: foot(-.12, .02, .42, -.3), fR: foot(.12, .02, .42, -.3), hL: foot(.24, -.04, .72, -1.22), hR: foot(-.24, -.04, .72, -1.22) }),
  lie: pose({ py: -1.26, hp: -.03, s2p: -.12, te: -.3, tc: .1, ta: -.4, tw: -.3, lid: .25, fL: foot(-.05, 0, 1.15, -.3), fR: foot(.05, 0, 1.0, -.3), hL: foot(.24, -.04, .72, -1.22), hR: foot(-.24, -.04, .72, -1.22) }),
  sleep: pose({ py: -1.34, hp: 0, s1y: .3, s2y: .42, s2p: .1, nk: .8, look: .38, te: -.3, tc: .1, ta: -.75, tw: -.52, lid: 1, fL: foot(-.15, .02, .5, -.3), fR: foot(.2, .02, .62, -.3), hL: foot(.24, -.04, .8, -1.22), hR: foot(-.2, -.04, .8, -1.22) }),
  eat: pose({ py: -.5, pz: -.1, hp: .16, s2p: .2, nk: 1.12, look: .62, te: -.5, tc: .14, lid: .4, fL: foot(.06, 0, .1), fR: foot(-.06, 0, .1), hL: foot(.05, 0, .25, -.4), hR: foot(-.05, 0, .25, -.4) }),
  stretch: pose({ py: .02, pz: -.35, hp: .52, s1p: .1, s2p: -.05, nk: -.35, look: -.1, te: .9, tc: .1, lid: .8, fL: foot(.05, 0, 1.35, -.5), fR: foot(-.05, 0, 1.35, -.5) }),
  groom: pose({ py: -1.36, pz: .28, hp: -.72, s1p: -.1, s2p: .22, nk: .5, look: .5, te: -.6, tc: .3, ta: .5, tw: .42, lid: .7, fL: foot(0, 0, -.12), fR: foot(.3, 2.0, .62, .9), hL: foot(.16, -.04, 1.02, -1.22), hR: foot(-.16, -.04, 1.02, -1.22) }),
  bat: pose({ py: -1.36, pz: .28, hp: -.72, s1p: -.1, s2p: .12, nk: .3, look: .35, te: -.6, tc: .3, ta: .5, tw: .42, lid: 0, fL: foot(0, 0, -.12), fR: foot(.1, .8, 1.05, -.5), hL: foot(.16, -.04, 1.02, -1.22), hR: foot(-.16, -.04, 1.02, -1.22) }),
  hunt: pose({ py: -.95, hp: .04, s2p: .06, nk: .5, look: .05, te: -.75, tc: .14, lid: 0, ear: .3, fL: foot(.05, 0, .3), fR: foot(-.05, 0, .1), hL: foot(.1, 0, .45, -.75), hR: foot(-.1, 0, .3, -.75) }),
  squat: pose({ py: -.85, pz: .1, hp: -.36, s1p: .1, te: .75, tc: -.05, lid: .35, hL: foot(.12, 0, .4, -.7), hR: foot(-.12, 0, .4, -.7) }),
  leap: pose({ hp: -.3, te: .1, tc: .05, lid: 0, fL: foot(0, .9, .9, -.4), fR: foot(0, .8, .8, -.4), hL: foot(0, .5, -.9, .5), hR: foot(0, .5, -.9, .5) }),
  petted: pose({ py: .06, hp: .1, s2p: -.12, nk: -.3, look: -.25, te: 1.3, tc: -.05, lid: .85 }), sitPet: pose({ py: -1.36, pz: .28, hp: -.72, s1p: -.1, s2p: .06, nk: -.05, look: -.32, te: -.6, tc: .3, ta: .5, tw: .42, lid: .9, fL: foot(0, 0, -.12), fR: foot(0, 0, -.12), hL: foot(.16, -.04, 1.02, -1.22), hR: foot(-.16, -.04, 1.02, -1.22) }),
};
const mixInto = (c, w, k) => { for (const n in c) if (Array.isArray(c[n])) for (let i = 0; i < 4; i++) c[n][i] += (w[n][i] - c[n][i]) * k; else c[n] += (w[n] - c[n]) * k; };

export class Cat {
  static fur = 1;                                             // how much of the coat is drawn, 0 to 1
  constructor(kind, i = 0) { this.kind = kind; this.g = new THREE.Group(); this.g.visible = false; this.cur = structuredClone(POSE.stand); this.want = POSE.stand; this.rate = 5; this.phase = Math.random(); this.speed = 0; this.gait = 0; this.gaze = { y: 0, p: 0 }; this.gazeT = { y: 0, p: 0, r: 0 }; this.roll = 0; this.t = Math.random() * 90; this.blink = 2; this.ready = false; this.shells = []; this.u = { len: { value: .165 }, eye: { value: V(.23, 3.19, 2.1) }, lid: { value: 0 }, lidC: { value: new THREE.Color(kind.lid) }, blow: { value: V() } }; }
  async make(n = 14) {
    const gl = await load(this.kind.body), o = clone(gl.scene); let skin; o.traverse(v => { if (v.isSkinnedMesh) skin = v; }); this.u.eye.value.set(...(gl.parser.json.extras?.eye || [.23, 3.19, 2.1])); const src = skin.material, map = this.kind.paint ? repaint(src.map, this.kind.paint) : src.map; map.anisotropy = 4; this.skin = skin; skin.material = coat(map, src.normalMap, 0, this.u); skin.frustumCulled = false; skin.castShadow = skin.receiveShadow = true; skin.raycast = () => { }; this.g.add(o);
    for (let i = 1; i <= n; i++) { const h = i / n, m = new THREE.SkinnedMesh(skin.geometry, coat(map, null, h, this.u)); m.bind(skin.skeleton, skin.bindMatrix); m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => { }; m.renderOrder = i * .001; skin.parent.add(m); this.shells.push(m); }
    this.b = {}; const w = {}; for (const b of skin.skeleton.bones) { this.b[b.name] = b; let p = V(); for (let v = b; v?.isBone; v = v.parent) p.add(v.position); w[b.name] = p; } this.rest = w; this.q = {}; this.p = {}; for (const k in w) { this.q[k] = new THREE.Quaternion(); this.p[k] = w[k].clone(); } this.L = {}; for (const f of ['fL', 'fR', 'hL', 'hR']) for (let i = 0; i < 3; i++) this.L[f + i] = w[f + (i + 1)] ? w[f + (i + 1)].clone().sub(w[f + i]) : V(); this.L.t = [0, 1, 2, 3, 4].map(i => w['t' + (i + 1)].clone().sub(w['t' + i])); this.L.t.push(this.L.t[4].clone());
    // what the pointer meets: simple shapes that follow the body
    const hit = new THREE.MeshBasicMaterial({ visible: false }), mk = r => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), hit); m.userData.act = 'cat'; m.userData.cat = this; this.g.add(m); return m; }; this.touchHead = mk(.75); this.touchBody = mk(1.05); this.touchBody.scale.set(.8, .85, 1.5); this.ready = true; this.solve(0); return this;
  }
  // ---- one leg: shoulder to wrist by two bones, the paw set at its own angle ----
  leg(k, c, from, ref, bend) {
    const r = this.rest, L = this.L, end = r[k + 3], T = V(end.x + c[0], end.y + c[1], end.z + c[2]), low = L[k + 2].clone().applyQuaternion(rx(c[3])), W = T.clone().sub(low), a = L[k + 0].length(), b = L[k + 1].length(), to = W.clone().sub(from); let d = to.length(); const D = clamp(d, Math.abs(a - b) + .05, (a + b) * .995); to.multiplyScalar(1 / (d || 1)); d = D; const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), pole = bend.clone().addScaledVector(to, -bend.dot(to)).normalize(), mid = from.clone().addScaledVector(to, x).addScaledVector(pole, h), E = from.clone().addScaledVector(to, d), aim = (n, dir, q0) => { const v = L[n].clone().normalize().applyQuaternion(q0); return new THREE.Quaternion().setFromUnitVectors(v, dir.normalize()).multiply(q0); };
    const q = this.q; q[k + 0] = aim(k + 0, mid.clone().sub(from), ref); q[k + 1] = aim(k + 1, E.clone().sub(mid), q[k + 0]); q[k + 2] = aim(k + 2, low, q[k + 1]); if (q[k + 3]) q[k + 3] = rx(0); this.p[k + 2] = E; this.p[k + 3] = E.clone().add(low); return E;
  }
  solve(dt) {
    const c = this.cur, r = this.rest, q = this.q, p = this.p, B = this.b, G = this.gait, f = this.phase, v = this.speed; this.t += dt; const t = this.t, breath = Math.sin(t * (c.lid > .8 ? 1.5 : 2.3)) * .012;
    // walking: each foot is on the ground for part of the cycle, then swings through
    const fast = ss(7, 12, v), duty = lerp(.62, .42, fast), off = { hL: 0, fL: lerp(.25, .52, fast), hR: lerp(.5, .1, fast), fR: lerp(.75, .62, fast) }, reach = this.stride * duty * .5, gaitFoot = k => { const h = (f + off[k]) % 1, front = k[0] === 'f'; if (h < duty) { const s = h / duty; return [0, 0, lerp(reach, -reach, s), front ? lerp(-.12, .35, s) : lerp(-.1, .55, s)]; } const s = (h - duty) / (1 - duty), e = ss(0, 1, s), l = Math.sin(Math.PI * s); return [0, l * (front ? .5 : .36) * (1 + fast * .6), lerp(-reach, reach, e), front ? l * 1.15 + lerp(.35, -.12, s) : lerp(.55, -.1, e) - l * .35]; };
    const F = {}; for (const k of ['fL', 'fR', 'hL', 'hR']) { const g = G > .001 ? gaitFoot(k) : [0, 0, 0, 0]; F[k] = c[k].map((x, i) => x + g[i] * G); if (k[1] === 'L' ? true : true) F[k][0] -= Math.sign(r[k + 3].x) * .1 * G; }
    const w2 = f * Math.PI * 4, sway = Math.sin(f * Math.PI * 2), bob = (Math.sin(w2) * .04 + (fast * Math.sin(f * Math.PI * 2 + 1) * .22)) * G;
    q.pelvis = ry(-sway * .07 * G).multiply(rx(c.hp + fast * G * Math.sin(f * Math.PI * 2) * .16)).multiply(rz(c.hr + sway * .05 * G)); p.pelvis = V(c.px, r.pelvis.y + c.py + bob + breath * .4, r.pelvis.z + c.pz);
    const next = (n, par, qq) => { p[n] = r[n].clone().sub(r[par]).applyQuaternion(q[par]).add(p[par]); q[n] = qq; }; next('spine', 'pelvis', q.pelvis.clone().multiply(ry(c.s1y + sway * .05 * G + (this.bend || 0) * .5)).multiply(rx(c.s1p - fast * G * Math.sin(f * Math.PI * 2) * .22))); next('chest', 'spine', q.spine.clone().multiply(ry(c.s2y + sway * .06 * G + (this.bend || 0) * .5)).multiply(rx(c.s2p + breath)));
    next('neck', 'chest', q.chest.clone().multiply(ry(this.gaze.y * .45)).multiply(rx(c.nk + this.gaze.p * .3))); const yaw = c.s1y + c.s2y + this.gaze.y; next('head', 'neck', ry(yaw).multiply(rx(c.look + this.gaze.p)).multiply(rz(this.roll)));
    for (const s of ['L', 'R']) { const tw = this.twitch === s ? Math.sin(t * 50) * .25 : 0; next('ear' + s, 'head', q.head.clone().multiply(rz((s === 'L' ? -1 : 1) * (c.ear + tw)))); const F0 = 'f' + s + 0, H0 = 'h' + s + 0; p[F0] = r[F0].clone().sub(r.chest).applyQuaternion(q.chest).add(p.chest); p[H0] = r[H0].clone().sub(r.pelvis).applyQuaternion(q.pelvis).add(p.pelvis); this.leg('f' + s, F['f' + s], p[F0], q.chest, V(0, .1, -1)); this.leg('h' + s, F['h' + s], p[H0], q.pelvis, V(Math.sign(r[H0].x) * .25, .25, 1)); this.q['h' + s + 3] = rx(Math.max(0, F['h' + s][3]) * .35); if (this.q['f' + s + 3]) this.q['f' + s + 3] = q['f' + s + 2]; }
    // the tail: each joint is told which way to point, and never goes through the floor
    let at = r.t0.clone().sub(r.pelvis).applyQuaternion(q.pelvis).add(p.pelvis), prev = q.pelvis; const heading = Math.atan2(2 * (q.pelvis.y * q.pelvis.w), 1); for (let i = 0; i < 6; i++) { const wag = Math.sin(t * (this.flick ? 7 : 1.7) - i * .75) * (.07 + i * .035) * (this.flick ? 2.4 : 1), l = this.L.t[i].length(); let el = c.te + c.tc * i + (c.te > .8 ? 0 : Math.sin(t * .9 - i * .5) * .04), az = c.ta + c.tw * i + wag; const low = (this.ledge ?? .13) - at.y; if (l * Math.sin(el) < low) el = Math.asin(clamp(low / l, -1, 1)); const dir = V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).applyQuaternion(ry(heading)), n = 't' + i, v0 = this.L.t[i].clone().normalize().applyQuaternion(prev); q[n] = new THREE.Quaternion().setFromUnitVectors(v0, dir).multiply(prev); p[n] = at.clone(); at.addScaledVector(dir, l); prev = q[n]; }
    for (const n in B) { const b = B[n], par = b.parent?.isBone ? b.parent.name : null; if (par) b.quaternion.copy(q[par]).invert().multiply(q[n]); else { b.quaternion.copy(q[n]); b.position.copy(p[n]); } }
    this.touchHead.position.copy(p.head).add(V(0, .25, .35).applyQuaternion(q.head)); this.touchBody.position.copy(p.spine).lerp(p.chest, .2); this.touchBody.quaternion.copy(q.spine);
  }
  update(dt, near = 10) {
    if (!this.ready) return; const k = 1 - Math.exp(-dt * this.rate); mixInto(this.cur, this.want, k); this.stride = lerp(2.6, 5.4, ss(3, 13, this.speed)); const go = this.speed > .15 ? 1 : 0; this.gait += (go - this.gait) * (1 - Math.exp(-dt * 9)); this.phase = (this.phase + dt * Math.max(this.speed, this.turning ? 1.6 : 0) / this.stride) % 1; const g = 1 - Math.exp(-dt * 6); this.gaze.y += (clamp(this.gazeT.y, -1.25, 1.25) - this.gaze.y) * g; this.gaze.p += (clamp(this.gazeT.p, -.8, .8) - this.gaze.p) * g; this.roll += ((this.gazeT.r || 0) - this.roll) * g;
    this.blink -= dt; if (this.blink < -.22) this.blink = 1.5 + Math.random() * 5; const bl = this.blink < 0 ? Math.sin(Math.min(1, -this.blink / .22) * Math.PI) : 0; this.u.lid.value = Math.max(this.cur.lid, bl); if (this.earIn === undefined || (this.earIn -= dt) < 0) { this.earIn = 1 + Math.random() * 6; this.twitch = Math.random() < .5 ? 'L' : 'R'; setTimeout(() => { this.twitch = null; }, 140); } this.solve(dt);
    const n = this.shells.length, show = Math.max(3, Math.ceil(n * Cat.fur * (near > 26 ? .3 : near > 14 ? .6 : 1))); this.shells.forEach((m, i) => { m.visible = show >= n || Math.floor(i * show / n) !== Math.floor((i - 1) * show / n); });
  }
  world(n, o = V()) { return this.g.localToWorld((o.x || o.y || o.z ? o.applyQuaternion(this.q[n]) : o).add(this.p[n])); }
  dispose() { this.g.removeFromParent(); for (const m of [this.skin, ...this.shells]) m?.material.dispose(); }
}
