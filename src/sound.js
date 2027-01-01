// Every sound is synthesised here: struck metal as decaying resonances, paper and rain as shaped noise.
export const SCAPES = {
  silence: { name: 'Midnight silence' }, rain: { name: 'Rainy night' }, library: { name: 'Quiet library' },
  office: { name: 'Old office' }, fire: { name: 'Fireplace' }, city: { name: 'Distant city' },
};
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

export class Sound {
  constructor() { this.vol = { machine: .8, room: .5 }; this.b = {}; this.scape = null; this.last = {}; this.wet = {}; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A({ latencyHint: 'interactive' }); this.sr = c.sampleRate;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = .002; comp.release.value = .12; comp.connect(c.destination); this.master = comp;
    this.mach = c.createGain(); this.amb = c.createGain(); this.mach.connect(comp); this.amb.connect(comp); this.outside = c.createBiquadFilter(); this.outside.type = 'lowpass'; this.outside.frequency.value = 3400; this.outG = c.createGain(); this.outside.connect(this.outG).connect(this.amb);
    const ir = this.buf(.9, (t, i, L) => (Math.random() * 2 - 1) * Math.exp(-t * 7.5) * (t < .004 ? 0 : 1), 2), rv = c.createConvolver(); rv.buffer = ir; const send = c.createGain(); send.gain.value = .16; this.mach.connect(send); send.connect(rv); rv.connect(comp);
    this.levels(); if (this.voice) this.setVoice(this.voice); this.common(); if (this.scape) { const s = this.scape; this.scape = null; this.setScape(s); }
  }
  levels() { if (!this.ctx) return; const t = this.ctx.currentTime; this.mach.gain.setTargetAtTime(this.vol.machine ** 1.5 * 1.5, t, .05); this.amb.gain.setTargetAtTime(this.vol.room ** 1.5 * 1.3, t, .2); }
  air(open) { if (!this.ctx) return; const t = this.ctx.currentTime; this.outside.frequency.setTargetAtTime(3400 + open * 15000, t, .15); this.outG.gain.setTargetAtTime(1 + open * .9, t, .15); }
  buf(sec, fn, ch = 1) { const n = Math.ceil(sec * this.sr), b = this.ctx.createBuffer(ch, n, this.sr); for (let k = 0; k < ch; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = fn(i / this.sr, i, n); } return b; }

  // modes: [frequency, level, decay]. noise: [level, decay, brightness 0..1], brightness sets a one-pole filter.
  hit(sec, modes, noises, delay = 0) {
    const ph = modes.map(() => rnd(6.28)), lp = noises.map(() => 0), hp = noises.map(() => 0);
    return this.buf(sec, t0 => {
      const t = t0 - delay; if (t < 0) return 0; let v = 0;
      for (let i = 0; i < modes.length; i++) v += Math.sin(6.28318 * modes[i][0] * t + ph[i]) * modes[i][1] * Math.exp(-t / modes[i][2]);
      for (let i = 0; i < noises.length; i++) { const [l, d, b] = noises[i], w = Math.random() * 2 - 1; lp[i] += (w - lp[i]) * b; hp[i] += (lp[i] - hp[i]) * .03; v += (lp[i] - hp[i]) * l * Math.exp(-t / d); }
      return v * Math.min(1, t / .0004);
    });
  }
  mix(sec, parts) { const b = this.buf(sec, () => 0), d = b.getChannelData(0); for (const [src, at, g] of parts) { const s = src.getChannelData(0), o = Math.floor(at * this.sr); for (let i = 0; i < s.length && i + o < d.length; i++) d[i + o] += s[i] * g; } return b; }

