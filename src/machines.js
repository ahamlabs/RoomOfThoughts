// Four typewriters. They share one mechanism and differ in shell, keyboard, type, touch and voice.
import * as THREE from 'three';
import { cv, tex, crinkle } from './textures.js';
import { PLATEN, PRINT, R, alongPlaten } from './sheet.js';

export const MACHINES = {
  harrow: {
    name: 'Harrow Standard', era: '1930s office upright', note: 'Black enamel, open frame, glass keys. Heavy, with a deep clack and a slow carriage.',
    face: 'elite', body: 0x0b0b0d, coat: 1, rough: .32, key: 0x101012, ring: 0xd8d4ca, legend: '#efe6cf', plate: '#d9b665', shape: 'round', open: true, bevel: .025,
    rows: [['234567890-', '"#$%_&\'()*'], ['qwertyuiop¼', 'QWERTYUIOP½'], ['asdfghjkl;¢', 'ASDFGHJKL:@'], ['zxcvbnm,./', 'ZXCVBNM,.?']],
    returnMs: 430, slideMs: 60, travel: .075, snd: { pitch: .82, body: 1.3, ping: 1, sharp: .8, bell: 1870 },
    base: [[1.7, .05], [1.7, .22], [.62, .56], [-1.1, .56], [-1.1, .05]],
    rail: [[1.72, .05], [1.72, .3], [1.5, .36], [.62, .84], [.42, 1.06], [-.12, 1.1], [-.3, .98], [-1.12, .98], [-1.12, .05]],
  },
  lido: {
    name: 'Lido Portable', era: '1950s travelling machine', note: 'Low, flat and quiet. Light keys, a quick return and clean Courier-style type.',
    face: 'courier', body: 0x4a7790, coat: .25, rough: .5, key: 0x1c1f22, legend: '#f2efe6', plate: '#f2efe6', shape: 'square', bevel: .05,
    rows: [['1234567890-', '!"#$%&\'()*_'], ['qwertyuiop½', 'QWERTYUIOP¼'], ['asdfghjkl;@', 'ASDFGHJKL:£'], ['zxcvbnm,./', 'ZXCVBNM?.+']],
    returnMs: 280, slideMs: 38, travel: .06, snd: { pitch: 1.22, body: .7, ping: .55, sharp: 1.15, bell: 2540 },
    base: [[1.62, .06], [1.66, .2], [.5, .5], [-1.18, .5], [-1.18, .06]],
    rail: [[1.66, .06], [1.68, .24], [.56, .74], [.5, .06]],
    hood: [[.52, .4], [.52, .86], [.06, 1.06], [-.2, 1.06], [-.27, .97], [-1.16, .9], [-1.2, .4]],
  },
  regent: {
    name: 'Regent Office', era: '1940s desk model', note: 'Crinkle-grey steel and chrome. Even, businesslike, with a bright ring at the margin.',
    face: 'cutive', body: 0x4a4a4c, coat: 0, rough: .78, crinkle: true, key: 0x551a1f, legend: '#f4ead6', plate: '#e9e2d2', shape: 'bowl', trim: true, bevel: .035,
    rows: [['234567890-=', '"#$%_&\'()*+'], ['qwertyuiop½', 'QWERTYUIOP¼'], ['asdfghjkl;\'', 'ASDFGHJKL:"'], ['zxcvbnm,./', 'ZXCVBNM,.?']],
    returnMs: 350, slideMs: 48, travel: .07, snd: { pitch: 1, body: 1, ping: .8, sharp: 1, bell: 2210 },
    base: [[1.7, .05], [1.74, .24], [.55, .55], [-1.18, .55], [-1.18, .05]],
    rail: [[1.74, .05], [1.76, .3], [.6, .8], [.5, .05]],
    hood: [[.56, .4], [.6, .78], [.42, .8], [.38, .98], [.1, 1.0], [.04, 1.1], [-.18, 1.1], [-.28, .97], [-1.16, .97], [-1.22, .4]],
  },
  alpine: {
    name: 'Alpine Deluxe', era: '1960s Swiss-style, QWERTZ', note: 'A round cream shell, brown keys and a soft, damped touch. The Z and Y are swapped on the machine only.',
    face: 'plain', body: 0xd8c9a0, coat: .5, rough: .42, key: 0x4d3022, legend: '#f6ecd2', plate: '#5a3a28', shape: 'square', bevel: .1,
    rows: [['1234567890\'', '+"*ç%&/()=?'], ['qwertzuiopü', 'QWERTZUIOPÜ'], ['asdfghjklöä', 'ASDFGHJKLÖÄ'], ['yxcvbnm,.-', 'YXCVBNM;:_']],
    returnMs: 320, slideMs: 55, travel: .065, snd: { pitch: .96, body: 1.1, ping: .3, sharp: .7, bell: 1490 },
    base: [[1.66, .1], [1.68, .22], [.5, .5], [-1.12, .5], [-1.12, .1]],
    rail: [[1.68, .1], [1.7, .26], [.6, .74], [.45, .1]],
    hood: [[.52, .42], [.5, .74], [.3, .92], [.0, 1.02], [-.24, .97], [-.9, .9], [-1.1, .76], [-1.14, .42]],
  },
};

