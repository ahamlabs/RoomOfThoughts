// The desk. One writing state (pages of strikes) drives the paper, the machine and the sound.
import * as THREE from 'three';
import { ASIDE, Still, fuse, heat, warm } from './smooth.js';
import { Pace } from './pace.js';
import { TIERS, Lamps, cardName, recall, learn, drawnBySoftware } from './tiers.js';
import { Cat } from './cat.js';
import { Typist, createPage, SIZES, UNIT, HALF, colW, limitOf, lastRow, textOf, KIND } from './engine.js';
import { MODES, setup, opening, setElement, nextElement, ELEMENTS } from './modes.js';
import { paintPage, drawStrike, fontList, PAPERS, rng } from './ink.js';
import { Sheet, FEED_IN, PRINT } from './sheet.js';
import { Machine, MACHINES } from './machines.js';
import { Room, ROOMS } from './room.js';
import { Post } from './post.js';
import { Sound } from './sound.js';
import { Drawer, Card } from './ui.js';
import { DEFAULTS, load, save, durable, files } from './store.js';
import { Shelf, OpenBook, BOXES } from './library.js';
import { Rituals } from './rituals.js';
import { Music, Devices } from './music.js';
import { Spotify, canSpotify } from './spotify.js';
import { study, SPOTS, STARTERS } from './study.js';
import { Walker } from './walk.js';
import { setSkin, wearHands } from './hands.js';
import { safeLooks, BODIES } from './person.js';
import { Dream } from './dream.js';
import { Phone } from './phone.js';
import { Cats } from './cats.js';
import { house } from './house.js';
import { live } from './live.js';
import { toTxt, toMarkdown } from './text.js';
import { buildPdf } from './pdf.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), wait = s => new Promise(r => setTimeout(r, s * 1000));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const STACK = { x: -3.05, z: .95 }, PILE = { x: 3.75, z: .95 }, HOLD = new THREE.Vector3(0, 2.62, 1.3), TILT = 1.13;
const SHOTS = [[[2.9, 4.6, 10.6], [-1.3, 1.35, -1]], [[0, 5.4, 6.7], [0, .75, 0]], [[0, 3.4, 4.25], [0, 1.27, -.18]], [[0, 2.75, 2.35], [0, 1.52, -.45]]];
const id2 = s => { let h = 5; for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; };

