// Writing engine. No DOM and no 3D: a page is a list of physical strikes on a grid,
// and the text is whatever those strikes add up to. Everything else is a view of this.

export const UNIT = 754;       // page pixels per scene unit (1 unit = 10 cm)
export const HALF = 20;        // half a line, in page pixels. Rows are counted in half lines.
export const SIZES = {
  a4:       { name: 'A4',       w: 1584, h: 2240 },
  letter:   { name: 'Letter',   w: 1629, h: 2104 },
  a5:       { name: 'A5 note',  w: 1116, h: 1584 },
  envelope: { name: 'Envelope', w: 1660, h: 830 },
};
export const PITCH = { pica: 24, elite: 20 };
export const KIND = { INK: 0, XOUT: 1, TAPE: 2, FLUID: 3 };
export const BELL = 7;         // columns before the margin where the bell rings

let n = 0;
export const newId = () => Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 6);
export const colW = p => PITCH[p.pitch] || PITCH.pica;
export const cols = p => Math.floor(SIZES[p.size].w / colW(p));
export const lastRow = p => Math.floor(SIZES[p.size].h / HALF) - p.bm;
export const limitOf = p => p.limit ?? cols(p) - p.rm;

export function createPage(o = {}) {
  const p = {
    id: newId(), created: Date.now(), mode: 'free', title: '', no: 1,
    machine: 'harrow', face: 'elite', paper: 'white', size: 'a4', pitch: 'pica', vintage: true,
    lm: 7, rm: 5, tm: 8, bm: 6, spacing: 3, strikes: [], archived: false, jam: false, el: null, ...o,
  };
  p.cur = o.cur ? { ...o.cur } : { c: p.lm, r: p.tm };
  return p;
}

// What is legible in each cell once corrections are counted. '\0' marks a cell that was x-ed out.
export function cells(p) {
  const m = new Map();
  for (const s of p.strikes) {
    const k = s.r + ':' + s.c, was = m.get(k);
    if (s.k === KIND.INK) { if (!(s.ch === '_' && was && was !== '\0')) m.set(k, s.ch); }
    else if (s.k === KIND.XOUT) m.set(k, '\0');
    else m.delete(k);
  }
  return m;
}

export function rowsOf(p) {
  const rows = new Map();
  for (const [k, ch] of cells(p)) {
    const [r, c] = k.split(':').map(Number);
    (rows.get(r) || rows.set(r, []).get(r)).push([c, ch]);
  }
  return [...rows].sort((a, b) => a[0] - b[0]).map(([r, cs]) => ({ r, cs: cs.sort((a, b) => a[0] - b[0]) }));
}

export function textOf(p) {
  const out = []; let prev = null;
  for (const { r, cs } of rowsOf(p)) {
    let s = '', at = p.lm0 ?? p.lm;
    for (const [c, ch] of cs) {
      while (at < c) { s += ' '; at++; }
      if (ch !== '\0') s += ch;
      at = c + 1;
    }
    s = s.trimEnd();
    if (!s) continue;
    if (prev !== null) for (let i = Math.round((r - prev) / p.spacing); i > 1; i--) out.push('');
    out.push(s); prev = r;
  }
  return out.join('\n');
}
export const wordCount = p => (textOf(p).match(/\S+/g) || []).length;

// The typist operates one page. Each action returns events that the machine, sound and paper act out.
export class Typist {
  constructor(opts = {}) {
    this.page = null;
    this.o = { auto: true, correction: 'tape', ink: 'black', wear: 0, dirt: 0, ribbonLife: 6000, faults: false, rand: Math.random, ...opts };
  }
  get cur() { return this.page?.cur; }

  _strike(ch, k = KIND.INK, c = this.cur.c) {
    const { rand } = this.o, p = this.page;
    const s = {
      ch, c, r: this.cur.r, k,
      p: +Math.min(1, Math.max(.5, .74 + rand() * .26 + ((this.o.weight ?? .5) - .5) * .4)).toFixed(2), s: Math.floor(rand() * 1e6),
      w: +this.o.wear.toFixed(3), d: +this.o.dirt.toFixed(3), i: this.o.ink,
    };
    if (this.o.face && this.o.face !== p.face) s.f = this.o.face;              // the machine was changed mid page
    if (this.o.machine && this.o.machine !== p.machine) s.m = this.o.machine;
    if (k === KIND.INK && rand() < 0.012) s.db = 1;           // the bar bounced
    this.page.strikes.push(s);
    if (k <= KIND.XOUT) {
      this.o.wear = Math.min(1, this.o.wear + 1 / this.o.ribbonLife);
      this.o.dirt = Math.min(1, this.o.dirt + 1 / 14000);
    }
    return s;
  }