function extrude(points, width, r, bevel, mat) {
  const s = new THREE.Shape(), n = points.length;
  points.forEach((p, i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    const cut = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(r, d * .45) / d; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    const A = cut(a), B = cut(b); i ? s.lineTo(...A) : s.moveTo(...A); s.quadraticCurveTo(...p, ...B);
  });
  const depth = width - bevel * 2, g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel * .6, bevelThickness: bevel, bevelSegments: 5, curveSegments: 8 });
  g.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
  return new THREE.Mesh(g, mat);
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);

export class Machine {
  constructor(id) {
    const S = this.spec = MACHINES[id]; this.id = id;
    const g = this.group = new THREE.Group(); this.car = new THREE.Group(); g.add(this.car);
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, ...o });
    const paint = this.paint = new THREE.MeshPhysicalMaterial({ color: S.body, roughness: S.rough, clearcoat: S.coat, clearcoatRoughness: .3, metalness: .1, envMapIntensity: 2 });
    if (S.crinkle) { paint.bumpMap = tex(crinkle(), { rep: [5, 5], srgb: false }); paint.bumpScale = 1.6; }
    const chrome = std(0xd9d7d2, { metalness: 1, roughness: .2 }), steel = std(0x8d8d8e, { metalness: 1, roughness: .42 }), dark = std(0x17171a, { metalness: .6, roughness: .55 }), rubber = std(0x121214, { roughness: .8 }), rib = std(0x0d0c0f, { roughness: .95, side: THREE.DoubleSide });
    const add = (m, parent = g, act) => { m.castShadow = m.receiveShadow = true; if (act) m.userData.act = act; parent.add(m); return m; };
    const box = (w, h, d, mat, x, y, z, parent, act) => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), parent, act); m.position.set(x, y, z); return m; };
    const rod = (r, l, mat, x, y, z, axis = 'x', parent, act, seg = 20) => { const c = new THREE.CylinderGeometry(r, r, l, seg); if (axis === 'x') c.rotateZ(Math.PI / 2); if (axis === 'z') c.rotateX(Math.PI / 2); const m = add(new THREE.Mesh(c, mat), parent, act); m.position.set(x, y, z); return m; };
    const plate = (text, size, w, h, colour) => { const c = cv(1024, Math.round(1024 * h / w), (x, W, H) => { x.fillStyle = colour; x.font = `${H * size}px "Limelight", "Cutive Mono", serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H / 2, W * .94); }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: .35, metalness: .3, emissive: 0xffffff, emissiveMap: tex(c), emissiveIntensity: .16 })); };

    // Shell
    add(extrude(S.base, 2.72, .06, S.bevel, paint));
    for (const x of [-1.4, 1.4]) add(extrude(S.rail, .16 + S.bevel, .1, Math.min(S.bevel, .05), paint)).position.x = x;
    this.lid = new THREE.Group(); g.add(this.lid);
    if (S.hood) {
      for (const x of [-1, 1]) add(extrude(S.hood, .94, .16, S.bevel, paint), this.lid, 'ribbon').position.x = x * 1.01;
      box(1.2, .2, .1, paint, 0, .62, .5);
      if (S.trim) for (const x of [-1.01, 1.01]) for (const y of [.86, .92]) box(.7, .018, .02, chrome, x, y, .435, this.lid);
    } else {
      box(2.7, .3, .06, paint, 0, .7, .46);
      const deco = plate('H A R R O W', .8, 1.7, .16, S.plate); deco.position.set(0, .74, .492); g.add(deco);
    }
    box(2.7, .5, .06, dark, 0, .76, -.24);                                   // back wall of the type basket
    const front = plate(S.name, .72, 1.5, .13, S.plate); front.position.set(0, S.base[0][1] + .085, S.base[1][0] + S.bevel * .62 + .012); front.rotation.x = -.04; g.add(front);
    for (const x of [-1.2, 1.2]) for (const z of [-1, 1.4]) rod(.09, .12, rubber, x, .05, z, 'y');

    // Type basket: every bar pivots on an arc whose axis passes through the print point, so all of them land there.
    const P = this.P = new THREE.Vector3(0, PRINT.y, PRINT.z), C = new THREE.Vector3(0, 1, 0), ax = C.clone().sub(P).normalize(), v = new THREE.Vector3(0, -ax.z, ax.y);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.3, .035, 8, 40, Math.PI), steel); arc.position.copy(C); arc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax); arc.rotateZ(Math.PI); this.seg = new THREE.Group(); g.add(this.seg); this.seg.add(arc);
    this.keys = []; this.map = new Map();
    const LEN = Math.hypot(P.distanceTo(C), .3), N = S.rows.reduce((a, r) => a + r[0].length, 0);
    const bar = new THREE.BoxGeometry(.012, LEN, .03).translate(0, LEN / 2, 0), slug = new THREE.BoxGeometry(.03, .07, .045).translate(0, LEN - .03, .02);
    const mg = merge([bar, slug]); this.bars = new THREE.InstancedMesh(mg, steel, N); this.bars.castShadow = true; this.bars.frustumCulled = false; this.seg.add(this.bars);

    // Keyboard
    const atlas = cv(1024, 1024, x => { x.fillStyle = S.legend; x.textAlign = 'center'; x.textBaseline = 'middle'; let i = 0; for (const [lo, up] of S.rows) for (let k = 0; k < lo.length; k++, i++) {
      const X = (i % 8) * 128 + 64, Y = Math.floor(i / 8) * 128 + 64, letter = lo[k].toUpperCase() === up[k] && lo[k] !== up[k];
      if (letter) { x.font = '600 70px "Courier Prime", monospace'; x.fillText(up[k], X, Y + 5); } else { x.font = '600 48px "Courier Prime", monospace'; x.fillText(up[k], X, Y - 21); x.fillText(lo[k], X, Y + 29); }
    } });
    const lm = new THREE.MeshStandardMaterial({ map: tex(atlas), transparent: true, roughness: .4, emissive: 0xffffff, emissiveMap: tex(atlas), emissiveIntensity: .12 });
    const capMat = new THREE.MeshPhysicalMaterial({ color: S.key, roughness: .42, clearcoat: S.shape === 'round' ? .8 : .3, clearcoatRoughness: .25 });
    const cap = S.shape === 'round' ? new THREE.CylinderGeometry(.072, .072, .03, 28) : S.shape === 'bowl' ? new THREE.CylinderGeometry(.086, .07, .055, 28) : squircle(.166, .155, .04);
    this.caps = new THREE.InstancedMesh(cap, capMat, N); this.caps.userData.act = 'key'; this.caps.castShadow = this.caps.receiveShadow = true;
    this.stems = new THREE.InstancedMesh(new THREE.BoxGeometry(.022, .3, .022).translate(0, -.16, 0), steel, N);
    if (S.ring) { this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(.076, .011, 8, 28).rotateX(Math.PI / 2), chrome, N); g.add(this.rings); }
    for (const m of [this.caps, this.stems, this.rings]) if (m) { m.frustumCulled = false; g.add(m); }
    const total = N; let i = 0; const topY = S.shape === 'round' ? .017 : S.shape === 'bowl' ? .029 : .042;
    S.rows.forEach(([lo, up], r) => {
      const pitch = .222, x0 = -((lo.length - 1) / 2) * pitch + [-.06, 0, .05, .0][r] * (lo.length > 10 ? .4 : 1);
      for (let k = 0; k < lo.length; k++, i++) {
        const pg = new THREE.PlaneGeometry(.13, .13).rotateX(-Math.PI / 2), uv = pg.attributes.uv;
        for (let q = 0; q < 4; q++) uv.setXY(q, ((i % 8) + uv.getX(q)) / 8, 1 - (Math.floor(i / 8) + 1 - uv.getY(q)) / 8);
        const leg = new THREE.Mesh(pg, lm); g.add(leg);
        const a = Math.PI * (.1 + .8 * i2bar(k, r, lo.length)), piv = C.clone().addScaledVector(new THREE.Vector3(1, 0, 0), -Math.cos(a) * .3).addScaledVector(v, Math.sin(a) * .3);
        const rest = new THREE.Vector3(-Math.cos(a) * .95, .16 + .2 * (1 - Math.sin(a)), 1).normalize(), hit = P.clone().sub(piv).normalize();
        this.keys.push({ i, lo: lo[k], up: up[k], x: x0 + k * pitch, y: .79 - r * .088, z: .68 + r * .222, leg, topY, press: 0, down: false, bar: 0, barV: 0, piv, qa: new THREE.Quaternion().setFromUnitVectors(UP, rest), qb: new THREE.Quaternion().setFromUnitVectors(UP, hit) });
        const key = this.keys[i]; this.map.set(lo[k], key); if (!this.map.has(up[k])) this.map.set(up[k], key);
      }
    });
    function i2bar(k, r, len) { return (k * 4 + r + .5) / (len * 4 + 1); }
    if (!this.map.has('1')) this.map.set('1', this.map.get('l'));              // the old habit: lowercase L is the figure one
    this.keys.forEach(k => { this._key(k); this._bar(k); });
    const special = (w, x, y, z, act, d = .13) => { const m = add(new THREE.Mesh(squircle(w, d, .045), capMat), g, act); m.position.set(x, y, z); m.userData.home = y; m.rotation.x = .12; return m; };
    this.space = special(1.45, 0, .425, 1.56, 'space', .12); this.shiftL = special(.2, -1.2, .526, 1.346, 'shift'); this.shiftR = special(.2, 1.2, .526, 1.346, 'shift');
    for (const m of [this.space, this.shiftL, this.shiftR]) { m.userData.p = 0; m.userData.t = 0; }

    // Ribbon: two spools, a run of ribbon to each side, and the guide that lifts it as a letter lands
    this.spools = [-1, 1].map(s => {
      const o = new THREE.Group(); o.position.set(s * .92, S.open ? 1.1 : .82, .1); g.add(o);
      rod(.23, .015, chrome, 0, .055, 0, 'y', o, 'ribbon', 36); rod(.23, .015, steel, 0, -.055, 0, 'y', o, 'ribbon', 36);
      const w = rod(.2, .09, rib, 0, 0, 0, 'y', o, 'ribbon', 36); rod(.035, .16, chrome, 0, .02, 0, 'y', o, 'ribbon'); for (let k = 0; k < 3; k++) { const h = rod(.028, .004, dark, Math.cos(k * 2.09) * .13, .064, Math.sin(k * 2.09) * .13, 'y', o); h.castShadow = false; }
      return Object.assign(o, { wound: w, home: o.position.y });
    });
    for (const s of [-1, 1]) {
      const A = new THREE.Vector3(s * .74, this.spools[0].home, -.02), B = new THREE.Vector3(s * .13, PRINT.y - .085, PRINT.z + .035), rg = new THREE.BufferGeometry(), h = .036;
      rg.setAttribute('position', new THREE.Float32BufferAttribute([A.x, A.y + h, A.z, A.x, A.y - h, A.z, B.x, B.y + h, B.z, B.x, B.y - h, B.z], 3)); rg.setIndex([0, 1, 2, 2, 1, 3]); rg.computeVertexNormals(); add(new THREE.Mesh(rg, rib)); if (S.open) box(.05, .08, .05, chrome, s * .74, A.y, -.02);
    }
    this.vib = new THREE.Group(); g.add(this.vib); this.vib.position.set(0, PRINT.y - .085, PRINT.z + .035);
    const strip = add(new THREE.Mesh(new THREE.PlaneGeometry(.26, .072), rib), this.vib); strip.rotation.x = -.3; for (const s of [-1, 1]) box(.014, .1, .012, chrome, s * .075, 0, .008, this.vib);
    for (const s of [-1, 1]) { const m = box(.34, .05, .008, steel, s * .31, PRINT.y - .055, PRINT.z + .022); m.rotation.x = -.25; }

    // Carriage
    const c = this.car, W = 2.5;
    this.platen = rod(R, W, rubber, 0, PLATEN.y, PLATEN.z, 'x', c, 'roller', 48);
    this.knobs = [-1, 1].map(s => { const k = new THREE.Group(); k.position.set(s * (W / 2 + .2), PLATEN.y, PLATEN.z); c.add(k); rod(.045, .3, chrome, -s * .1, 0, 0, 'x', k); const q = rod(S.open ? .19 : .17, .15, rubber, 0, 0, 0, 'x', k, 'knob', 28); q.userData.side = s; for (let n = 0; n < 14; n++) { const a = n / 14 * 6.283, r = S.open ? .19 : .17, b = box(.14, .022, .022, rubber, 0, Math.cos(a) * r, Math.sin(a) * r, k, 'knob'); b.rotation.x = a; b.castShadow = false; } rod(.1, .16, S.open ? chrome : paint, s * .004, 0, 0, 'x', k, 'knob', 28); return k; });
    box(2.75, .07, .46, dark, 0, 1.03, -.72, c, 'carriage'); rod(.03, 2.9, steel, 0, 1.03, -.44, 'x', c, 'carriage'); rod(.03, 2.9, steel, 0, 1.03, -1, 'x', c);
    const end = [[-.3, 1.0], [-.29, 1.3], [-.42, 1.5], [-.72, 1.52], [-.98, 1.3], [-1.0, 1.0]];
    for (const s of [-1, 1]) add(extrude(end, .09, .1, .02, S.open ? dark : paint), c, 'carriage').position.x = s * (W / 2 + .05);
    // paper table behind the sheet, with the maker's name
    const [ty, tz] = alongPlaten(.09, 0), table = new THREE.Group(); table.position.set(0, ty - .03, tz - .075); table.rotation.x = -.5; c.add(table);
    const tb = add(new THREE.Mesh(roundRect(2.34, S.open ? .5 : .56, .08, .02), S.open ? dark : paint), table); tb.position.y = S.open ? .36 : .38; const nm = plate(S.name.toUpperCase(), .62, 1.5, .16, S.plate); nm.position.set(0, S.open ? .47 : .52, .026); table.add(nm);
    // margin scale and bail
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .034), new THREE.MeshStandardMaterial({ map: tex(cv(2048, 30, (x, w, h) => { x.fillStyle = '#d8d3c4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1a18'; x.font = '15px monospace'; for (let i = 0; i <= 90; i++) { const X = i / 90 * (w - 40) + 20; x.fillRect(X, i % 5 ? 22 : 16, 2, 20); if (i % 10 === 0 && i) x.fillText(i, X - 9, 13); } })), metalness: .3, roughness: .5 }));
    this.bail = new THREE.Group(); this.bail.position.set(0, PLATEN.y + .06, PLATEN.z - .06); c.add(this.bail); this.bailT = this.bailA = 0;
    { const [by, bz] = alongPlaten(.36, .035), y = by - PLATEN.y - .06, z = bz - PLATEN.z + .06; rod(.014, 2.42, chrome, 0, y, z, 'x', this.bail, 'bail'); this.rollers = [-.62, .62].map(x => rod(.034, .11, rubber, x, y, z, 'x', this.bail, 'bail')); sc.position.set(0, y - .034, z + .001); sc.rotation.x = -.5; sc.userData.act = 'bail'; this.bail.add(sc);
      for (const s of [-1, 1]) { const m = box(.02, Math.hypot(y, z) + .02, .04, chrome, s * 1.2, y / 2, z / 2, this.bail, 'bail'); m.rotation.x = Math.atan2(z, y); } }
    // return lever, left; paper release, right
    this.lever = new THREE.Group(); this.lever.position.set(-(W / 2 + .1), PLATEN.y + .17, PLATEN.z + .05); c.add(this.lever);
    const tube = new THREE.CatmullRomCurve3([[0, 0, 0], [-.12, .05, .12], [-.3, .09, .32], [-.4, .12, .58]].map(a => new THREE.Vector3(...a)));
    add(new THREE.Mesh(new THREE.TubeGeometry(tube, 20, .026, 10), chrome), this.lever, 'lever'); const tip = add(new THREE.Mesh(new THREE.SphereGeometry(.05, 16, 12), chrome), this.lever, 'lever'); tip.position.set(-.4, .12, .58); tip.scale.set(.7, 1, 1.5);
    const grab = new THREE.Mesh(new THREE.BoxGeometry(.5, .25, .75), new THREE.MeshBasicMaterial({ visible: false })); grab.position.set(-.22, .06, .3); grab.userData.act = 'lever'; this.lever.add(grab);
    this.rel = new THREE.Group(); this.rel.position.set(W / 2 - .02, PLATEN.y + .22, PLATEN.z - .12); c.add(this.rel); this.relT = this.relA = 0;
    { const m = box(.035, .3, .05, chrome, 0, .13, 0, this.rel, 'release'); m.rotation.x = -.2; const t = rod(.055, .05, chrome, 0, .29, -.03, 'x', this.rel, 'release'); const gr = new THREE.Mesh(new THREE.BoxGeometry(.24, .45, .3), new THREE.MeshBasicMaterial({ visible: false })); gr.position.y = .18; gr.userData.act = 'release'; this.rel.add(gr); }

    this.carX = this.carT = 0; this.carFrom = 0; this.carP = 1; this.carDur = .05; this.shake = 0; this.lift = 0; this.shiftOn = false; this.segY = 0; this.leverA = 0; this.t = 0; this.wear = 0; this.roll = 0; this.active = new Set();
  }

  keyFor(ch) {
    return this.map.get(ch) || this.map.get(ch.toLowerCase()) || this.keys[ch.codePointAt(0) % this.keys.length];
  }
  _key(k) {
    const y = k.y - k.press * this.spec.travel; Q.setFromAxisAngle(V.set(1, 0, 0), .12 + k.press * .05);
    M4.compose(new THREE.Vector3(k.x, y, k.z), Q, ONE); for (const m of [this.caps, this.stems, this.rings]) if (m) { m.setMatrixAt(k.i, M4); m.instanceMatrix.needsUpdate = true; }
    k.leg.quaternion.copy(Q); k.leg.position.set(0, k.topY, 0).applyQuaternion(Q).add(V.set(k.x, y, k.z));
  }
  _bar(k) { Q.slerpQuaternions(k.qa, k.qb, Math.max(0, Math.min(1, k.bar))); M4.compose(k.piv, Q, ONE); this.bars.setMatrixAt(k.i, M4); this.bars.instanceMatrix.needsUpdate = true; }

  press(k, hold = false) { k.down = hold; k.t = 1; this.active.add(k); }
  release(k) { k.down = false; }
  strike(k, force = 1) { k.barT = .034; this.active.add(k); this.liftT = 1; this.shake = Math.min(1, this.shake + .5 * force); }
  tapSpace() { this.space.userData.t = 1; }
  setShift(on) { this.shiftOn = on; }
  slide(x, dur, ease = 'out') { this.carFrom = this.carX; this.carT = x; this.carP = 0; this.carDur = Math.max(.001, dur); this.carEase = ease; }

  update(dt) {
    this.t += dt;
    for (const k of this.active) {
      if (k.t > 0) { k.press = Math.min(1, k.press + dt / .028); if (k.press >= 1 && !k.down) k.t = 0; } else k.press = Math.max(0, k.press - dt / .075);
      if (k.barT > 0) { k.barT -= dt; k.bar = Math.min(1, k.bar + dt / .034); } else k.bar = Math.max(0, k.bar - dt / .085);
      this._key(k); this._bar(k); if (!k.press && !k.bar && !k.t && !(k.barT > 0)) this.active.delete(k);
    }
    for (const m of [this.space, this.shiftL, this.shiftR]) { const u = m.userData, on = m !== this.space && this.shiftOn; if (u.t > 0 || on) { u.p = Math.min(1, u.p + dt / .03); if (u.p >= 1) u.t = 0; } else u.p = Math.max(0, u.p - dt / .08); m.position.y = u.home - u.p * .06; }
    this.segY += ((this.shiftOn ? -.045 : 0) - this.segY) * Math.min(1, dt * 30); this.seg.position.y = this.segY;
    if (this.liftT > 0) { this.liftT -= dt / .045; this.lift = Math.min(1, this.lift + dt / .02); } else this.lift = Math.max(0, this.lift - dt / .06); this.vib.position.y = PRINT.y - .085 + this.lift * .085;
    if (this.carP < 1) { this.carP = Math.min(1, this.carP + dt / this.carDur); const p = this.carP, e = this.carEase === 'in' ? p * p * (2.2 - 1.2 * p) : 1 - (1 - p) ** 3; this.carX = this.carFrom + (this.carT - this.carFrom) * e; }
    this.car.position.x = this.carX;
    this.leverA = Math.max(0, this.leverA - dt * 3.4); this.lever.rotation.y = -Math.sin(Math.min(1, this.leverA) * Math.PI) * .55;
    this.bailA += (this.bailT - this.bailA) * Math.min(1, dt * 12); this.bail.rotation.x = this.bailA * .85;
    this.relA += (this.relT - this.relA) * Math.min(1, dt * 14); this.rel.rotation.x = this.relA * .8;
    this.shake *= Math.exp(-dt * 26); this.group.position.y = Math.sin(this.t * 190) * this.shake * .006; this.group.position.z = Math.cos(this.t * 160) * this.shake * .004;
  }
  turn(dFeed) { const a = dFeed / R; this.roll += a; this.platen.rotation.x = -this.roll; for (const k of this.knobs) k.rotation.x = -this.roll; for (const r of this.rollers) r.rotation.x = this.roll * 4; }
  setRibbon(wear, step = 0) { const a = Math.sqrt(.28 + .72 * (1 - wear)), b = Math.sqrt(.28 + .72 * wear); this.spools[0].wound.scale.set(a, 1, a); this.spools[1].wound.scale.set(b, 1, b); for (const s of this.spools) s.rotation.y += step; }
  dispose() { this.group.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); this.group.removeFromParent(); }
}

function merge(gs) {
  const pos = [], nor = [], idx = []; let b = 0;
  for (const g of gs) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + b); b += g.attributes.position.count; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx); return o;
}
function rr(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export const roundRect = (w, h, r, d) => new THREE.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 });
export function squircle(w, h, d) { const b = .014, g = new THREE.ExtrudeGeometry(rr(w - b * 2, h - b * 2, Math.min(w, h) * .32), { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -(d / 2) + b).rotateX(-Math.PI / 2).translate(0, d / 2, 0); return g; }
