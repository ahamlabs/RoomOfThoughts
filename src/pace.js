// Even steps and the right picture size. No 3D here.
// ---- even steps, and a picture as sharp as the machine can keep smooth ----
export class Pace {
  constructor(app, sharp = 1) { this.app = app; this.s = Math.max(.5, Math.min(1, +sharp || 1)); this.l = []; this.rest = 90; this.step = 1 / 60; this.owed = 0; this.good = 0; this.fps = 60; }
  // Browsers report frame times that jitter by a millisecond or three. Moving by the smoothed time, and paying back the difference slowly, is what looks even.
  even(raw) { if (raw > .1) { this.owed = 0; return Math.min(.05, raw); } this.step += (raw - this.step) * (Math.abs(raw - this.step) > this.step * .6 ? .35 : .08); this.owed = Math.max(-.02, Math.min(.02, this.owed + raw - this.step)); const pay = this.owed * .08; this.owed -= pay; return Math.min(.05, Math.max(.001, this.step + pay)); }
  ratio(w, h, dpr, quality) { if (!quality) return Math.max(.45, Math.min(dpr, 1, Math.sqrt((this.app.most || 1e6) / (w * h))) * this.s); const most = this.app.set.quality === 'high' ? 6e6 : this.app.most || 3.4e6; return Math.max(.6, Math.min(dpr, 2, Math.sqrt(most / (w * h))) * (this.app.set.quality === 'auto' ? this.s : 1)); }
  // Past a point a blurred picture is worse than a plainer room.
  lighter() { this.app.simpler(); this.tried = null; this.bad = 0; this.s = Math.min(1, this.s * 1.15); this.rest = 60; this.l = []; }
  // returns true when the picture size should change
  watch(raw) {
    if (raw > .25) { this.l = []; this.rest = 45; return false; } if (this.rest-- > 0) return false; this.l.push(raw); if (this.l.length < 40) return false; const m = [...this.l].sort((a, b) => a - b)[20]; this.l = []; this.fps = Math.round(1 / m); if (this.app.set.quality !== 'auto') return false;
    if (this.tried) { const helped = m < this.tried.m * .94; if (!helped) { if (++this.tried.n > 1) { this.s = this.tried.s; this.tried = null; if (Math.abs(m * 30 - 1) > .05 && this.app.quality > 0 && !this.last) { this.last = true; this.lighter(); return true; } this.hold = 45; this.rest = 45; return true; } } else this.tried = null; }          // a smaller picture did not help, so something else sets the pace
    if (this.hold > 0) { this.hold--; return false; }
    if (m > 1 / 50) { this.good = 0; if (this.s <= .72 && this.app.quality > 0) { this.lighter(); return true; } if (this.s <= .56) return false; this.tried ||= { m, s: this.s, n: 0 }; this.bad = this.s; this.badAt = this.app.time; this.s = Math.max(.55, this.s * Math.max(.78, Math.min(.92, Math.sqrt(1 / 58 / m)))); this.rest = 30; return true; }
    if (m < 1 / 56 && this.s < 1 && ++this.good >= 6) { this.good = 0; const to = Math.min(1, this.s * 1.09); if (this.bad && to >= this.bad * .99 && this.app.time - this.badAt < 90) return false; this.s = to; this.rest = 30; return true; } return false;
  }
}
