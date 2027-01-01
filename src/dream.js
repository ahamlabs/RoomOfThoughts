// What is behind the door: a closed, curved space (a 3-sphere) with books adrift in it.
//
// Every point is a unit vector in four dimensions and light follows great circles, so nothing here is faked by
// bending a flat scene. Straight lines come back to where they began, things shrink as they leave you and then
// swell again past the halfway mark, and the floor closes overhead. The white light sits at the point opposite
// the door. Seen from the door it fills the sky, and whichever way you walk, you walk towards it.
//
// A 4D point goes to the screen as (x, y, -near*w, -z): that is linear, so ordinary triangles come out exact.
import * as THREE from 'three';
import { HALL, DOOR } from './place.js';
import { rng } from './ink.js';

const R = 60, FEET = -7.5, GLOW = .3, Q = (x, y, z, w) => new THREE.Vector4(x, y, z, w), N = Q(0, 1, 0, 0), A = Q(0, 0, 0, 1), V = new THREE.Vector4(), ease = t => t * t * (3 - 2 * t);
const mix = (a, ka, b, kb, o = new THREE.Vector4()) => o.set(a.x * ka + b.x * kb, a.y * ka + b.y * kb, a.z * ka + b.z * kb, a.w * ka + b.w * kb);
const HAZE = 'vec3 haze(float d){ return mix(vec3(.27,.31,.46),vec3(.80,.79,.86),smoothstep(0.,2.9,d)); }', END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// ---- shapes ----
function boxes(list) {                                        // [x,y,z, w,h,d, part]
  const p = [], n = [], k = [], ix = []; for (const [x, y, z, w, h, d, part] of list) { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), b = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < 24; i++) k.push(part); ix.push(...[...g.index.array].map(i => i + b)); }
  return geo(p, n, k, ix);
}
function geo(p, n, k, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(ix); return g; }
const shut = () => boxes([[0, 0, .27, 2.1, 3, .07, 0], [0, 0, -.27, 2.1, 3, .07, 0], [-1.03, 0, 0, .07, 3, .6, 0], [.03, 0, 0, 1.98, 2.84, .48, 1]]);
function sheetGrid(w, h, nx, layers) {                        // flat strips the shader folds into wings or curls
  const p = [], n = [], k = [], ix = []; for (const [y, part, s] of layers) for (let i = 0; i <= nx; i++) for (const z of [-.5, .5]) { p.push((i / nx - .5) * w * s, y, z * h * s); n.push(0, 1, 0); k.push(part); }
  const row = (nx + 1) * 2; layers.forEach((_, l) => { for (let i = 0; i < nx; i++) { const a = l * row + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); return geo(p, n, k, ix);
}

const VERT = `attribute float part; attribute vec4 tint; attribute vec3 way; uniform mat4 M; uniform float P0,P1,t,R,kind,mirror; uniform vec4 L; varying vec3 c; varying vec2 v; varying float d,lit,pt;
mat3 turn(vec3 a,float g){ float s=sin(g),q=cos(g),o=1.-q; return mat3(o*a.x*a.x+q,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s,o*a.y*a.y+q,o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+q); }
void main(){ vec3 p=position,n=normal; float s=tint.w; v=position.xz; pt=part; c=tint.rgb;
  if(kind>.5&&kind<1.5){ float u=abs(p.x),g=sign(p.x),a=.42+.5*sin(t*(.9+s*.8)+s*40.)-u*.16; vec2 o=vec2(cos(a)*u,sin(a)*u); p.x=g*o.x; p.y=p.y*cos(a)+o.y-.5; n=normalize(vec3(-g*sin(a),cos(a),0.)); }
  if(kind>1.5&&kind<2.5){ p.y+=sin(p.x*1.7+t*1.3+s*30.)*.22; n=normalize(vec3(-cos(p.x*1.7+t*1.3+s*30.)*.37,1.,0.)); }
  if(kind<2.5){ mat3 T=turn(normalize(vec3(sin(s*91.),1.2,cos(s*57.))),way.y*t+s*6.28); p=T*p*way.x; n=T*n; p.y+=sin(t*.35+s*50.)*way.z; }
  vec4 q=normalize(instanceMatrix*vec4(p/R,1.)),n4=instanceMatrix*vec4(n,0.); vec4 l=normalize(L-dot(L,q)*q); lit=dot(normalize(n4-dot(n4,q)*q),l);
  if(mirror>.5){ q.y=-q.y; q.x+=sin(t*1.1+q.z*70.)*.0016; } vec4 e=M*q; d=acos(clamp(e.w,-1.,1.)); gl_Position=vec4(P0*e.x,P1*e.y,-.0016*e.w,-e.z); }`;
const FRAG = `varying vec3 c; varying vec2 v; varying float d,lit,pt; uniform float mirror,kind; ${HAZE}
void main(){ float l=gl_FrontFacing||kind<.5||kind>2.5?lit:-lit; vec3 a=c; if(pt>.5){ a=vec3(.93,.88,.77); if(kind>.5){ float ln=step(.55,fract(v.y*5.5))*step(abs(v.y),1.18)*step(.16,abs(v.x))*step(abs(v.x),1.75)*step(.12,fract(sin(floor(v.x*5.)*7.+floor(v.y*5.5)*31.)*43.)); a*=1.-ln*.42; } else a*=.86+.14*step(.5,fract(v.y*9.)); }
  vec3 o=a*(vec3(.42,.44,.52)+vec3(.95,.9,.82)*smoothstep(-.5,1.,l)); o=mix(o,haze(d),smoothstep(.2,3.,d)*.9); gl_FragColor=vec4(o,mirror>.5?.3*(1.-smoothstep(.2,1.9,d)):1.); ${END} }`;
// Behind everything: the floor, which every line of sight meets in the end, and the light.
const SKY = `varying vec2 s; uniform mat4 M; uniform float P0,P1,t,W; uniform vec4 L; ${HAZE}
float grid(float x){ float w=fwidth(x); float f=abs(fract(x-.5)-.5); return 1.-smoothstep(w*.6,w*1.8+.012,f); }
void main(){ vec3 r=normalize(vec3(s.x/P0,s.y/P1,-1.)); mat4 I=transpose(M); vec4 e=I[3],u=I[0]*r.x+I[1]*r.y+I[2]*r.z; float h=atan(e.y,-u.y); vec4 p=cos(h)*e+sin(h)*u;
  float th=acos(clamp(p.w,-1.,1.)),ph=atan(p.x,-p.z)/6.2831853,rings=th*18.; float k=floor(rings),m=max(6.,floor(24.*sin((k+.5)/18.)+.5)*1.),q=(ph+.5*mod(k,2.)/m)*m; float odd=fract(sin(k*12.9+floor(q)*78.2)*437.5);
  vec3 c=haze(h)*(.88+.17*odd); float far=1.-smoothstep(1.,3.1,h); c*=1.-.42*far*max(grid(rings),grid(q)); c+=vec3(.10,.09,.07)*smoothstep(.5,3.1,th);
  float al=dot(e,L),be=dot(u,L),dl=acos(clamp(be>0.?sqrt(al*al+be*be):abs(al),0.,1.)),tl=be>0.?atan(be,al):al>0.?0.:3.14159265,near=tl-sqrt(max(0.,${GLOW * GLOW}-dl*dl));
  c=mix(c,vec3(1.7,1.62,1.5),.85*exp(-max(0.,dl-${GLOW})*4.6)*smoothstep(-1.1,.1,h-near)); c+=vec3(2.6,2.55,2.45)*(1.-smoothstep(${GLOW}-.03,${GLOW}+.02,dl))*smoothstep(-.05,.03,h-near); c=mix(c,vec3(2.1,2.08,2.),W); gl_FragColor=vec4(c,1.); ${END} }`;

export class Dream {
  constructor(app) {
    this.app = app; this.inside = false; this.open = 0; this.F = A.clone(); this.S = Q(1, 0, 0, 0); this.T = Q(0, 0, -1, 0); this.veil = document.getElementById('veil'); this.night = document.getElementById('night'); this.white = 0; this.nod = 0;
    const U = this.u = { M: { value: new THREE.Matrix4() }, P0: { value: 1 }, P1: { value: 1 }, t: { value: 0 }, W: { value: .6 }, R: { value: R }, L: { value: Q(0, 0, 0, -1) } }, G = this.g = new THREE.Group(), sten = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc }; G.visible = false; app.scene.add(G);
    const put = (geometry, material, order) => { const m = new THREE.Mesh(geometry, material); m.renderOrder = order; m.frustumCulled = false; m.raycast = () => { }; G.add(m); return m; }, full = 'varying vec2 s; void main(){ s=position.xy*2.; gl_Position=vec4(s,1.,1.); }', plane = new THREE.PlaneGeometry(1, 1);
    const mark = { colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp, side: THREE.DoubleSide };
    this.hole = put(new THREE.PlaneGeometry(DOOR.w, 20), new THREE.MeshBasicMaterial(mark), 10); this.hole.position.set(DOOR.x, FEET + 10, HALL.back); this.all = put(plane, new THREE.ShaderMaterial({ ...mark, depthFunc: THREE.LessEqualDepth, vertexShader: full, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' }), 10);
    put(plane, new THREE.ShaderMaterial({ ...sten, uniforms: U, depthFunc: THREE.AlwaysDepth, vertexShader: full, fragmentShader: SKY }), 11); const wipe = new THREE.ShaderMaterial({ ...sten, colorWrite: false, depthFunc: THREE.AlwaysDepth, vertexShader: full, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' }); put(plane, wipe, 13); put(plane, wipe, 15);
    const r = rng(1905), pal = [0x7a2420, 0x24483a, 0x25365e, 0x9a6a2c, 0x4a2a52, 0x2c3a40, 0x8a3f22, 0x3d5a2c].map(c => new THREE.Color(c)), kinds = [[shut(), 260, 0], [sheetGrid(4.2, 2.9, 12, [[0, 0, 1], [.09, 1, .95]]), 130, 1], [sheetGrid(1.5, 2.1, 6, [[0, 1, 1]]), 170, 2]];
    // the way home: the same door, standing by itself
    const D = DOOR.w / 2, wood = boxes([[0, 10, 0, DOOR.w, 19.8, .3, 0], [-D - .3, 10.3, 0, .6, 20.6, .7, 0], [D + .3, 10.3, 0, .6, 20.6, .7, 0], [0, 20.4, 0, DOOR.w + 1.2, .6, .7, 0], ...[-1.8, 1.8].flatMap(x => [[x, 4.4, 0, 2.6, 6.3, .5, 0], [x, 13.6, 0, 2.6, 8.9, .5, 0]])]);
    for (const [g, n, kind] of [...kinds, [wood, 1, 3]]) {
      const tint = [], way = [], mats = []; for (let i = 0; i < n; i++) {
        let p; if (kind === 3) p = A.clone(); else for (let k = 0; k < 40; k++) { const th = .16 + r() * 2.65, ph = r() * 6.2832, h = .06 + 1.25 * r() ** 1.5; p = mix(Q(Math.sin(th) * Math.sin(ph), 0, -Math.sin(th) * Math.cos(ph), Math.cos(th)), Math.cos(h), N, Math.sin(h)); const side = Math.abs(Math.sin(ph) * Math.sin(th)); if (!(h < .5 && side < .13) && p.w > -.93) break; }   // leave a clear way ahead
        const ax = []; for (const e of [Q(1, 0, 0, 0), N, Q(0, 0, 1, 0), A]) { const x = e.clone(); for (const q of [p, ...ax]) x.addScaledVector(q, -x.dot(q)); if (ax.length < 3 && x.length() > .2) ax.push(x.normalize()); } while (ax.length < 3) { const x = Q(r() - .5, r() - .5, r() - .5, r() - .5); for (const q of [p, ...ax]) x.addScaledVector(q, -x.dot(q)); ax.push(x.normalize()); }
        mats.push(...ax[0].toArray(), ...ax[1].toArray(), ...ax[2].toArray(), ...p.toArray()); const c = kind === 3 ? new THREE.Color(0x5a3420) : pal[Math.floor(r() * pal.length)], big = r() < .12 ? 2.4 : 1; tint.push(c.r, c.g, c.b, r()); way.push((kind === 2 ? 1 : .9 + r() * 1.1) * big, (r() - .5) * (kind === 1 ? .16 : .34), .5 + r());
      }
      g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 4)); g.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(way), 3));
      for (const mirror of [1, 0]) { const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...sten, uniforms: { ...U, kind: { value: kind }, mirror: { value: mirror } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, ...(mirror ? { blending: THREE.CustomBlending } : {}) }), n); m.instanceMatrix.array.set(mats); m.renderOrder = mirror ? 12 : 14; m.frustumCulled = false; m.raycast = () => { }; G.add(m); if (kind === 3) (this.home ||= []).push(m); }
    }
    G.traverse(o => o.layers.enable(1)); app.scene.traverse(o => { if (o.isLight) o.layers.enable(1); });
    app.room.leaf.traverse(o => { if (o.isMesh) { o.material.stencilRef = 1; o.material.stencilFunc = THREE.EqualStencilFunc; } });
  }
  get lit() { return this.app.room.ajar; }

  // ---- the door ----
  begin() { this.open = 1; this.drone(.4); this.app.sound.play('sash', { gain: .5, rate: .55 }); this.app.hint('That is not the hallway.', 5); }
  end() { this.open = 0; this.drone(0); }
  swing(to, sec) { const r = this.app.room, from = r.ajar; this.busy = true; return this.app.tween(sec, k => { r.ajar = from + (to - from) * k; }).then(() => { this.busy = false; }); }
  async door(on) { on ? this.begin() : this.end(); await this.swing(on ? 1 : 0, on ? 2 : 1); }
  through(x, z) { return this.lit > .6 && Math.abs(x - DOOR.x) < DOOR.w / 2 - 1.3 && z > HALL.back - 3; }

  enter() {
    if (this.app.visiting) { this.inside = false; return void this.app.stepOut(); }
    const a = this.app, w = a.walk; this.place(a.walk.pos.x, HALL.back + .9); this.inside = true; this.open = 0; this.white = .55; a.spot = null; a.card.hide(); a.drawer.close(); a.cam.layers.set(1); document.body.classList.add('dreaming'); for (const h of [a.rit.R, a.rit.L]) h?.g.traverse(o => o.layers.enable(1)); const c = a.rit.where !== 'tray'; a.rit.cig.traverse(o => (c ? o.layers.enable(1) : o.layers.disable(1))); a.rit.smoke.layers.enable(1); w.upright(); w.lean.set(0, 0, 0);
    this.drone(1); a.sound.play('wood', { gain: .5, rate: .7, delay: .5 }); a.sound.amb?.gain.setTargetAtTime(0, a.sound.ctx.currentTime, .6); a.music.out?.gain.setTargetAtTime(.02, a.sound.ctx.currentTime, .8); a.hint('Every way leads to the light.', 5);
  }
  leave() { const a = this.app; this.inside = false; this.drone(0); a.room.ajar = 0; this.open = 0; a.cam.layers.set(0); document.body.classList.remove('dreaming'); a.sound.levels(); a.music.level(); }
  back() { const a = this.app, w = a.walk; this.white = 1; this.leave(); w.pos.set(DOOR.x, w.pos.y, HALL.back - 3.4); w.yaw = 0; w.pitch = -.05; w.v.set(0, 0, 0); a.sound.play('wood', { gain: .8, rate: .8 }); a.hint('The study, as you left it.', 4); }
  // Too close to the light, and it was only sleep: you are in the chair, cheek on the desk.
  async wake() {
    if (!this.inside || this.waking) return; this.waking = true; const a = this.app, w = a.walk, D = this.night; this.white = 0; this.veil.style.opacity = 0; D.style.opacity = 1; this.leave(); w.unlock(); w.down.clear(); w.touch = null; w.on = w.moving = false; w.k = 0; w.cut(); w.v.set(0, 0, 0); w.dot.hidden = true; document.body.classList.remove('walking'); document.getElementById('b-walk').textContent = 'Stand up'; if (a.rit.where === 'hand') { a.rit.rest(); a.rit.R.g.visible = false; } if (a.rit.L) a.rit.L.g.visible = false;
    a.brk = null; a.spot = null; a.zoom = a.zoomT = 1; a.lx = a.ly = 0; this.nod = 1; a.sound.play('settle', { gain: 1, rate: .7, delay: .1 }); a.sound.play('inhale', { gain: 1.6, delay: .5 }); await a.pause(.9);
    const lid = (to, s) => { const f = +D.style.opacity; return a.tween(s, k => { D.style.opacity = f + (to - f) * k; }); }; if (!a.set.reduced) { await lid(.35, .5); await lid(1, .22); await a.pause(.35); } lid(0, 1.1); await a.pause(.7); await a.tween(a.set.reduced ? .3 : 2.6, k => { this.nod = 1 - k; }); this.nod = 0; a.sound.play('clink', { gain: .25, pan: .4 }); this.waking = false; a.hint('You fell asleep in the chair. The door is shut.', 7); a.focus();
  }
  // the view while your head is still on the desk
  slump(P1, P2, cam) { if (this.nod <= 0) return 0; const k = ease(this.nod); P1.lerp(this._a ||= new THREE.Vector3(.85, .72, 3.7), k); P2.lerp(this._b ||= new THREE.Vector3(-.5, .72, -.4), k); return k; }

  // ---- moving about ----
  // the point of the sphere under your feet, for a place in the room in front of the door
  place(x, z) { const b = (HALL.back - z) / R, r = -(x - DOOR.x) / R, T0 = Q(0, 0, -1, 0), S0 = Q(1, 0, 0, 0), F = mix(A, Math.cos(b), T0, -Math.sin(b)); this.T = mix(T0, Math.cos(b), A, Math.sin(b)); this.F = mix(F, Math.cos(r), S0, Math.sin(r)); this.S = mix(S0, Math.cos(r), F, -Math.sin(r)); }
  // one step along a great circle, carrying your sense of direction with you
  move(dx, dz) { const l = Math.hypot(dx, dz); if (l < 1e-6) return; const { F, S, T } = this, g = l * 1.12 / R, d = mix(S, -dx / l, T, dz / l), d2 = mix(d, Math.cos(g), F, -Math.sin(g)), df = mix(d2, 1, d, -1), s = S.dot(d), t = T.dot(d); mix(F, Math.cos(g), d, Math.sin(g), F); S.addScaledVector(df, s); T.addScaledVector(df, t); F.normalize(); S.addScaledVector(F, -S.dot(F)).normalize(); T.addScaledVector(F, -T.dot(F)).addScaledVector(S, -T.dot(S)).normalize(); }
  get gone() { return Math.acos(Math.max(-1, Math.min(1, this.F.w))); }          // how far from the door, 0 to pi
  atDoor() { if (!this.inside || this.gone * R > 13 || this.gone * R < .5) return false; const d = this.app.walk.dir, to = V.copy(A).addScaledVector(this.F, -A.dot(this.F)).normalize(), h = Math.hypot(d.x, d.z) || 1; return (-d.x * to.dot(this.S) + d.z * to.dot(this.T)) / h > .86; }

  update(dt) {
    const a = this.app, on = this.inside || this.lit > .002; this.white = Math.max(0, this.white - dt * .9); let w = ease(this.white); if (this.inside) { const g = this.gone; w = Math.max(w, ease(Math.max(0, Math.min(1, (g - (Math.PI - .72)) / .4)))); if (g > Math.PI - GLOW && !this.asking) { this.asking = true; a.arrive().then(y => { this.asking = false; if (!y) { if (a.net?.on) setTimeout(() => a.hint('You felt in your pocket, and it was empty. A friend\u2019s key would have taken you to their door.', 8), 9000); this.wake(); } }); } } if (w !== this.was) this.veil.style.opacity = this.was = w; this.g.visible = on; const lf = this.lit > .002; if (lf !== this.lf) { this.lf = lf; a.room.leaf.traverse(o => { if (o.isMesh) { o.renderOrder = lf ? 16 : 0; o.material.stencilWrite = lf; } }); } if (!on) return;
    this.all.visible = this.inside; this.hole.visible = !this.inside; for (const m of this.home) m.visible = this.inside; const c = a.cam; if (!this.inside) this.place(c.position.x, c.position.z);
    const { F, S, T } = this, h = (c.position.y - FEET) / R, eye = mix(F, Math.cos(h), N, Math.sin(h)), up = mix(F, -Math.sin(h), N, Math.cos(h)), e = c.matrixWorld.elements, rows = [0, 4, 8].map(i => mix(S, -e[i], up, e[i + 1]).addScaledVector(T, e[i + 2])); rows.push(eye); this.u.M.value.set(...rows.flatMap(v => v.toArray())); this.u.P0.value = c.projectionMatrix.elements[0]; this.u.P1.value = c.projectionMatrix.elements[5]; this.u.W.value = .62 * (this.inside ? Math.max(0, 1 - this.gone / .4) : 1); this.u.t.value += dt * (a.set.reduced ? .25 : 1);
  }
  // A chord that never quite settles, made of slow sines.
  drone(k) {
    const S = this.app.sound, c = S.ctx; if (!c) return; if (!this.pad) { if (!k) return; const g = this.pad = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 1500; g.connect(f).connect(S.master); [110, 164.8, 220.6, 277.2, 330.4, 415.3, 554.4, 831].forEach((hz, i) => { const o = c.createOscillator(), v = c.createGain(), l = c.createOscillator(), d = c.createGain(); o.frequency.value = hz; o.detune.value = (i % 3 - 1) * 5; v.gain.value = .045 / (1 + i * .35); l.frequency.value = .05 + i * .023; d.gain.value = v.gain.value * .8; l.connect(d).connect(v.gain); o.connect(v).connect(g); o.start(); l.start(); }); }
    this.pad.gain.setTargetAtTime(this.app.muted ? 0 : k * Math.min(1, this.app.set.roomVol * 1.6), c.currentTime, k ? 1.2 : .35);
  }
}