  setVoice(v) {                                      // rebuilds the machine's own set of sounds
    this.voice = v; if (!this.ctx) return; const { pitch: p, body: B, ping: P, sharp: S } = v, many = (n, f) => Array.from({ length: n }, f), j = () => rnd(.95, 1.05);
    this.b.key = many(9, () => { const q = p * j(), lever = this.hit(.03, [[1350 * q, .1, .006]], [[.5, .004, .6]]), slug = this.hit(.17, [[128 * q, .62 * B, .03], [246 * q, .34 * B, .022], [890 * q, .2, .013], [2140 * q, .13 * P, .02], [3370 * q * j(), .1 * P, .028], [5230 * q * j(), .06 * P * S, .02]], [[1.25 * S, .0045, .85], [.8 * B, .017, .16]]); return this.mix(.2, [[lever, 0, .5], [slug, rnd(.011, .017), .95]]); });
    this.b.up = many(5, () => this.hit(.06, [[1750 * p * j(), .06, .008], [2900 * p * j(), .03 * P, .014]], [[.28, .006, .5]]));
    this.b.space = many(4, () => this.hit(.16, [[92 * p * j(), .7 * B, .035], [187 * p, .36 * B, .026], [610 * p * j(), .16, .015]], [[.55, .009, .3], [.5 * B, .024, .1]]));
    this.b.shift = many(3, () => this.mix(.16, [[this.hit(.12, [[164 * p * j(), .45 * B, .026], [1220 * p, .12, .016], [2650 * p * j(), .07 * P, .03]], [[.7, .008, .45]]), 0, 1], [this.hit(.05, [[2100 * p, .05, .01]], [[.3, .005, .6]]), .035, .7]]));
    this.b.tick = many(5, () => this.hit(.035, [[2300 * p * j(), .13, .004], [4100 * p * j(), .06, .006]], [[.5, .0022, .8]]));
    this.b.ratchet = many(3, () => this.mix(.12, [0, .026, .051].map(a => [this.hit(.05, [[780 * p * j(), .2, .008], [1900 * p * j(), .12, .009]], [[.65, .004, .5]]), a + rnd(.004), rnd(.7, 1)])));
    this.b.stop = many(3, () => this.hit(.3, [[84 * p * j(), .8 * B, .05], [171 * p, .5 * B, .036], [530 * p, .2, .03], [1480 * p * j(), .1 * P, .05]], [[1, .006, .6], [.7, .03, .12]]));
    const f = v.bell; this.b.bell = [this.hit(2.4, [[f, .34, .62], [f * 1.003, .2, .5], [f * 2.41, .16, .3], [f * 3.9, .09, .16], [f * 5.2, .05, .08]], [[.3, .002, .9]])];
    this.level({ key: .72, up: .16, space: .66, shift: .5, tick: .3, ratchet: .42, stop: .75, bell: .7 });
  }
  // Bring each family to a set peak, keeping the differences between its takes.
  level(peaks) { for (const [k, want] of Object.entries(peaks)) { let m = 0; for (const b of this.b[k]) for (const v of b.getChannelData(0)) m = Math.max(m, Math.abs(v)); for (const b of this.b[k]) { const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] *= want / m; } } }
  common() {
    const sl = (sec, env, b, hp = .02) => { let l = 0, h = 0; return this.buf(sec, t => { const w = Math.random() * 2 - 1; l += (w - l) * b; h += (l - h) * hp; return (l - h) * env(t / sec, t); }); }, hump = (a, b) => x => Math.sin(Math.PI * Math.min(1, x)) ** a * b;
    this.b.lift = [0, 1, 2].map(() => sl(.34, x => Math.sin(Math.PI * x ** .6) ** 1.4 * .42 * (.7 + .3 * Math.random()), .5, .2)); this.b.feed = [sl(.75, x => hump(.7, .22)(x) * (.75 + .25 * Math.sin(x * 60)), .32, .1)]; this.b.pull = [sl(.55, x => Math.sin(Math.PI * x ** 1.5) * .5, .55, .16)]; this.b.settle = [0, 1].map(() => sl(.26, x => (1 - x) ** 3 * .5, .2, .02)); this.b.roller = [0, 1, 2].map(() => sl(.13, hump(1, .28), .09, .01)); this.b.flip = [0, 1, 2].map(() => sl(.42, x => (Math.sin(Math.PI * x ** .7) ** 2 * .34 + (x > .72 && x < .8 ? .35 : 0)), .48, .18)); this.b.brush = [sl(.9, (x, t) => Math.abs(Math.sin(t * 22)) ** 2 * .26 * (1 - x * .4), .7, .4)];
    this.b.crumple = [this.mix(.8, Array.from({ length: 46 }, () => [this.hit(.03, [], [[rnd(.4, 1.4), rnd(.001, .006), rnd(.4, .9)]]), rnd(.75) ** 1.2, rnd(.2, .8)]))]; this.b.click = [this.hit(.05, [[1900, .2, .004], [620, .3, .01]], [[.8, .002, .7]])]; this.b.wood = [this.hit(.2, [[140, .6, .03], [310, .3, .02]], [[.5, .01, .15]])]; this.b.sip = [sl(.5, x => Math.sin(Math.PI * x) ** 2 * .13 * (.5 + x), .8, .5)]; this.b.jam = [this.mix(.5, [0, .05, .09, .16].map(a => [this.b.crumple[0], a, .5]))]; this.b.shutter = [this.mix(.3, [[this.b.click[0], 0, 1], [this.hit(.06, [[900, .2, .01]], [[.9, .006, .5]]), .05, 1], [this.b.click[0], .13, .8]])];
    this.b.clink = [0, 1, 2].map(() => this.hit(.5, [[2650 * rnd(.93, 1.07), .3, .09], [4120 * rnd(.95, 1.05), .22, .06], [6300, .1, .03], [980, .2, .012]], [[.4, .002, .8]])); this.b.pour = [this.mix(2.9, Array.from({ length: 210 }, () => { const at = rnd(2.6); return [this.hit(.05, [[(520 + at * 330) * rnd(.6, 1.7), .3, rnd(.006, .02)]], [[.12, .012, .25]]), at, rnd(.15, .6) * Math.min(1, at * 6)]; }))]; this.b.flint = [this.mix(.3, [0, .02, .037, .05].map(a => [this.hit(.03, [[3100, .06, .003]], [[1, .004, .9]]), a, 1]).concat([[sl(.24, x => (1 - x) ** 2 * .4, .3, .05), .07, 1]]))]; this.b.burn = [this.mix(1.1, [[sl(1.1, x => Math.sin(Math.PI * x) * .1, .7, .5), 0, 1], ...Array.from({ length: 24 }, () => [this.hit(.01, [], [[1, .0012, .9]]), rnd(1), rnd(.1, .4)])])]; this.b.inhale = [sl(1.2, x => Math.sin(Math.PI * x ** 1.3) ** 1.5 * .2, .4, .16)]; this.b.step = [0, 1, 2, 3].map(() => this.hit(.2, [[rnd(68, 82), .8, .03], [rnd(150, 185), .3, .018], [rnd(420, 520), .08, .01]], [[.5, .012, .12], [.12, .03, .3]])); this.b.exhale = [sl(1.7, x => Math.sin(Math.PI * x ** .5) ** 2 * .2, .22, .06)]; this.b.needle = [this.mix(.6, [[this.hit(.2, [[90, .8, .04], [210, .3, .03]], [[.8, .01, .3]]), 0, 1], [sl(.5, x => (1 - x) * .14, .5, .3), .05, 1]])]; this.b.sash = [this.mix(1, [[sl(.85, (x, t) => Math.sin(Math.PI * x) * (.35 + .25 * Math.sin(t * 95)), .12, .02), 0, 1], [this.b.wood[0], .8, 1]])]; this.b.alarm = [this.mix(2.6, Array.from({ length: 44 }, (_, i) => [this.hit(.5, [[1830, .3, .12], [2790, .2, .09], [4400, .12, .05]], [[.3, .002, .9]]), i * .055, .5]))];
    this.b.ding = [this.hit(.9, [[1318, .3, .22], [2637, .1, .12], [1976, .14, .3]], [])];
    this.catVoices(sl);
    this.level({ clink: .35, pour: .4, flint: .45, burn: .16, exhale: .2, inhale: .16, step: .45, needle: .45, sash: .4, alarm: .5, lift: .34, feed: .26, pull: .4, settle: .34, roller: .22, flip: .36, brush: .24, crumple: .6, click: .4, wood: .55, sip: .14, jam: .5, shutter: .5, meow: .34, chirp: .26, hiss: .3, purr: .3, crunch: .3, lick: .1, scratch: .2, kibble: .4 });
  }
  // The hearth: a low breath of flame and the wood cracking, heard from where it stands.
  hearth(level, pan) {
    if (!this.ctx) return; if (this.scape === 'fire') level = 0; const c = this.ctx; if (!this.hf) { if (level < .01) return; let a = 0, b = 0, z = 0, cr = 0, hiss = 0; const s = c.createBufferSource(), n = Math.ceil(9 * this.sr), raw = this.buf(9, t => { const w = Math.random() * 2 - 1; a += (w - a) * .016; b += (a - b) * .003; if (Math.random() < .00011) cr = rnd(.3, 1.5) ** 2 * .5; if (Math.random() < .000012) hiss = .25; cr *= .9925; hiss *= .99992; z += (w - z) * .45; return (a - b) * (1.7 + .5 * Math.sin(t * 1.396)) + z * cr + (w - z) * hiss * .1; }), d = raw.getChannelData(0), f = Math.ceil(.3 * this.sr); for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; } s.buffer = raw; s.loop = true; s.loopStart = .3; s.loopEnd = 9; const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = 0; s.connect(g).connect(p).connect(this.amb); s.start(); this.hf = { g, p }; }
    this.hf.g.gain.setTargetAtTime(level, c.currentTime, .15); this.hf.p.pan.setTargetAtTime(pan, c.currentTime, .15);
  }
  // Cats. A purr is some twenty-five little claps of the vocal folds a second, going in and out with the breath.
  // A meow is a buzzing pitch that rises and falls while the mouth opens and shuts, which moves the resonances.
  catVoices(sl) {
    { let next = 0, a = 0, lp = 0, l2 = 0, age = 1; const T = 2.8; this.b.purr = [this.buf(T, t => { const inn = t % T < 1.3, u = inn ? (t % T) / 1.3 : ((t % T) - 1.3) / 1.5, env = Math.sin(Math.PI * Math.min(1, u)) ** .45, f = inn ? 27 : 23.5; age += 1 / this.sr; if (t >= next) { next = t + (1 / f) * rnd(.93, 1.07); age = 0; a = rnd(.75, 1); } const n = Math.random() * 2 - 1; lp += (n - lp) * .055; l2 += (lp - l2) * .02; const p = Math.exp(-age * 85); return env * a * p * (Math.sin(age * 6.283 * 72) * .8 + Math.sin(age * 6.283 * 146) * .5 + Math.sin(age * 6.283 * 290) * .16 + (lp - l2) * 3.4) * (inn ? .85 : 1); })]; }
    const voice = (sec, pitch, open, breath = .03) => { let ph = 0; return this.buf(sec, t => { const x = t / sec, f = pitch(x) * (1 + .008 * Math.sin(t * 38)), o = open(x), F1 = 480 + o * 620, F2 = 1350 + o * 750 - x * 250; ph += f / this.sr * 6.28318; let v = 0; for (let k = 1; k < 13; k++) { const h = f * k; if (h > 7500) break; v += Math.sin(ph * k + k * k * .4) * (.9 / (1 + ((h - F1) / 210) ** 2) + .55 / (1 + ((h - F2) / 300) ** 2) + .12 / (1 + ((h - 3600) / 600) ** 2) + .05 / k); } return (v + (Math.random() * 2 - 1) * breath) * Math.sin(Math.PI * Math.min(1, x * 1.0)) ** .7 * Math.min(1, t * 22); }); };
    this.b.meow = [0, 1, 2].map(i => { const p = rnd(520, 640), d = rnd(.55, .85); return voice(d, x => p * (1 + .32 * Math.sin(Math.PI * Math.min(1, x * 1.5)) - .28 * x * x * (i ? 1 : .6)), x => Math.sin(Math.PI * x ** .8)); }); this.b.chirp = [0, 1, 2].map(() => { const p = rnd(430, 520); return voice(.34, x => p * (1 + .55 * x) * (1 + .09 * Math.sin(x * 58)), x => .15 + .5 * x, .02); });
    this.b.hiss = [0, 1].map(() => sl(.75, x => Math.min(1, x * 14) * (1 - x) ** .8 * .6 * (.75 + .25 * Math.random()), .8, .35)); this.b.crunch = Array.from({ length: 5 }, () => this.mix(.16, Array.from({ length: 7 }, () => [this.hit(.03, [[rnd(900, 1900), .1, .003]], [[rnd(.5, 1.3), rnd(.002, .006), rnd(.3, .7)]]), rnd(.1), rnd(.3, .9)]))); this.b.lick = [0, 1].map(() => sl(.13, x => Math.sin(Math.PI * x) ** 2 * .3, .6, .25)); this.b.scratch = [0, 1, 2].map(() => sl(.42, x => Math.sin(Math.PI * x) ** 1.3 * .4 * (.6 + .4 * Math.random()), .42, .1)); this.b.kibble = [this.mix(2, Array.from({ length: 170 }, () => [this.hit(.04, [[rnd(1300, 3200), .22, rnd(.004, .01)], [rnd(500, 900), .12, .006]], [[.5, .002, .7]]), rnd(1.85), rnd(.2, .8)]))];
  }
  play(name, { gain = 1, pan = 0, rate = 1, delay = 0, bus } = {}) {
    if (!this.ctx || !this.b[name]) return; const a = this.b[name]; let i = Math.floor(Math.random() * a.length); if (a.length > 1 && i === this.last[name]) i = (i + 1) % a.length; this.last[name] = i;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = a[i]; s.playbackRate.value = rate * rnd(.975, 1.025); g.gain.value = gain * rnd(.86, 1.06); p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(g).connect(p).connect(bus || this.mach); s.start(c.currentTime + delay); return s;
  }
  // The carriage running home: escapement teeth passing faster and faster, then the stop.
  returnRun(dur, dist, pan) { const n = Math.max(3, Math.round(dist * 26)); for (let i = 0; i < n; i++) { const x = i / n; this.play('tick', { gain: .32 + x * .22, delay: dur * (1 - (1 - x) ** 1.7) * .96, pan: pan * (1 - x), rate: .85 + x * .3 }); } this.play('ratchet', { gain: .75 }); this.play('stop', { gain: .3 + Math.min(1, dist) * .55, delay: dur * .97, pan: .15 }); }
  thunder(delay = 2) {
    if (!this.ctx) return; const c = this.ctx; let l = 0, l2 = 0; const len = rnd(4, 7), pk = [rnd(.2), rnd(.3, .9), rnd(1, 2.2)], b = this.buf(len, t => { l += (Math.random() * 2 - 1 - l) * .018; l2 += (l - l2) * .05; return (l * .5 + l2) * 6 * Math.min(1, t * 6) * (pk.reduce((a, q) => a + Math.exp(-Math.abs(t - q) * 2.6), 0) * .5 + .35) * Math.exp(-t * .75); }), s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = rnd(.5, .95); s.connect(g).connect(this.outside); s.start(c.currentTime + delay);
  }

  setScape(name) {
    if (name === this.scape) return; this.scape = name; if (!this.ctx) return; const c = this.ctx, now = c.currentTime;
    if (this.bed) { const o = this.bed; clearInterval(o.timer); o.g.gain.setTargetAtTime(0, now, .8); setTimeout(() => { o.src.forEach(s => { try { s.stop(); } catch { } }); o.g.disconnect(); }, 5000); }
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, now, 1.2); g.connect(['rain', 'city', 'silence'].includes(name) ? this.outside : this.amb); const bed = this.bed = { g, src: [], timer: 0 };
    const loop = (sec, f, gain) => { const x = Math.ceil(.4 * this.sr), raw = this.buf(sec + .4, f, 2); const o = c.createBuffer(2, raw.length - x, this.sr); for (let k = 0; k < 2; k++) { const a = raw.getChannelData(k), d = o.getChannelData(k); d.set(a.subarray(0, d.length)); for (let i = 0; i < x; i++) { const m = i / x; d[i] = a[i] * Math.sqrt(m) + a[d.length + i] * Math.sqrt(1 - m); } } const s = c.createBufferSource(); s.buffer = o; s.loop = true; const q = c.createGain(); q.gain.value = gain; s.connect(q).connect(g); s.start(); bed.src.push(s); };
    const shaped = (b, h) => { let l = 0, k = 0; return () => { l += (Math.random() * 2 - 1 - l) * b; k += (l - k) * h; return l - k; }; }, every = (ms, f) => { bed.timer = setInterval(() => { if (!document.hidden) f(); }, ms); };
    const rain = lvl => { const a = shaped(.5, .12), d = shaped(.05, .004); let dr = 0, df = 0, ph = 0; loop(9, t => { if (Math.random() < .0011) { dr = rnd(.25, 1); df = rnd(900, 3800); } dr *= .9965; ph += df / this.sr * 6.283; return a() * .3 + d() * .5 + Math.sin(ph) * dr * dr * .09; }, lvl); };
    const tone = shaped(.012, .002); loop(7, () => tone() * 1.1, .5);
    if (name === 'rain') rain(.62);
    if (name === 'silence') { const e = shaped(.004, .0006); loop(11, () => e() * 1.8, .5); every(1000, () => this.play('click', { gain: .035, rate: .8 + (this.tk = !this.tk) * .12, pan: .5, bus: g })); }
    if (name === 'library') every(1000, () => { this.play('click', { gain: .045, rate: .62 + (this.tk = !this.tk) * .08, pan: -.4, bus: g }); if (Math.random() < .055) this.play('flip', { gain: rnd(.12, .3), pan: rnd(-.9, .9), bus: g }); if (Math.random() < .012) this.play('wood', { gain: .16, pan: rnd(-.8, .8), bus: g }); });
    if (name === 'office') { const h = shaped(.03, .004); loop(8, t => h() * .55 + Math.sin(t * 6.28318 * 100) * .006, .7); let burst = 0, where = .5; every(118, () => { if (burst > 0) { burst--; if (Math.random() < .8) this.play('key', { gain: rnd(.035, .075), pan: where, rate: .8, bus: g }); if (!burst) this.play('bell', { gain: .018, pan: where, bus: g }); } else if (Math.random() < .03) { burst = Math.round(rnd(8, 46)); where = rnd(-.9, .9); } if (Math.random() < .002) this.play('wood', { gain: .1, bus: g }); }); }
    if (name === 'fire') { const a = shaped(.02, .003), z = shaped(.3, .1); let cr = 0; loop(10, t => { if (Math.random() < .00022) cr = rnd(.25, 1.3); cr *= .994; return a() * (1.4 + .4 * Math.sin(t * 2.1)) + z() * .05 + (Math.random() * 2 - 1) * cr * cr * .5; }, .75); }
    if (name === 'city') { const a = shaped(.009, .0009); loop(12, t => a() * 2.4, .8); every(1000, () => { if (Math.random() < .09) { const s = c.createBufferSource(); let l = 0; const d = rnd(4, 8); s.buffer = this.buf(d, t => { l += (Math.random() * 2 - 1 - l) * (.03 + .05 * Math.sin(Math.PI * t / d)); return l * Math.sin(Math.PI * t / d) ** 3 * .8; }); const p = c.createStereoPanner(), n = c.currentTime, q = Math.random() < .5 ? 1 : -1; p.pan.setValueAtTime(-q * .8, n); p.pan.linearRampToValueAtTime(q * .8, n + d); s.connect(p).connect(g); s.start(); } }); }
  }
}