  // next: letters in the word that follows a space, when known (pasted text), so lines break cleanly.
  type(ch, next = null) {
    const p = this.page;
    if (!p) return [{ type: 'nopaper' }];
    if (p.jam) return [{ type: 'jam' }];
    if (ch === '\n') return this.newline();
    if (ch === '\t') return this.tab();
    if (p.upper) ch = ch.toUpperCase();
    const ev = [], limit = limitOf(p), auto = this.o.auto && p.mode !== 'poem';
    if (ch === ' ') {
      if (auto && p.cur.c > p.lm && (next === null ? p.cur.c >= limit - 5 : p.cur.c + 1 + next > limit)) return this.newline(true);
      if (p.cur.c >= limit + 3) return [{ type: 'locked' }];
      this._advance(ev, { type: 'space' });
      return ev;
    }
    if (p.cur.c >= limit + (auto ? 3 : 0)) {
      if (!auto || p.cur.r + p.spacing > lastRow(p)) return [{ type: 'locked' }];
      const h = this._strike('-'); h.y = 1; ev.push({ type: 'strike', strike: h }, ...this.newline(true));
    }
    this._advance(ev, { type: 'strike', strike: this._strike(ch) });
    return ev;
  }
  _advance(ev, e) {
    const p = this.page;
    p.cur.c++; ev.push(e);
    if (p.cur.c === limitOf(p) - BELL) ev.push({ type: 'bell' });
  }

  newline(auto = false) {
    const p = this.page;
    if (!p) return [{ type: 'nopaper' }];
    if (p.jam) return [{ type: 'jam' }];
    const step = p.nextStep ? p.nextStep(p) : p.spacing;
    if (p.cur.r + step > lastRow(p)) return [{ type: 'full' }];
    const from = p.cur.c;
    p.cur.r += step; p.cur.c = p.lm; if (auto) (p.wr ||= []).push(p.cur.r);
    if (this.o.faults && p.strikes.length > 60 && this.o.rand() < 1 / 45) { p.jam = true; return [{ type: 'return', from, auto }, { type: 'jammed' }]; }
    return [{ type: 'return', from, auto }];
  }

  tab() {
    const p = this.page, to = p.lm + (Math.floor((p.cur.c - p.lm) / 5) + 1) * 5;
    if (to >= limitOf(p)) return [{ type: 'locked' }];
    p.cur.c = to;
    return [{ type: 'move', tab: true }];
  }

  backspace() {
    const p = this.page;
    if (!p) return [{ type: 'nopaper' }];
    if (p.jam) return [{ type: 'jam' }];
    const m = this.o.correction;
    if (m === 'xout') {
      const on = cells(p);
      for (let c = p.cur.c - 1; c >= 0; c--) {
        const was = on.get(p.cur.r + ':' + c);
        if (was && was !== '\0') return [{ type: 'strike', strike: this._strike('x', KIND.XOUT, c), at: c }];
      }
      return [{ type: 'locked' }];
    }
    if (p.cur.c <= 0) return [{ type: 'locked' }];
    p.cur.c--;
    if (m === 'step' || !cells(p).has(p.cur.r + ':' + p.cur.c)) return [{ type: 'back' }];
    return [{ type: 'back' }, { type: 'cover', strike: this._strike('', m === 'fluid' ? KIND.FLUID : KIND.TAPE) }];
  }

  moveCol(c) {
    if (!this.page) return [{ type: 'nopaper' }];
    this.page.cur.c = Math.max(0, Math.min(cols(this.page) - 1, Math.round(c)));
    return [{ type: 'move' }];
  }
  moveRow(d) {
    const p = this.page;
    if (!p) return [{ type: 'nopaper' }];
    const r = Math.max(2, Math.min(lastRow(p), p.cur.r + d));
    if (r === p.cur.r) return [{ type: 'locked' }];
    p.cur.r = r;
    return [{ type: 'roll', d }];
  }
}