class App {
  constructor() {
    this.set = structuredClone(DEFAULTS); this.pages = []; this.page = null; this.state = 'none'; this.queue = []; this.tweens = new Set(); this.pend = []; this.held = new Map(); this.until = 0; this.nextAt = 0; this.zoom = this.zoomT = 0; this.sound = new Sound(); this.durable = true;
    this.typist = new Typist(); this.mouse = new THREE.Vector2(); this.look = new THREE.Vector2(); this.time = 0; this.feed = this.feedT = 0; this.skew = 0; this.pile = new Map(); this.shift = false; this.files = files; this.books = []; this.records = []; this.window = this.windowT = 0; this.music = new Music(this); this.spotify = canSpotify() ? new Spotify(this) : null;
  }
  // Kept on this computer so it opens without a connection, and installable like any other program.
  install() {
    if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').then(async () => { await navigator.serviceWorker.ready; await wait(20); if (navigator.connection?.saveData) return; for (const u of (await fetch('shell.json').then(r => r.json())).later) if (!(await caches.match(new URL(u, location.href).href))) { await fetch(u).then(r => r.arrayBuffer()).catch(() => { }); await wait(.4); } }).catch(() => { }); const b = $('b-install'); addEventListener('beforeinstallprompt', e => { e.preventDefault(); b.hidden = false; b.onclick = async () => { b.hidden = true; e.prompt(); await e.userChoice.catch(() => { }); }; }); addEventListener('appinstalled', () => { b.hidden = true; navigator.storage?.persist?.().catch(() => { }); });
  }
  async boot() {
    this.install();
    const canvas = $('scene'); canvas.classList.add('dark'); let low = false; try { low = localStorage.getItem('tw-low') === '1'; } catch { }          // only the plainest look needs the canvas itself to smooth edges
    try { this.r = new THREE.WebGLRenderer({ canvas, antialias: low, stencil: true, powerPreference: 'high-performance' }); } catch { $('arrive-note').textContent = 'This desk is drawn in 3D, and this browser has 3D graphics (WebGL) turned off. Turn on hardware acceleration, or open the page in another browser.'; $('sit').hidden = true; return; }
    const r = this.r; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x070504); this.cam = new THREE.PerspectiveCamera(36, 1, .1, 140);
    const old = await load(); this.durable = durable;
    if (old?.set) { Object.assign(this.set, old.set, { fields: { ...DEFAULTS.fields, ...old.set.fields }, things: { ...DEFAULTS.things, ...old.set.things } }); }
    if (calm) this.set.reduced = true;
    await Promise.race([Promise.all(fontList.concat('40px Limelight', '600 40px "Courier Prime"', '40px "EB Garamond"').map(f => document.fonts.load(f).catch(() => { }))), wait(3.5)]);
    this.pages = Array.isArray(old?.pages) ? old.pages : [this.welcome()];
    this.room = new Room(this.scene, r); this.room.onThunder = d => this.sound.thunder(d); this.room.apply(this.set, true); if (this.set.lampAt) this.room.lamp.position.set(this.set.lampAt[0], 0, this.set.lampAt[1]); this.room.lampOn = false;
    this.post = new Post(r, this.scene, this.cam); this.ray = new THREE.Raycaster(); this.ray.layers.enable(ASIDE); this.pace = new Pace(this, this.set.sharp); heat(r, this.cam, this.scene, () => (this.quality > 0 ? this.post.room : null)); this.card3 = cardName(r.getContext()); this.tier = this.wantTier(); this.quality = this.tier ? 2 : 0; this.buildStack(); this.setMachine(this.set.machine); this.syncTypist();
    this.books = Array.isArray(old?.books) ? old.books : structuredClone(STARTERS); this.records = Array.isArray(old?.records) ? old.records : []; this.syncRecords(); this.readRoot = new THREE.Group(); this.scene.add(this.readRoot); this.walk = new Walker(this); if (!this.set.hands2) { this.set.hands2 = 1; this.set.skin = 'own'; } setSkin(this.set.skin); { const w = safeLooks(this.set.looks).body; wearHands(w, BODIES[w].skin); } this.rit = new Rituals(this); this.dream = new Dream(this);  this.devices = new Devices(this); this.shelf = new Shelf(this.scene, this.room.brass); this.obook = new OpenBook(this.readRoot); this.card = new Card($('card'), this); this.syncShelf(); this.scanLocal();
    this.pileG = new THREE.Group(); this.scene.add(this.pileG); this.drawer = new Drawer($('drawer'), this); this.cats = new Cats(this); this.phone = null; this.openHouse(); this.phone = new Phone(this); this.lamps = new Lamps(this.scene); this.setTier(this.tier);
    const cur = this.pages.find(p => p.id === old?.current); if (cur) this.mount(cur); this.syncPile(); this.sound.voice = MACHINES[this.set.machine].snd; this.sound.scape = this.set.scape; this.sound.vol = { machine: this.set.machineVol, room: this.set.roomVol };
    addEventListener('resize', () => this.resize()); this.resize(); this.listen(); this.last = performance.now(); r.setAnimationLoop(n => { if (n - this.last < 10.5) return; this.frame(n); });       // a fast screen gets every second picture; the rest would only make heat
    this.settle(); await warm(this.scene, 9000); await wait(.1); canvas.classList.remove('dark'); const b = $('sit'); b.disabled = false; if (drawnBySoftware(this.card3)) $('arrive-note').textContent = 'This browser is drawing without your graphics card, so the room will be slow. In its settings, under System, turn on graphics acceleration and start the browser again.'; b.textContent = cur ? 'Return to the desk' : 'Sit down at the desk'; b.onclick = () => this.sit(); b.focus({ preventScroll: true });
  }
  welcome() {
    const p = createPage({ title: 'How this desk works', machine: 'lido', face: 'courier', paper: 'cream', tm: 9, spacing: 3 }), t = new Typist({ rand: rng(77) }); t.page = p;
    const text = ['HOW THIS DESK WORKS', 'Take a sheet from the stack on your left and drag it to the machine. Then type, on your own keyboard.', 'When the bell rings you are near the margin. Press Enter, or pull the chrome lever, to bring the carriage back.', 'To take a page out, pull the release lever at the right end of the carriage and lift the sheet. Ctrl and Enter does all of it, and feeds in a clean one.', 'Arrow keys slide the carriage and turn the roller. Page Up and Page Down go through your pages. Ctrl S saves, Ctrl E opens the library, Ctrl P renders a PDF.', 'Your finished pages and your books live on the shelf to the right. Click a book to read it, or drop a PDF or EPUB anywhere in the room.', 'Most things here can be touched: the lamp, the window, the radio, the record player, the coffee pot, the ashtray, the clock.'].join('\n\n');
    [...text].forEach((c, i) => t.type(c, c === ' ' ? (text.slice(i + 1).match(/^\S+/) || [''])[0].length : null)); return p;
  }

  // ---- arrival ----
  async sit() {
    if (!document.body.classList.contains('arriving')) return; document.body.classList.remove('arriving'); this.sound.start(); this.focus(); this.zoomT = 1; await wait(.9);
    const L = this.room.goal.lamp; this.sound.play('click', { pan: -.5 }); this.room.lampOn = L > 0; this.music.resume(); this.spotify?.returning(); if (this.page) { this.zoomT = 2; this.hint('Your page is where you left it.'); } else this.hint('Take a sheet from the stack on the left, and drag it to the typewriter.', 14);
  }
  hint(s, sec = 5) { const h = $('hint'); if (!this.set.hints) return; h.textContent = s; h.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => h.classList.remove('on'), sec * 1000); }
  focus() { if (!matchMedia('(pointer:coarse)').matches) $('keys').focus({ preventScroll: true }); }

  // ---- settings ----
  syncTypist() { const s = this.set; Object.assign(this.typist.o, { auto: s.auto, correction: s.correction, ink: s.ink, wear: s.wear, dirt: s.dirt, ribbonLife: s.ribbonLife, faults: s.faults, weight: s.weight, machine: s.machine, face: this.face() }); }
  face() { return this.set.face === 'machine' ? MACHINES[this.set.machine].face : this.set.face; }
  change(k, v) {
    const s = this.set; s[k] = v; if (k === 'machine') { this.setMachine(v); this.sound.setVoice(MACHINES[v].snd); this.sound.play('stop', { gain: .8 }); }
    if (['light', 'lampLevel', 'rain', 'thunder', 'fire', 'flicker', 'dust', 'view', 'desk', 'lampStyle', 'blotter', 'things', 'wall', 'curtain'].includes(k)) { this.room.apply(s); this.rit.show(); if (this.stand) this.room.extras.clock.visible = false; } if (k === 'musicVol') this.music.level(); if (k === 'machineVol' || k === 'roomVol') { this.sound.vol = { machine: s.machineVol, room: s.roomVol }; this.sound.levels(); if (k === 'machineVol') this.sound.play('key'); $('b-mute').setAttribute('aria-pressed', false); $('b-mute').textContent = 'Mute'; this.muted = false; this.music.level(); }
    if (k === 'scape') { this.sound.setScape(v); if (v === 'fire' && !s.fire) this.change('fire', true); } if (k === 'rain' && v && s.scape === 'silence') this.change('scape', 'rain'); if (k === 'paper' || k === 'stack') this.buildStack(); if (k === 'skin') setSkin(v); if (k === 'cats') this.cats.sync(); if (k === 'quality') { try { localStorage.setItem('tw-low', v === 'low' ? '1' : '0'); } catch { } this.pace.last = false; this.pace.s = 1; this.setTier(this.wantTier()); } if (k === 'mode') { if (v === 'manuscript') s.spacing = 4; }
    this.syncTypist(); this.dirty(); if (!this.visiting) this.tellLook?.();
  }
  dirty() { if (this.visiting) return; clearTimeout(this.st); this.st = setTimeout(() => this.saveNow(), 500); }
  async saveNow() { clearTimeout(this.sh3); if (this.net?.s?.keys?.length) this.sh3 = setTimeout(() => this.refreshDocs?.(), 4000); const H = this.visiting?.home, s = { ...(H?.set || this.set), wear: this.typist.o.wear, dirt: this.typist.o.dirt }; delete s.reduced; const strip = p => { const { nextStep, ...q } = p; return q; }; return this.durable = await save({ set: s, pages: (H || this).pages.map(strip), books: (H || this).books, records: (H || this).records, current: H ? H.page?.id : ['loaded', 'loose'].includes(this.state) ? this.page?.id : null }); }
  // While standing, whatever you read is held up in front of your eyes instead of over the desk.
  readFrame() { const r = this.readRoot; if (!this.walk.on) { r.position.set(0, 0, 0); r.quaternion.identity(); r.scale.setScalar(1); r.updateMatrixWorld(true); return; } const n = new THREE.Vector3(0, Math.cos(TILT), Math.sin(TILT)), eye = HOLD.clone().addScaledVector(n, 4.7); eye.y -= .1; const at = HOLD.clone(); at.y -= .14; const A = new THREE.Matrix4().lookAt(eye, at, new THREE.Vector3(0, 1, 0)).setPosition(eye), w = this.walk, B = new THREE.Matrix4().lookAt(w.eye, w.eye.clone().add(w.dir), new THREE.Vector3(0, 1, 0)).setPosition(w.eye), s = .28; B.multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(A.invert()); B.decompose(r.position, r.quaternion, r.scale); r.updateMatrixWorld(true); }
  setRoom(id) { const r = ROOMS[id].set; this.set.room = id; for (const [k, v] of Object.entries(r)) this.change(k, v); if (this.set.fire !== r.fire) this.change('fire', r.fire); this.drawer.draw(); }
  async action(id) {
    if (id === 'docs') return this.docsCard(); if (id === 'word') return this.pickFiles('.docx'); if (id === 'shelf') return this.goShelf(); if (id === 'bring') return this.pickFiles('.pdf,.epub,.docx,.txt,.md,.markdown');
    if (id === 'ribbon') return this.changeRibbon(); if (id === 'clean') return this.cleanType();
    if (id === 'envelope') { this.drawer.close(); return this.nextSheet({ mode: 'letter', size: 'envelope', title: 'Envelope', tm: 5, lm: 4, rm: 3, bm: 2, spacing: 2, paper: 'cream' }); }
    if (id === 'chapter') { this.drawer.close(); const n = 1 + this.pages.filter(p => p.chapter).length; return this.nextSheet({ chapter: n }); }
    if (id.startsWith('save-')) return this.export(id.slice(5));
  }

  // ---- machine ----
  setMachine(id) { this.m?.dispose(); const m = this.m = new Machine(id); this.scene.add(m.group); m.setRibbon(this.typist.o.wear); m.carX = m.carT = this.page && this.state !== 'none' ? this.colX() : 0; if (this.sheet && this.state === 'loaded') this.posePaper(); }
  colX(p = this.page) { return SIZES[p.size].w / UNIT / 2 - (p.cur.c + .5) * colW(p) / UNIT; }
  feedOf(p = this.page) { return (p.cur.r * HALF - 9) / UNIT; }
  async changeRibbon() {
    if (this.busyRibbon) return; this.busyRibbon = true; const m = this.m; this.drawer.close(); this.zoomT = Math.max(this.zoomT, 2); this.sound.play('ratchet'); const L = m.lid.children.length ? .5 : 0;
    await this.tween(.5, k => { m.lid.position.set(0, k * .55 * (L ? 1 : 0), k * .5 * (L ? 1 : 0)); m.lid.rotation.x = k * L; }); this.sound.play('shift');
    await this.tween(.6, k => m.spools.forEach((s, i) => { s.position.y = s.home + k * .9; s.position.x = (i * 2 - 1) * (.92 + k * .5); s.rotation.z = -(i * 2 - 1) * k * .4; s.rotation.y += .1; }));
    this.typist.o.wear = this.set.wear = 0; m.setRibbon(0); this.sound.play('settle'); await this.tween(.6, k => m.spools.forEach((s, i) => { s.position.y = s.home + (1 - k) * .9; s.position.x = (i * 2 - 1) * (.92 + (1 - k) * .5); s.rotation.z = -(i * 2 - 1) * (1 - k) * .4; })); this.sound.play('shift'); this.sound.play('click', { delay: .12 });
    await this.tween(.45, k => { const q = 1 - k; m.lid.position.set(0, q * .55 * (L ? 1 : 0), q * .5 * (L ? 1 : 0)); m.lid.rotation.x = q * L; }); this.sound.play('stop', { gain: .5 }); this.busyRibbon = false; this.hint('Fresh ribbon.'); this.dirty();
  }
  async cleanType() { if (this.cleaning) return; this.cleaning = true; this.drawer.close(); this.zoomT = 2; const m = this.m; this.sound.play('brush'); const b = [...m.keys].sort((p, q) => p.piv.x - q.piv.x); for (let i = 0; i < b.length; i++) { b[i].barT = .11; b[i].t = 1; m.active.add(b[i]); if (i % 14 === 13) this.sound.play('brush', { gain: .8 }); await wait(.026); } this.typist.o.dirt = this.set.dirt = 0; this.cleaning = false; this.hint('The type is clean.'); this.dirty(); }

  // ---- paper ----
  pause(s) { return this.tween(s, () => { }); }
  findIn(p) { if (p._n !== p.strikes.length) Object.defineProperties(p, { _n: { value: p.strikes.length, writable: true, configurable: true, enumerable: false }, _t: { value: ((p.title || '') + ' ' + MODES[p.mode].name + ' ' + textOf(p)).toLowerCase(), writable: true, configurable: true, enumerable: false } }); return p._t; }
  tween(sec, f) { return new Promise(done => this.tweens.add({ t: 0, sec: Math.max(.001, sec), f, done })); }
  makeSheet(p, worn = false) { const s = new Sheet(p.size); s.setPage(p, paintPage(p, { worn })); this.scene.add(s.obj); return s; }
  freshPage(o = {}) {
    const s = this.set, mode = o.mode || s.mode, prev = this.pages.filter(p => p.mode === mode && !p.archived && (mode === 'manuscript' || mode === 'script') && p.title === (s.fields.title || '')).length;
    const base = { mode, paper: s.paper, size: s.size, pitch: s.pitch, vintage: s.vintage, spacing: s.spacing, lm: s.lm, rm: s.rm, machine: s.machine, face: this.face() }, su = setup(mode, s.fields, new Date(), prev + 1); if (s.lm !== DEFAULTS.lm) delete su.lm; if (s.rm !== DEFAULTS.rm) delete su.rm; return createPage({ ...base, ...su, ...o });
  }
  wire(p) { if (p.mode === 'script') { p.nextStep = q => ELEMENTS[q.el].gap; if (!p.el) p.el = 'action'; } }
  posePaper() { this.sheet.pose(this.sheet.inMachine(this.feed, 0, this.skew, this.state === 'loose' ? .012 : 0)); }
  mount(p) { this.page = this.typist.page = p; this.wire(p); this.sheet = this.makeSheet(p); this.state = 'loaded'; this.feed = this.feedT = this.feedOf(); this.skew = p.jam ? .06 : 0; this.m.slide(this.colX(), .01); this.posePaper(); this.tagPaper(); }
  tagPaper() { for (const c of this.sheet.obj.children) c.userData.act = 'paper'; }
  takeSheet(p = this.freshPage(), from) {
    if (this.state !== 'none') return false; this.page = p; this.wire(p); this.sheet = this.makeSheet(p, p.strikes.length > 0); this.state = 'drag'; const y = from ? .1 : this.stackTop() + .02; this.pos = from ? from.clone() : new THREE.Vector3(STACK.x, y, STACK.z); this.goal = this.pos.clone(); this.vel = new THREE.Vector3(); this.tilt = .03; this.sound.play('lift', { pan: from ? .6 : -.6 });
    if (!p.strikes.length) { this.set.stack = this.set.stack - 1; if (this.set.stack < 1) { this.set.stack = 40; setTimeout(() => { this.buildStack(); this.sound.play('settle', { pan: -.6 }); this.hint('You opened a new ream of paper.'); }, 2500); } this.buildStack(); } this.sheet.pose(this.sheet.held(this.pos, .03, .02)); return true;
  }
  async insert() {
    if (this.state !== 'drag') return; this.state = 'feeding'; const p = this.page, s = this.sheet, m = this.m; m.slide(0, .35); this.zoomT = Math.max(this.zoomT, 1); if (this.zoomT < 2) this.zoomT = 2;
    m.bailT = 1; const up = new THREE.Vector3(0, 3.35, -.6), a = this.pos.clone(), t0 = this.tilt; await this.tween(.5, k => { this.pos.lerpVectors(a, up, k); this.tilt = lerp(t0, 1.35, k); s.pose(s.held(this.pos, this.tilt, .25 * Math.sin(k * 3.1))); });
    const from = s.held(up, 1.35, 0); this.feed = FEED_IN; const to = s.inMachine(FEED_IN, 0); this.sound.play('settle', { gain: .7 }); await this.tween(.38, k => s.pose(from, to, k)); this.sound.play('feed'); const want = this.feedOf(p); let last = FEED_IN, tick = 0;
    await this.tween(.75 + want * .32, k => { this.feed = lerp(FEED_IN, want, k); m.turn(this.feed - last); if (Math.floor(this.feed / .055) !== tick) { tick = Math.floor(this.feed / .055); this.sound.play('ratchet', { gain: .3 }); } last = this.feed; this.posePaper(); });
    this.feedT = this.feed; m.bailT = 0; this.sound.play('shift', { gain: .5 }); this.typist.page = p; if (!this.pages.includes(p)) this.pages.push(p); this.state = 'loaded'; this.tagPaper(); this.typist.o.auto = this.set.auto; m.slide(this.colX(), .3); this.sound.returnRun(.26, .4, 0); this.until = this.time + .32;
    if (!p.strikes.length) { const ops = opening(p, this.set.fields); if (p.mode === 'script') ops.push({ op: 'element', el: p.no > 1 ? 'action' : 'scene' }); this.queue.unshift(...ops.flatMap(o => o.op === 'text' ? [...o.s].map(ch => ({ ch, raw: true })) : [o])); }
    if (!this.taught) { this.taught = true; this.hint(p.mode === 'script' ? 'Type. Tab changes between scene, action, character and dialogue.' : 'Type. The machine is listening to your keyboard.'); } this.focus(); this.dirty(); this.syncPile();
  }
  release(quiet) { if (this.state !== 'loaded') return; if (this.page.jam) return this.unjam(); this.state = 'loose'; this.m.relT = 1; this.m.bailT = 1; this.skew = .012; this.posePaper(); this.sound.play('shift', { pan: .4 }); if (!quiet) this.hint('The sheet is loose. Lift it out.', 8); }
  regrip() { if (this.state !== 'loose') return; this.state = 'loaded'; this.m.relT = 0; this.m.bailT = 0; this.skew = 0; this.feed = this.feedT = this.feedOf(); this.posePaper(); this.sound.play('shift', { pan: .4 }); }
  async unjam() { this.m.relT = 1; this.sound.play('crumple', { gain: .5 }); const k0 = this.skew; await this.tween(.5, k => { this.skew = lerp(k0, 0, k); this.posePaper(); }); this.page.jam = false; this.m.relT = 0; this.sound.play('shift'); this.hint('Straight again.'); this.dirty(); }
  async eject(fast = 1) {
    if (this.state === 'loaded') { this.release(true); await wait(.18 * fast); } if (this.state !== 'loose') return; this.state = 'leaving'; const s = this.sheet, p = this.page, f0 = this.feed, out = s.h + .08; this.sound.play('pull'); let last = f0;
    await this.tween(.5 * fast, k => { this.feed = lerp(f0, out, k * k); this.m.turn((this.feed - last) * .4); last = this.feed; this.posePaper(); }); this.m.relT = this.m.bailT = 0; const X = this.m.carX, path = s.inMachine(this.feed, X, this.skew); s.obj.position.set(0, 0, 0); s.obj.userData.free = true; const mid = new THREE.Vector3(1.9, 2.5, .3); await this.tween(.34 * fast, k => s.pose(path, s.held(mid, 1.1, .3, .5), k));
    const n = this.pileAt(p, true), at = p.doc && this.shelf.at(p.doc), end = p.doc ? s.held(at, 1.45, .1, 0) : s.flat(...n); if (p.doc && p.strikes.length <= (p.n0 || 0) && !Number.isInteger(p.at)) this.pages = this.pages.filter(q => q !== p); this.sound.play('settle', { pan: .6, delay: .22 * fast }); await this.tween((p.doc ? .8 : .42) * fast, k => s.pose(s.held(mid, 1.1, .3, .5), end, k)); this.typist.page = null; this.page = null; this.sheet = null; this.state = 'none'; s.dispose(); this.syncPile(); this.m.slide(0, .4); this.dirty();
  }
  async nextSheet(o = {}) { if (this.swapping || this.state === 'feeding' || this.state === 'leaving') return; this.swapping = true; if (this.state === 'drag') { this.swapping = false; return this.insert(); } const np = this.page?.doc && !o.mode && !o.chapter ? await this.docPage(this.page) : null; if (this.page) await this.eject(.72); if (this.takeSheet(np || this.freshPage(o))) { const a = this.pos.clone(), b = new THREE.Vector3(-1.2, 2.5, 1); await this.tween(.42, k => { this.pos.lerpVectors(a, b, k); this.pos.y += Math.sin(k * 3.14) * .25; this.tilt = lerp(.03, 1, k); this.sheet.pose(this.sheet.held(this.pos, this.tilt, .5 * Math.sin(k * 3.14), .5)); }); await this.insert(); } this.swapping = false; }

  buildStack() {
    this.stackG?.removeFromParent(); const g = this.stackG = new THREE.Group(), n = this.set.stack, S = SIZES[this.set.size], w = S.w / UNIT, h = S.h / UNIT, r = rng(4), c = new THREE.Color().setRGB(...PAPERS[this.set.paper].rgb.map(v => v / 255), THREE.SRGBColorSpace), t = Math.max(.012, n * .0075), L = Math.min(9, Math.ceil(n / 3));
    for (let i = 0; i < L; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, t / L * .92, h), new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(i === L - 1 ? 1 : .86 + r() * .12), roughness: .94 })); m.position.set((r() - .5) * .03, t / L * (i + .5), (r() - .5) * .03); m.rotation.y = (r() - .5) * .022; m.castShadow = m.receiveShadow = true; m.userData.act = 'stack'; g.add(m); }
    g.position.set(STACK.x, .02, STACK.z); g.rotation.y = .05; this.scene.add(g); this.stackH = t + .02;
  }
  stackTop() { return this.stackH; }
  desk() { return this.pages.filter(p => !p.archived && p !== this.page); }
  pileAt(p, top) { const l = this.desk().filter(q => q !== p), i = top ? l.length : this.desk().indexOf(p), r = rng(id2(p.id)); return [PILE.x + (r() - .5) * .16, .012 + i * .009, PILE.z + (r() - .5) * .16, (r() - .5) * .16, .012]; }
  syncPile() {                                       // only the top sheets need their writing on them
    const l = this.desk(), show = new Set(l.slice(-9)); for (const [p, s] of this.pile) if (!show.has(p) || s.n !== p.strikes.length) { s.dispose(); this.pile.delete(p); }
    for (const p of show) { let s = this.pile.get(p); if (!s) { s = new Sheet(p.size); s.setPage(p, paintPage(p, { worn: true, scale: .5 })); s.n = p.strikes.length; for (const c of s.obj.children) c.userData.act = 'pile'; this.pileG.add(s.obj); this.pile.set(p, s); } s.pose(s.flat(...this.pileAt(p))); s.obj.visible = !this.reading || this.reading.p !== p; }
  }

  // ---- reading ----
  shelfList() { return this.box ? this.boxed(this.box) : this.desk(); }
  home(p, s) { if (this.walk.on) return s.held(new THREE.Vector3(HOLD.x, HOLD.y - 3.4, HOLD.z + .8), .7, .3); if (this.box) { const v = this.shelf.at('box-' + this.box); return s.held(v, 1.45, .1, 0); } return s.flat(...this.pileAt(p)); }
  async read(p) {
    if (this.book) await this.shut(); this.spot = null; this.card.hide(); if (p) this.box = p.archived && !p.book ? p.mode : null; const l = this.shelfList(); if (!l.length) return this.hint('No finished pages yet. Take one out of the machine and it will wait here.'); p = p || l[l.length - 1]; if (this.flipping) return; const first0 = !this.reading; this.flipping = true; this.drawer.close(); $('hint').classList.remove('on');
    if (first0) this.readFrame(); const s = this.makeSheet(p, true); this.readRoot.add(s.obj); s.front.emissiveIntensity = .5; s.front.emissive.set(0xffe9c8); const old = this.reading, first = !old, i = l.indexOf(p), dir = old ? (this.pages.indexOf(p) > this.pages.indexOf(old.p) ? 1 : -1) : 1; this.reading = { p, s }; document.body.classList.add('reading'); $('reader').hidden = false; this.bar(); this.syncPile(); this.sound.play(first ? 'lift' : 'flip', { pan: first ? .5 : -.2 * dir });
    const here = s.held(HOLD, TILT, .06, .06), away = q => q.held(new THREE.Vector3(HOLD.x - 4.6 * dir, HOLD.y + .3, HOLD.z + .3), TILT + .2, 1.3, 1.6 * dir, .35 * dir);
    if (first) { const from = this.home(p, s); await this.tween(.6, k => s.pose(from, s.held(HOLD, lerp(.5, TILT, k), .5 * (1 - k) + .06, .06), k)); }
    else { const a = old.s.held(HOLD, TILT, .06, .06), under = HOLD.clone(); under.z -= .12; under.y -= .1; const b = away(old.s); await this.tween(.46, k => { old.s.pose(a, b, k ** 1.4); s.pose(s.held(under, TILT, .06), here, k); }); old.s.dispose(); }
    s.pose(here); this.flipping = false; this.rit.frame(true, s.w / 2, .02, -.95); if (i < 0) this.putDown();
  }
  bar() { const l = this.shelfList(), i = l.indexOf(this.reading.p); $('p-count').textContent = `${this.box ? BOXES[this.box] + ': s' : 'S'}heet ${i + 1} of ${l.length}`; $('p-send').textContent = this.visiting ? `Leave it for ${this.visiting.name}` : 'Send as a letter'; $('p-send').hidden = !!this.visiting && (this.reading.p.archived || this.reading.p.sent); $('p-arch').textContent = this.box ? 'Back to the desk' : 'Shelve'; const dr = (this.reading.p.drafts || []).filter(d => d.n && d.n < this.reading.p.strikes.length); $('p-draft').hidden = !dr.length; $('p-draft').textContent = this.reading.v === undefined ? 'Earlier draft' : this.reading.v > 0 ? 'Draft before that' : 'Latest draft'; $('p-prev').disabled = $('p-up').disabled = i <= 0; $('p-next').disabled = $('p-down').disabled = i >= l.length - 1; const b = $('p-bin'); b.classList.remove('sure'); b.textContent = 'Throw away'; }
  draft() { const r = this.reading, dr = (r.p.drafts || []).filter(d => d.n && d.n < r.p.strikes.length); r.v = r.v === undefined ? dr.length - 1 : r.v > 0 ? r.v - 1 : undefined; const n = r.v === undefined ? r.p.strikes.length : dr[r.v].n; paintPage({ ...r.p, strikes: r.p.strikes.slice(0, n) }, { worn: true, into: r.s.canvas }); r.s.tex.needsUpdate = true; this.sound.play('flip', { gain: .4 }); this.bar(); if (r.v !== undefined) this.hint(`As it was on ${new Date(dr[r.v].at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`, 4); }
  flip(d) { if (this.book) return this.leafTo(d); const l = this.shelfList(); if (!this.reading) return this.read(d < 0 ? l[l.length - 1] : l[0]); const p = l[l.indexOf(this.reading.p) + d]; if (p) this.read(p); }
  async putDown() { if (!this.reading || this.flipping) return; const { p, s } = this.reading; this.flipping = true; this.rit.frame(false); $('reader').hidden = true; document.body.classList.remove('reading'); this.sound.play('settle', { pan: .5, delay: .2 }); const a = s.held(HOLD, TILT, .06, .06), b = this.home(p, s); await this.tween(.45, k => s.pose(a, b, k)); s.dispose(); this.reading = null; this.box = null; this.flipping = false; this.syncPile(); this.focus(); }
  async reload() { const p = this.reading?.p; if (!p || this.flipping) return; if (this.walk.on) { await this.putDown(); await this.walk.sit(); } await this.putDown(); if (this.page) await this.eject(.7); if (p.archived) { p.archived = false; this.syncShelf(); } if (p.strikes.length) (p.drafts ||= []).push({ n: p.strikes.length, at: Date.now() }); await this.load(p); }
  async load(p) { if (this.takeSheet(p, new THREE.Vector3(PILE.x, .2, PILE.z))) { this.syncPile(); const a = this.pos.clone(), b = new THREE.Vector3(1.2, 2.6, 1); await this.tween(.45, k => { this.pos.lerpVectors(a, b, k); this.tilt = lerp(.03, 1, k); this.sheet.pose(this.sheet.held(this.pos, this.tilt, .4, -.4)); }); await this.insert(); } }
  move(d) { const l = this.shelfList(), p = this.reading.p, q = l[l.indexOf(p) + d]; if (!q) return; const a = this.pages.indexOf(p), b = this.pages.indexOf(q); [this.pages[a], this.pages[b]] = [q, p]; this.sound.play('flip', { gain: .6 }); this.syncPile(); this.bar(); this.dirty(); }
  archive(p, on = true) { p.archived = on; this.syncPile(); this.syncShelf(); this.dirty(); }
  async leaveHand(kind) {
    const { p, s } = this.reading; if (this.flipping) return; if (kind === 'bin') { const b = $('p-bin'); if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Sure? This cannot be undone'; return; } }
    this.flipping = true; this.rit.frame(false); const l = this.shelfList(), i = l.indexOf(p), next = l[i + 1] || l[i - 1], a = s.held(HOLD, TILT, .06, .06);
    if (kind === 'bin') { this.sound.play('crumple'); const r = rng(9), j = Array.from({ length: 40 }, () => (r() - .5)); await this.tween(.7, k => { const q = Math.min(1, k * 1.7), f = Math.max(0, k * 2.2 - 1.2), n = { i: 0 }; s.pose((u, v, o) => { a(u, v, o); const e = j[n.i++ % 40] * .5 * q; o[0] = lerp(o[0], HOLD.x + e + u * .12, q * .9) - f * 5; o[1] = lerp(o[1], HOLD.y + j[(n.i * 7) % 40] * .5 * q, q * .9) + f * .6 - f * f * 6; o[2] = lerp(o[2], HOLD.z + j[(n.i * 3) % 40] * .5 * q, q * .9); }); }); this.pages.splice(this.pages.indexOf(p), 1); }
    else { this.sound.play('flip'); const was = this.box; p.archived = !was; const b = was ? s.held(new THREE.Vector3(3.6, .4, 1.2), .3, .3) : s.held(this.shelf.at('box-' + p.mode), 1.4, .4, -.6); await this.tween(.55, k => s.pose(a, b, k * k)); this.hint(was ? 'Back on the desk.' : `Filed in ${BOXES[p.mode]}, on the shelf.`); }
    s.dispose(); this.reading = null; this.flipping = false; this.syncPile(); this.syncShelf(); this.dirty(); if (next) this.read(next); else { this.box = null; $('reader').hidden = true; document.body.classList.remove('reading'); }
  }

  // ---- typing ----
  key(ch) { this.keyed = this.time; if (this.reading || this.book || this.walk.on) return; this.resumeWork(); if (this.queue.length < 20000) this.queue.push({ ch }); this.pump(); }
  paste(s) { const t = s.replace(/\r\n?/g, '\n').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2014/g, '--').replace(/\u2013/g, '-').replace(/\u2026/g, '...').replace(/\u00a0/g, ' '); const a = [...t]; a.forEach((ch, i) => { let next = null; if (ch === ' ') { next = 0; while (a[i + 1 + next] && !/\s/.test(a[i + 1 + next])) next++; if (!next) next = 1; } this.queue.push({ ch, next, paced: true }); }); this.hint(this.page ? 'Typing it out. Esc stops the machine.' : 'Load a sheet and the machine will type it out.'); }
  pump() {
    if (this.state !== 'loaded') { while (this.queue.length && this.state === 'none' && !this.swapping && !this.queue[0].paced) this.dry(this.queue.shift().ch); return; }
    while (this.queue.length && this.time >= this.until && this.time >= this.nextAt && this.state === 'loaded' && !this.swapping) {
      const q = this.queue.shift(); if (q.op === 'goto') { const p = this.page; const d = Math.abs(p.cur.r - q.r); p.cur.r = q.r; p.cur.c = q.c; this.travel(); this.until = this.time + .16 + Math.min(.4, d * .012); if (d) this.sound.play('roller'); this.sound.play('ratchet', { gain: .5 }); this.nextAt = 0; continue; }
      if (q.op === 'element') { this.setEl(q.el, true); continue; }
      const { auto } = this.typist.o; if (q.raw) this.typist.o.auto = false; const up = this.page.upper; if (q.raw) this.page.upper = false; const ev = this.typist.type(q.ch, q.next ?? null); this.typist.o.auto = auto; if (q.raw) this.page.upper = up;
      const l = ev[ev.length - 1].type, last = this.page.cur.r + this.page.spacing > lastRow(this.page); if (this.set.auto && !q.raw && (l === 'full' || (l === 'locked' && last && q.ch !== ' ')) && this.page.size !== 'envelope') { this.queue.unshift(...(q.ch === '\n' || q.ch === ' ' ? [] : [q])); this.hint('That sheet is full. Here is the next one.'); this.nextSheet({ chapter: undefined }); return; }
      this.act(ev, q.ch, q); const gap = q.paced ? (1 / this.set.pace) * (.55 + Math.random() * .9) * (q.ch === ' ' ? 1.2 : 1) : q.raw ? .034 : this.queue.length > 2 ? .022 : 0; if (gap) this.nextAt = Math.max(this.time, this.nextAt) + gap; else this.nextAt = 0;
    }
  }
  dry(ch) { if (ch === '\n') return this.sound.play('ratchet'); const k = this.m.keyFor(ch); ch === ' ' ? this.m.tapSpace() : (this.m.press(k), this.m.strike(k)); this.sound.play(ch === ' ' ? 'space' : 'key', { gain: .8 }); if (!this.dryAt || this.time - this.dryAt > 6) { this.dryAt = this.time; this.hint('There is no paper in the machine. Drag a sheet from the stack, or press Ctrl and Enter.', 6); } }
  press(ch) { const k = this.m.keyFor(ch); this.m.press(k); this.m.strike(k); return k; }
  pan() { return clamp((this.page.cur.c / 66 - .5) * .7, -.5, .5); }
  travel(d = .22) { this.feedT = this.feedOf(); this.m.slide(this.colX(), d); }
  act(ev, ch, q = {}) {
    const m = this.m, S = this.sound, p = this.page, spec = m.spec;
    for (const e of ev) {
      if (e.type === 'strike') { const s = e.strike, c = s.k === KIND.XOUT ? 'x' : s.ch; this.press(c); if (e.at !== undefined) { const x = m.carX; m.carX = m.carT = x + (p.cur.c - e.at) * colW(p) / UNIT; m.slide(this.colX(), .16, 'in'); } S.play('key', { gain: .55 + s.p * .5, pan: this.pan(), rate: 1 + (s.p - .85) * .12 }); this.pend.push({ t: this.time + .024, s, page: p }); if (s.db) S.play('key', { gain: .3, delay: .045, rate: 1.1 }); m.setRibbon(this.typist.o.wear, .05); if (e.at === undefined) m.slide(this.colX(), spec.slideMs / 1000); this.wearNote(); }
      if (e.type === 'space') { m.tapSpace(); S.play('space', { gain: .8, pan: this.pan() }); m.slide(this.colX(), spec.slideMs / 1000); }
      if (e.type === 'bell') S.play('bell', { gain: .42, pan: -.3, delay: .03 });
      if (e.type === 'back') { S.play('ratchet', { gain: .55, pan: this.pan() }); m.slide(this.colX(), .06); m.shake = .3; }
      if (e.type === 'cover') { this.pend.push({ t: this.time + .03, s: e.strike, page: p }); S.play(e.strike.k === KIND.FLUID ? 'brush' : 'key', { gain: e.strike.k === KIND.FLUID ? .35 : .4, rate: .8, delay: .02 }); m.strike(m.keyFor('x'), .4); }
      if (e.type === 'move') { S.play('ratchet', { gain: .6 }); m.slide(this.colX(), e.tab ? .14 : .07); }
      if (e.type === 'roll') { S.play('roller'); S.play('tick', { gain: .9 }); this.feedT = this.feedOf(); }
      if (e.type === 'return') { const x = this.colX(), d = Math.abs(x - m.carT), dur = spec.returnMs / 1000 * (.4 + .6 * Math.min(1, d / 1.7)); if (p.mode === 'script' && !q.raw) this.setEl(ELEMENTS[p.el].next, true, true); m.leverA = 1; S.returnRun(dur, d, this.pan()); S.play('roller', { gain: .7 }); this.feedT = this.feedOf(); m.slide(this.colX(), dur, 'in'); this.until = this.time + dur + .015; }
      if (e.type === 'jammed') { S.play('jam', { delay: .1 }); this.tween(.3, k => { this.skew = k * .06; }); this.hint('The paper has gone in crooked. Pull the release lever, right end of the carriage, to free it.', 12); }
      if (e.type === 'jam') { S.play('shift'); this.hint('The paper is jammed. Pull the release lever at the right end of the carriage.'); }
      if (e.type === 'locked') { S.play('space', { gain: .5, rate: 1.25 }); m.shake = .4; if (p.cur.c >= limitOf(p) - 1 && ch !== '\b') this.hint('You are at the margin. Press Enter to return the carriage.'); this.queue = this.queue.filter(x => !x.paced || x.ch === '\n'); }
      if (e.type === 'full') { S.play('stop', { gain: .6 }); this.hint('No room left on this sheet. Press Ctrl and Enter for a clean one.'); this.queue.length = 0; }
    }
    if (this.zoomT < 2) this.zoomT = 2; this.quiet(); this.dirty();
  }
  wearNote() { const w = this.typist.o.wear; if (w > .72 && !this.warned) { this.warned = true; this.hint('The ribbon is running dry. Click a spool to change it.', 8); } if (w < .5) this.warned = false; this.set.wear = w; this.set.dirt = this.typist.o.dirt; this.drawer.meters(); }
  setEl(name, silent, noslide) { const p = this.page; setElement(p, name); if (!noslide) { this.m.slide(this.colX(), .16); if (!silent) this.sound.play('ratchet'); } if (!silent || noslide) this.hint(ELEMENTS[name].name, 1.6); }
  quiet() { document.body.classList.add('quiet'); clearTimeout(this.qt); this.qt = setTimeout(() => document.body.classList.remove('quiet'), 2600); }

  // ---- saving copies ----
  async export(kind) {
    const l = this.pages.filter(p => !p.archived || (this.reading && p === this.reading.p)), has = l.filter(p => p.strikes.length), cur = this.reading?.p || this.page || l[l.length - 1]; if (kind !== 'png' && !has.length) return this.hint('There is nothing typed yet.');
    const name = (cur?.title || 'pages').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'pages';
    if (kind === 'pdf') return this.pdfCard(); if (kind === 'txt') return this.file(name + '.txt', new Blob([toTxt(has)], { type: 'text/plain' })); if (kind === 'md') return this.file(name + '.md', new Blob([toMarkdown(has)], { type: 'text/markdown' }));
    if (kind === 'docx') return this.file(name + '.docx', this.deskDocx(has)); if (kind === 'copy') { try { await navigator.clipboard.writeText(toTxt(has)); this.hint('Copied.'); } catch { this.hint('The browser did not allow copying.'); } return; }
    const jpg = async (p, type, q) => new Promise(r => paintPage(p, { worn: p !== this.page }).toBlob(r, type, q)); if (kind === 'png') { if (!cur) return this.hint('There is no page to save yet.'); return this.file(name + '.png', await jpg(cur, 'image/png')); }
    this.hint('Making the PDF.'); const items = []; for (const p of has) items.push({ page: p, jpeg: new Uint8Array(await (await jpg(p, 'image/jpeg', .88)).arrayBuffer()), w: SIZES[p.size].w, h: SIZES[p.size].h }); return this.file(name + '.pdf', buildPdf(items));
  }
  async file(filename, data) {
    try { const d = window.claude?.use && await Promise.race([window.claude.use('downloads'), wait(6)]); if (d) { await d.save({ filename, data }); return this.hint('Saved ' + filename); } if (window.claude?.use) return this.hint('Downloads are not available in this view. Use Copy the text instead.'); } catch { return this.hint('The file was not saved.'); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); this.hint('Saved ' + filename);
  }
  async photo() { this.sound.play('shutter'); const c = this.r.domElement, w = innerWidth, h = innerHeight, pr = Math.min(3, 2560 / w); this.size(w, h, pr); this.post.render(.016, this.time, this.set.grain, this.set.glow); const b = await new Promise(r => c.toBlob(r, 'image/png')); this.resize(); const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); return this.file('Writing desk.png', b); }

  // ---- input ----
  listen() {
    const c = $('scene'), K = $('keys'); addEventListener('keydown', e => this.down(e)); addEventListener('keyup', e => { this.walk.key(e, false); if (e.key === 'Shift') { this.m.setShift(false); this.sound.play('up', { gain: .8, rate: .8 }); } if (this.held.delete(e.code)) this.sound.play('up', { gain: .5 }); }); addEventListener('blur', () => { this.walk.down.clear(); this.held.clear(); this.m.setShift(false); });
    const take = () => { const v = K.value; K.value = ''; for (const ch of v) this.key(ch === '\r' ? '\n' : ch); }; K.addEventListener('input', e => { if (!e.isComposing) take(); }); K.addEventListener('compositionend', take); K.addEventListener('beforeinput', e => { if (e.inputType === 'deleteContentBackward') { e.preventDefault(); this.erase(); } });
    document.addEventListener('paste', e => { if (this.typing(e.target)) return; const t = e.clipboardData?.getData('text/plain'); if (t) { e.preventDefault(); this.paste(t.slice(0, 20000)); } });
    c.addEventListener('pointerdown', e => this.grab(e)); addEventListener('pointermove', e => this.drag(e)); addEventListener('pointerup', e => this.drop(e)); addEventListener('pointercancel', e => this.drop(e)); c.addEventListener('wheel', e => { e.preventDefault(); if (this.book) this.zoomIn = clamp((this.zoomIn || 0) - e.deltaY * .0012, 0, 1); else if (this.walk.on) return; else if (this.spot) { if (Math.abs(e.deltaY) > 30) this.leaveSpot(); } else if (!this.reading) this.zoomT = clamp(this.zoomT - e.deltaY * .0016, 0, 3); }, { passive: false }); c.addEventListener('contextmenu', e => e.preventDefault());
    $('b-drawer').onclick = () => (this.drawer.open ? this.drawer.close() : this.drawer.show()); $('b-pages').onclick = () => (this.spot === 'shelf' ? this.leaveSpot() : this.goShelf()); $('b-break').onclick = () => (this.card.kind === 'break' ? this.card.hide() : this.breaks()); $('b-photo').onclick = () => this.photo(); $('b-lean').onclick = () => { this.zoomT = this.zoomT > 2.5 ? 1 : Math.floor(this.zoomT + 1.01); this.focus(); }; $('b-mute').onclick = e => { this.muted = !this.muted; this.sound.vol = this.muted ? { machine: 0, room: 0 } : { machine: this.set.machineVol, room: this.set.roomVol }; this.sound.levels(); this.music.level(); e.target.setAttribute('aria-pressed', this.muted); e.target.textContent = this.muted ? 'Unmute' : 'Mute'; this.focus(); };
    $('p-prev').onclick = () => this.flip(-1); $('p-next').onclick = () => this.flip(1); $('p-load').onclick = () => this.reload(); $('p-up').onclick = () => this.move(-1); $('p-down').onclick = () => this.move(1); $('p-arch').onclick = () => this.leaveHand('archive'); $('p-bin').onclick = () => this.leaveHand('bin'); $('p-close').onclick = () => this.putDown(); $('p-image').onclick = () => this.export('png'); $('p-send').onclick = () => this.sendCard(); $('p-pdf').onclick = () => this.pdfCard({ title: this.reading.p.title || 'Sheet', sheets: [this.reading.p] }); $('k-pdf').onclick = () => (this.book.type === 'typed' ? this.saveCard(this.book) : this.exportBook(this.book, 'pdf')); $('k-type').onclick = () => this.writeOn(this.book, this.shown()); $('b-walk').onclick = () => (this.walk.on ? this.walk.sit() : this.walk.stand()); c.addEventListener('contextmenu', () => this.rit.draw()); $('p-draft').onclick = () => this.draft(); $('p-prop').onclick = () => this.propSheet(); $('k-prev').onclick = () => this.step(-1); $('k-next').onclick = () => this.step(1); $('k-seek').oninput = e => this.jump(e.target.value * 2); $('k-mark').onclick = () => this.ribbon(); $('k-hl').onclick = () => this.setHl(!this.hl); $('k-note').onclick = () => this.noteCard(); $('k-toc').onclick = () => (this.card.kind === 'toc' ? this.card.hide() : this.contents()); $('k-near').onclick = () => { this.zoomIn = this.zoomIn > .4 ? 0 : 1; }; $('k-prop').onclick = () => this.propBook(); $('k-close').onclick = () => this.shut(); $('lids').onclick = () => this.wake(); addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); if (!document.body.classList.contains('arriving') && !this.book && this.spot !== 'shelf') { this.spotOn('shelf'); this.hint('Let go to put it on the shelf.', 5); } } }); addEventListener('drop', e => { if (e.dataTransfer?.files?.length) { e.preventDefault(); if (!document.body.classList.contains('arriving')) this.bringIn([...e.dataTransfer.files]); } }); addEventListener('pagehide', () => this.saveNow()); document.addEventListener('visibilitychange', () => document.hidden && this.saveNow());
  }
  manuscript() { const id = this.book?.type === 'typed' ? this.book.id : !this.reading && !this.book && this.page?.doc; return id ? this.books.find(b => b.id === id) : null; }
  typing(t) { return t && t.id !== 'keys' && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName); }
  erase() { if (this.state !== 'loaded' || this.time < this.until) return; this.act(this.typist.backspace(), '\b'); }
  down(e) {
    if (document.body.classList.contains('arriving') || this.typing(e.target)) { if (e.key === 'Escape') this.drawer?.close(); return; } if (this.wake()) return void e.preventDefault(); if (this.cats.laser && (e.key === 'Escape' || e.code === 'KeyL')) { e.preventDefault(); return this.cats.point(false); } if (this.walk.on && this.walk.free && ['KeyG', 'KeyT'].includes(e.code) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return this.gesture(e.code === 'KeyG' ? 'wave' : 'dance'); } if (this.walk.on && e.code === 'KeyP' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return void (this.phone.on ? this.phone.away() : this.phone.take()); } if (this.walk.on && this.walk.free && e.code === 'KeyL' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return this.cats.point(true); } if (this.rit.where === 'hand' && e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && (this.walk.on || this.spot === 'smoke')) { e.preventDefault(); return void this.rit.draw(); } if (this.walk.on && this.walk.key(e, true)) return; if (this.dream.inside) { if (e.key === 'Escape') { e.preventDefault(); this.dream.wake(); } else if (/^(e|E|Enter)$/.test(e.key)) { e.preventDefault(); this.walk.use(); } return; } if (this.dream.waking) return; const cmd = (e.ctrlKey || e.metaKey) && !e.getModifierState('AltGraph'), k = e.key, stop = () => e.preventDefault(); if (e.isComposing || k === 'Process' || k === 'Unidentified') return;
    const onButton = e.target.tagName === 'BUTTON'; if (onButton && (k === 'Enter' || k === ' ' || k === 'Tab') && !cmd) return;
    if (cmd) { const f = { Enter: () => { if (!this.reading && !this.book && !this.walk.on) { this.resumeWork(); this.nextSheet(); } }, s: async () => { const it = this.manuscript(); if (it) { await this.saveNow(); return this.saveCard(it); } this.hint(await this.saveNow() ? 'Kept in this browser.' : 'This browser would not save. Download a copy from the library.'); }, e: () => { if (this.reading) this.putDown(); if (this.book) this.shut(); this.drawer.show('library'); }, p: () => (this.manuscript() ? this.exportBook(this.manuscript(), 'pdf') : this.pdfCard()), ',': () => this.drawer.show() }[k.length === 1 ? k.toLowerCase() : k]; if (f) { stop(); f(); } return; }
    if (this.walk.on && this.walk.free) { if (k === 'e' || k === 'E' || k === 'Enter') { if (onButton && k === 'Enter') return; stop(); return this.walk.use(); } if (k === 'Escape') { stop(); if (this.card.kind || this.spot) { this.card.hide(); this.leaveSpot(); } return; } if (k !== 'Tab') return; return; }
    if (k === 'Escape') { stop(); if (this.drawer.open) this.drawer.close(); else if (this.card.kind) { this.card.hide(); if (!this.book) this.spot = null; } else if (this.book) this.shut(); else if (this.reading) this.putDown(); else if (this.leaveSpot()) return; else if (this.queue.length) { this.queue.length = 0; this.hint('Stopped.'); } else if (this.zoomT > 0) this.zoomT = Math.max(0, Math.ceil(this.zoomT) - 1); else this.walk.stand(); return; }
    if (k === 'PageUp' || k === 'PageDown') { stop(); return this.flip(k === 'PageUp' ? -1 : 1); }
    if (this.book) { if (k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') { stop(); this.leafTo(k === 'ArrowLeft' ? -1 : 1); } return; }
    if (this.reading) { if (k === 'ArrowLeft' || k === 'ArrowRight') { stop(); this.flip(k === 'ArrowLeft' ? -1 : 1); } return; }
    if (k === 'Shift') { if (!e.repeat) { this.m.setShift(true); this.sound.play('shift', { gain: .6 }); } return; }
    if (k.startsWith('Arrow')) { stop(); if (this.state !== 'loaded' || this.time < this.until) return; const p = this.page; return this.act(k === 'ArrowLeft' ? this.typist.moveCol(p.cur.c - 1) : k === 'ArrowRight' ? this.typist.moveCol(p.cur.c + 1) : this.typist.moveRow(k === 'ArrowUp' ? -1 : 1), k); }
    if (k === 'Backspace') { stop(); return this.erase(); }
    if (k === 'Enter') { stop(); if (!e.repeat) this.key('\n'); return; }
    if (k === 'Tab') { if (e.shiftKey || this.state !== 'loaded') return; stop(); return this.page.mode === 'script' ? this.setEl(nextElement(this.page.el)) : this.key('\t'); }
    if ([...k].length === 1) { stop(); if (e.repeat && k !== ' ') return; this.held.set(e.code, k); this.key(k); }
  }
  pick(e) {
    this.mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); this.ray.setFromCamera(this.mouse, this.cam);
    for (const h of this.ray.intersectObjects(this.scene.children, true)) { let o = h.object; if (o.isPoints || o.userData.ghost || (o.material?.blending === THREE.AdditiveBlending && !o.userData.act)) continue; for (let v = o; v; v = v.parent) if (!v.visible) { o = null; break; } if (!o) continue; if (o === this.m.space) return { act: 'space', h }; if (o.userData.act === 'shift') return { act: 'shift', h }; if (o.userData.act === 'key') return { act: 'key', h, key: this.m.keys[h.instanceId] }; return { act: o.userData.act, h, o }; } return {};
  }
  plane(e, z, out = new THREE.Vector3()) { this.mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); this.ray.setFromCamera(this.mouse, this.cam); PL.normal.set(0, .35, .94).normalize(); PL.setFromNormalAndCoplanarPoint(PL.normal, V.set(0, 1.4, z)); return this.ray.ray.intersectPlane(PL, out); }
  floor(e, y = 0) { this.mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); this.ray.setFromCamera(this.mouse, this.cam); PL.set(V.set(0, 1, 0), -y); return this.ray.ray.intersectPlane(PL, new THREE.Vector3()); }
  grab(e) {
    if (this.wake()) return;
    if (document.body.classList.contains('arriving') || e.button > 0) return; e.preventDefault(); this.sound.start(); if (this.walk.on && !this.book && !this.reading && !this.pulling) { if (this.drawer.open) return this.drawer.close(); return this.walk.press(e); } if (this.drawer.open) this.drawer.close(); if (this.book) { const p = this.pick(e); if (p.act !== 'openbook') { if (this.card.kind) this.card.hide(); return; } this.d = { a: 'openbook', x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; return this.bookDown(p.h, this.d); } if (this.reading) return void (this.putDown()); this.focus();
    const p = this.pick(e), a = p.act; this.d = { a, p, x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId, t: this.time }; const d = this.d, busy = this.time < this.until; if (this.touch(a, p, e)) return; if (!a && this.spot) this.leaveSpot(); else if (['key', 'space', 'stack', 'lever', 'paper'].includes(a)) this.resumeWork();
    if (a === 'stack') { if (this.state === 'none') { this.takeSheet(); this.plane(e, .6, d.at = new THREE.Vector3()); } else if (this.state === 'loaded' || this.state === 'loose') this.hint('There is already a sheet in the machine. Release it first, or press Ctrl and Enter.'); }
    else if (a === 'lever' && this.state === 'loaded' && !busy) this.act(this.typist.newline(), '\n'); else if (a === 'lever') { this.m.leverA = 1; this.sound.play('ratchet'); }
    else if (a === 'release') { this.state === 'loose' ? this.regrip() : this.state === 'loaded' ? this.release() : (this.m.relT = 1, setTimeout(() => this.m.relT = 0, 260), this.sound.play('shift')); }
    else if (a === 'bail') { this.m.bailT = this.m.bailT ? 0 : 1; this.sound.play('shift', { gain: .7 }); } else if (a === 'key') { this.key(this.shift || e.shiftKey ? p.key.up : p.key.lo); if (this.shift) { this.shift = false; this.m.setShift(false); } } else if (a === 'space') this.key(' '); else if (a === 'shift') { this.shift = !this.shift; this.m.setShift(this.shift); this.sound.play('shift'); }
    else if (a === 'ribbon') this.changeRibbon(); else if (a === 'coffee') { if (!this.rit.busy) { d.cup = this.room.extras.coffee.position.clone(); d.off = this.floor(e, p.h.point.y).sub(d.cup); d.lift = p.h.point.y; } } else if (a === 'candle') { this.room.snuffed = !this.room.snuffed; this.sound.play('settle', { gain: .4 }); }
    else if (a === 'lamp') { const f = this.floor(e, p.h.point.y); d.off = f.sub(this.room.lamp.position); d.lift = p.h.point.y; } else if (a === 'carriage' || a === 'roller') { if (this.state === 'loaded') d.c = this.page.cur.c; } else if (a === 'paper' && this.state === 'loose') { d.f = this.feed; } else if (a === 'paper' && this.state === 'loaded') { if (e.pointerType !== 'mouse') $('keys').focus(); }
  }
  drag(e) {
    this.look.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (this.walk?.on && !this.book && !this.reading && this.walk.slide(e)) return; const d = this.d;
    if (!d) { if (e.target === $('scene') && this.time > (this.hov || 0)) { this.hov = this.time + .06; const h = this.reading ? {} : this.pick(e), a = h.act; if (!this.book && !this.pulling) { const id = a === 'book' ? h.o.userData.id : null; if (id !== this.hover) { this.hover = id; const o = id && this.shelf.items.get(id)?.it; if (o) this.hint(o.box ? `${o.title}: ${o.n} ${o.n === 1 ? 'sheet' : 'sheets'}` : o.author ? `${o.title}, ${o.author}` : o.title, 2.5); } } $('scene').style.cursor = !a ? 'default' : ['stack', 'lamp', 'carriage', 'knob', 'roller', 'coffee'].includes(a) || (a === 'paper' && this.state === 'loose') ? 'grab' : a === 'paper' ? 'default' : 'pointer'; } return; }
    if (e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.moved = Math.max(d.moved, Math.hypot(dx, dy)); $('scene').style.cursor = 'grabbing';
    if (d.a === 'openbook') { const p = d.from && this.pick(e); return p?.act === 'openbook' ? this.bookDrag(p.h, d) : undefined; }
    if (d.cup && d.moved > 7) { const f = this.floor(e, d.lift).sub(d.off), c = this.room.extras.coffee.position; d.carry = true; c.set(Math.max(-5.6, Math.min(5.7, f.x)), .12, Math.max(-2.7, Math.min(2.7, f.z))); if (Math.abs(c.x) < 2.15 && c.z > -1.75 && c.z < 2.25) c.x = c.x < 0 ? -2.15 : 2.15; return; }
    if (this.state === 'drag' && d.at) { const q = this.plane(e, .6); if (q) { this.goal.set(clamp(q.x, -4.6, 4.6), clamp(q.y + .25, .3, 4.2), clamp(q.z, -.2, 1.6)); const near = this.near(); if (near !== d.near) { d.near = near; if (near) this.hint('Let go to feed it in.', 3); } } }
    else if (d.a === 'pile' && d.moved > 10 && this.state === 'none') { const l = this.desk(), p = l[l.length - 1]; if (p && this.takeSheet(p, new THREE.Vector3(PILE.x, .2, PILE.z))) { d.at = new THREE.Vector3(); this.syncPile(); } }
    else if (d.a === 'lamp' && d.moved > 6) { const f = this.floor(e, d.lift).sub(d.off); this.room.lamp.position.set(clamp(f.x, -5.4, 4.4), 0, clamp(f.z, -2.4, 1.2)); }
    else if ((d.a === 'knob' || d.a === 'roller') && this.state === 'loaded') { const n = Math.round(dy / 13); if (n !== (d.n || 0) && this.time >= this.until) { this.act(this.typist.moveRow(Math.sign(n - (d.n || 0))), ''); d.n = (d.n || 0) + Math.sign(n - (d.n || 0)); } }
    else if (d.a === 'carriage' && d.c !== undefined && this.time >= this.until) { const px = this.pxPerUnit(), c = Math.round(d.c - dx / px / (colW(this.page) / UNIT)); if (c !== this.page.cur.c) { this.typist.moveCol(c); this.m.slide(this.colX(), .04); this.sound.play('tick', { gain: .9 }); } }
    else if (d.f !== undefined && this.state === 'loose') { this.feed = clamp(d.f - dy / this.pxPerUnit(), d.f - .1, this.sheet.h); if (this.feed - (d.lf ?? d.f) > .16) { d.lf = this.feed; this.sound.play('lift', { gain: .5 }); } this.posePaper(); if (this.feed > this.sheet.h * .82 || this.feed - d.f > 1.3) { this.d = null; this.eject(); } }
  }
  near() { return Math.abs(this.goal.x) < 1.75 && this.goal.y > .8; }
  drop(e) {
    if (this.walk?.on && this.walk.lift(e)) return;
    const d = this.d; if (!d || e.pointerId !== d.id) return; this.d = null; $('scene').style.cursor = 'default';
    if (d.a === 'openbook') return this.bookUp(d); if (d.a === 'coffee' && d.cup) { this.room.extras.coffee.position.y = 0; return d.carry ? this.rit.moved(d.cup) : this.rit.sip(); }
    if (this.state === 'drag') { if (d.moved < 7 || this.near()) this.d0 = this.insert(); else this.putBack(); } else if (d.a === 'pile' && d.moved < 10) this.read(); else if (d.a === 'lamp') { if (d.moved < 7) { this.room.lampOn = !this.room.lampOn; this.sound.play('click', { pan: -.5 }); } else { this.set.lampAt = [this.room.lamp.position.x, this.room.lamp.position.z]; this.sound.play('settle', { gain: .3 }); this.dirty(); } }
    else if (d.a === 'knob' && d.moved < 7 && this.state === 'loaded' && this.time >= this.until) this.act(this.typist.moveRow(1), ''); else if (d.f !== undefined && this.state === 'loose') this.eject(); else if (d.a === 'paper' && d.moved < 7 && this.state === 'loaded') this.zoomT = this.zoomT > 2.5 ? 2 : 3;
  }
  async putBack() { const s = this.sheet, p = this.page, a = s.held(this.pos, this.tilt, .1), re = p.strikes.length > 0; this.state = 'leaving'; const b = re ? s.flat(...this.pileAt(p, true)) : s.flat(STACK.x, this.stackTop() + .01, STACK.z, .05); await this.tween(.4, k => s.pose(a, b, k)); this.sound.play('settle'); s.dispose(); this.sheet = this.page = null; this.state = 'none'; if (!re) { this.set.stack++; this.buildStack(); } this.syncPile(); this.hint('Bring the sheet over the typewriter, then let go.'); }
  pxAt(a, b) { return innerHeight / (2 * Math.tan(this.cam.fov * Math.PI / 360) * a.distanceTo(b)); }
  pxPerUnit() { V.set(0, PRINT.y, PRINT.z).project(this.cam); const a = V.x; V.set(1, PRINT.y, PRINT.z).project(this.cam); return (V.x - a) * innerWidth / 2; }

  // ---- frame ----
  size(w, h, pr) { this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.post.size(w, h, pr); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  resize() { if (this.spot === 'chess') this.table?.look(); this.size(innerWidth, innerHeight, this.pace.ratio(innerWidth, innerHeight, devicePixelRatio || 1, this.quality)); }
  // Furniture becomes fewer pieces, and what is far away keeps still copies.
  settle() {
    const R = this.room; for (const g of [R.chair, R.armchair, R.hearth, R.shelfG, ...(R.still || [])]) fuse(g); const away = (p, d) => { const c = this.cam.position; return Math.hypot(c.x - p.x, c.z - p.z) > d; };
    this.stills = [new Still(() => this.m.group, () => [this.m.group], () => [this.set.machine, this.m.carX?.toFixed(3), this.feed.toFixed(3), this.state, this.m.active?.size || 0].join(), () => this.walk.on && !this.spot && !this.m.active?.size && away({ x: 0, z: 0 }, 10)), new Still(() => this.table?.g, () => [...this.table.pieces.values()], () => this.table.state.fen + this.table.off.length, () => this.spot !== 'chess' && !this.table.job && away(this.table.g.position, 11))];
  }
  // The plainest look, for machines that cannot keep up at any size.
  wantTier() { const q = this.set.quality; return q === 'low' ? 0 : q === 'high' ? 3 : recall(this.card3); }
  // Light, shadows, fur, mirror and finish for one of the four steps in tiers.js.
  setTier(t) {
    this.tier = t = Math.max(0, Math.min(3, t)); const T = TIERS[t], R = this.room, map = (l, n) => { const m = l.shadow.mapSize; if (m.x === n) return; m.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; l.shadow.needsUpdate = true; }; this.quality = t ? 2 : 0; this.most = T.pixels; this.post.samples = T.samples; this.post.half = T.bloom; R.candleLight.castShadow = T.candle; R.fire.cast.castShadow = T.fire; map(R.spot, T.spot); map(R.sun, T.sun); Cat.fur = T.fur; this.glassEvery = T.glass; this.mirror?.getRenderTarget().setSize(Math.round(640 * T.mirror), Math.round(1480 * T.mirror)); this.lamps?.size(T.points, T.spots); try { localStorage.setItem('tw-low', t ? '0' : '1'); } catch { } this.resize();
  }
  simpler() { if (this.tier > 0) { this.setTier(this.tier - 1); learn(this.card3, this.tier); this.hint('The room is drawn a little more simply now, to keep it smooth on this computer.', 6); } }
  // Shadows are redrawn every frame only while something near them moves.
  shade() { const n = this.beat = (this.beat || 0) + 1, R = this.room, busy = this.tweens.size || this.pend.length || this.state === 'drag' || this.state === 'feeding' || this.m.active?.size || this.rit.R?.g.visible || this.rit.L?.g.visible || this.cats.lives.some(l => l.on), far = this.walk.on && Math.hypot(this.cam.position.x, this.cam.position.z) > 14, due = (l, every) => { if (l.shadow.autoUpdate && every > 1) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = n % every === 0 || !l.shadow.map; } }; const e = TIERS[this.tier].every; due(R.spot, (far ? 4 : busy ? 1 : 3) * (busy && !far ? Math.min(2, e) : e)); due(R.sun, (busy && !far ? 1 : 2) * e); if (e > 1) due(R.fire.cast, e); this.lamps.update(this.time, this.cam); }
  frame(now) {
    const raw = Math.max(0, (now - this.last) / 1000), dt = this.pace.even(raw); this.last = now; this.time += dt; if (!document.hidden && this.pace.watch(raw)) { this.set.sharp = +this.pace.s.toFixed(3); this.resize(); this.dirty(); } if (this.set.fps && this.time > (this.fpsAt || 0)) { this.fpsAt = this.time + .5; $('fps').textContent = `${this.pace.fps} frames a second, ${this.r.domElement.width} × ${this.r.domElement.height}`; } if ($('fps').hidden === !!this.set.fps) $('fps').hidden = !this.set.fps; if (this.time > (this.stillAt || 0)) { this.stillAt = this.time + .3; for (const q of this.stills || []) q.tick(); }
    for (const t of [...this.tweens]) { t.t += dt; const k = Math.min(1, t.t / t.sec); t.f(ease(k)); if (k >= 1) { this.tweens.delete(t); t.done(); } }
    this.pump(); this.m.update(dt);
    if (this.pend.length) { let drew = false; while (this.pend.length && this.pend[0].t <= this.time) { const { s, page } = this.pend.shift(); if (page === this.page && this.sheet) { const x = this.sheet.canvas.getContext('2d'); drawStrike(x, page, s); drew = true; } } if (drew) this.sheet.tex.needsUpdate = true; }
    const s = this.sheet; if (s) {
      if (this.state === 'drag') { const f = 1 - Math.exp(-dt * 13), o = V.copy(this.pos); this.pos.lerp(this.goal, f); this.vel.lerp(o.sub(this.pos).multiplyScalar(-1 / Math.max(dt, .004)), .25); this.tilt = lerp(this.tilt, clamp((this.pos.y - .2) * .72, .06, 1.12), f * .7); s.pose(s.held(this.pos, this.tilt, clamp(.16 + this.vel.length() * .1, 0, .9), clamp(-this.vel.x * .22, -1.2, 1.2))); }
      if (this.state === 'loaded') { if (Math.abs(this.feed - this.feedT) > 1e-4 || this.skew !== this.sk) { const o = this.feed; this.feed = Math.abs(this.feed - this.feedT) < .0008 ? this.feedT : lerp(this.feed, this.feedT, 1 - Math.exp(-dt * 24)); this.m.turn(this.feed - o); this.sk = this.skew; this.posePaper(); } }
      if (!s.obj.userData.free) { const on = ['loaded', 'loose', 'leaving'].includes(this.state) && (this.state !== 'leaving' || this.m.relT); if (on || (this.state === 'feeding' && this.feed > FEED_IN)) s.obj.position.set(this.m.carX, this.m.group.position.y, this.m.group.position.z); else s.obj.position.set(0, 0, 0); }
    }
    this.window = lerp(this.window, this.windowT, 1 - Math.exp(-dt * 3.2)); this.room.open = this.window; this.room.stood = this.walk.k; this.room.dimmed = !!this.dozing; this.walk.update(dt); this.room.update(dt); this.devices.update(dt); this.shelf.update(dt, this.hover, this.taken, this.spot === 'shelf' || (this.walk.on && this.walk.pos.x > 1)); this.camera(dt); this.cam.updateMatrixWorld(true); this.cats.update(dt); this.rit.update(dt); this.cats.after(); this.updateHouse(dt); if (this.time > (this.hs || 0)) { this.hs = this.time + .15; const [g, pan] = this.cats.hear(this.room.fire.o); this.sound.hearth(this.dream.inside ? 0 : this.room.state.fire * Math.min(1, g * 1.6) * .9, pan); } this.dream.update(dt); this.phone?.update(dt); this.shade(); this.phone?.look(); if (this.quality > 0) this.post.render(dt, this.time, this.set.grain, this.set.glow); else this.r.render(this.scene, this.cam);
  }
  camera(dt) {
    this.zoom = lerp(this.zoom, this.zoomT, 1 - Math.exp(-dt * (this.zoomT < 1.2 && this.zoom < 1 ? 1.5 : 3.4))); const i = Math.min(2, Math.floor(this.zoom)), k = ease(this.zoom - i), A = SHOTS[i], B = SHOTS[i + 1]; P1.set(...A[0]).lerp(V.set(...B[0]), k); P2.set(...A[1]).lerp(V.set(...B[1]), k); const asp = this.cam.aspect;
    const wide = this.zoom < 1.5 ? 1.45 : 1.12; if (asp < wide) P1.sub(P2).multiplyScalar(Math.min(1.9, wide / asp)).add(P2);
    this.standK = lerp(this.standK || 0, this.stand && this.zoomT > 1.4 && this.zoomT < 2.6 ? 1 : 0, 1 - Math.exp(-dt * 3)); if (this.standK > .001) { const f = Math.max(1, 1.3 / asp); P1.lerp(V.set(.6, 3.2 + (f - 1) * 1.5, 5.2 * f), this.standK); P2.lerp(V.set(.55, 1.65, -.4), this.standK); }
    const wk = ease(clamp(this.walk.k, 0, 1)), low = 1 - wk; if (wk > 0) { P1.lerp(this.walk.eye, wk); P2.lerp(V.copy(this.walk.eye).addScaledVector(this.walk.dir, 5), wk); }
    if (this.spot) this.sp = this.spot; this.sk2 = lerp(this.sk2 || 0, this.spot ? 1 : 0, 1 - Math.exp(-dt * 2.6)); if (this.sk2 > .001 && this.sp) { const S = SPOTS[this.sp]; V.set(...S[1]); const flat = this.sp === 'chess' && this.set.boardView !== 'chair', tall = this.sp === 'chess' && asp < .9 && !flat; if (tall) V.y += 1.7; (this.sT ||= V.clone()).lerp(V, 1 - Math.exp(-dt * 4)); W1.set(...S[0]); if (asp < 1.3 && !flat) W1.sub(V).multiplyScalar(Math.min(1.8, 1.3 / asp)).add(V); if (this.sp === 'chess' && !flat) { W1.z = Math.min(W1.z, 38.6); if (tall && this.set.boardView === 'chair') { W1.y += 2.6; W1.x = V.x; } } (this.sP ||= W1.clone()).lerp(W1, 1 - Math.exp(-dt * 4)); if (this.sk2 < .06) { this.sT.copy(V); this.sP.copy(W1); } const k = ease(Math.min(1, this.sk2)); P1.lerp(this.sP, k); P2.lerp(this.sT, k); }
    this.rd = lerp(this.rd || 0, this.reading || this.book ? 1 : 0, 1 - Math.exp(-dt * 5)); if (this.rd > .001) { const n = V.set(0, Math.cos(TILT), Math.sin(TILT)), nr = this.nk = lerp(this.nk || 0, this.book ? this.zoomIn || 0 : 0, 1 - Math.exp(-dt * 6)), thin = asp < 1 && this.book, far = this.book || this.pulling ? lerp(4.7 * Math.max(1, 1.5 / asp), 2.9 * Math.max(1, .98 / asp), nr) : 5.35 * Math.max(1, .82 / asp), px = this.sx = lerp(this.sx || 0, thin ? nr * this.side * this.obook.w / 2 : nr * this.look.x * 1.1, 1 - Math.exp(-dt * 7)), py = thin ? -.35 * nr : nr * this.look.y * .8; W1.copy(HOLD).addScaledVector(n, far); W1.y -= .1; W1.x += px; W1.y += py; P1.lerp(this.readRoot.localToWorld(W1), this.rd); W1.copy(HOLD); W1.y -= .14; W1.x += px; W1.y += py; P2.lerp(this.readRoot.localToWorld(W1), this.rd); }
    const fov = lerp(this.rit.wide || this.spot === 'window' || (this.walk.on && this.spot) ? 54 : lerp(36, this.walk.fov * (asp < .8 ? 1.15 : 1), wk), 36, this.rd), nf = lerp(this.cam.fov, fov, 1 - Math.exp(-dt * 4)); if (Math.abs(nf - this.cam.fov) > .005) { this.cam.fov = nf; this.cam.updateProjectionMatrix(); } const m = calm ? 0 : (1 - this.rd * .7) * low; this.lx = lerp(this.lx || 0, this.look.x * m, dt * 2.5); this.ly = lerp(this.ly || 0, this.look.y * m, dt * 2.5); const q = .16 + .1 * (3 - this.zoom); const wide1 = this.spot || this.rd > .2 ? 0 : Math.max(0, 1 - Math.abs(this.zoom - 1) * 1.6) * Math.sign(this.lx) * Math.max(0, Math.abs(this.lx) - .45) * 3.4; P1.x += wide1; P2.x += wide1 * 1.25; P1.x += this.lx * q + (calm ? 0 : Math.sin(this.time * .23) * .015 * low); P1.y += this.ly * q * .6 + (calm ? 0 : Math.sin(this.time * .31) * .012 * low); this.dr = lerp(this.dr || 0, this.drawer.open && innerWidth > 760 ? 205 / this.pxAt(P1, P2) : 0, Math.min(1, dt * 5)); this.cr = lerp(this.cr || 0, this.card.kind && !this.book && innerWidth >= 900 ? (this.spot === 'chess' && this.set.boardView !== 'chair' ? Math.min(215, (innerWidth - innerHeight * .88) / 2 - 8) : 215) / this.pxAt(P1, P2) * (this.spot === 'chess' && P2.z > P1.z ? -1 : 1) : 0, Math.min(1, dt * 4)); P1.x += this.dr - this.cr + this.cats.nudge; P2.x += this.dr - this.cr; const nod = this.dream.slump(P1, P2); this.cam.position.copy(P1); this.cam.lookAt(P2); if (this.sp === 'chess' && this.sk2 > .5 && this.set.boardView !== 'chair' && P1.y - P2.y > 3) { const q = V.set(0, 0, this.table.state.white === false ? 1 : -1).applyQuaternion(this.cam.quaternion.clone().invert()), r = Math.atan2(-q.x, q.y); this.cam.rotateZ(r * Math.min(1, (this.sk2 - .5) * 3)); } if (nod) this.cam.rotateZ(nod * .95);
  }
}
const V = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), W1 = new THREE.Vector3(), PL = new THREE.Plane();
Object.assign(App.prototype, study); for (const part of [house, live]) Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(part));
const app = new App(); window.typewriter = app;
app.boot().catch(e => { console.error(e); $('arrive-note').textContent = 'The desk could not be set up: ' + e.message; $('sit').hidden = true; });
