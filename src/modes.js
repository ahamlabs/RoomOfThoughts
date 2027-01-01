// Writing modes: how a fresh sheet is set up, and what the machine types on it by itself.
import { cols, SIZES, HALF } from './engine.js';

export const MODES = {
  free:       { name: 'Plain sheet', note: 'A blank page and nothing else.' },
  letter:     { name: 'Letter',      note: 'Addresses, date and greeting are typed for you. Make an envelope when you finish.' },
  manuscript: { name: 'Manuscript',  note: 'Double spaced, with a title page, running heads and page numbers.' },
  poem:       { name: 'Poem',        note: 'Wide margins. Lines break only where you break them.' },
  journal:    { name: 'Journal',     note: 'Each sheet opens with the date and time.' },
  script:     { name: 'Script',      note: 'Tab changes between scene, action, character, dialogue and transition.' },
};

const at = (c, r) => ({ op: 'goto', c, r });
const say = s => ({ op: 'text', s });
const centre = (p, s, r) => [at(Math.max(0, Math.round((cols(p) - s.length) / 2)), r), say(s)];
const right = (p, s, r) => [at(Math.max(0, cols(p) - p.rm - s.length), r), say(s)];
const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
const clip = (s, w) => (s.length > w ? s.slice(0, w) : s);

export const longDate = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function setup(mode, f = {}, now = new Date(), no = 1) {
  if (mode === 'poem') return { lm: 16, rm: 10, tm: 14, spacing: 3 };
  if (mode === 'manuscript') return { spacing: 4, tm: 12, lm: 9, rm: 8, title: f.title || '', no };
  if (mode === 'script') return { spacing: 2, tm: 8, lm: 9, rm: 7, el: 'scene', title: f.title || '', no };
  if (mode === 'journal') return { title: longDate(now) };
  if (mode === 'letter') return { title: f.to ? 'Letter to ' + f.to : 'Letter' };
  return {};
}

export function opening(p, f = {}, now = new Date()) {
  const w = cols(p) - 6;
  if (p.size === 'envelope') {
    const ops = []; let r = 5;
    for (const s of [f.from, ...lines(f.fromAddress)].filter(Boolean)) { ops.push(at(4, r), say(clip(s, 32))); r += 2; }
    r = 20;
    for (const s of [f.to, ...lines(f.toAddress)].filter(Boolean)) { ops.push(at(30, r), say(clip(s, cols(p) - 33))); r += 2; }
    return ops;
  }
  if (p.mode === 'letter') {
    const ops = []; let r = 6;
    for (const s of lines(f.fromAddress)) { ops.push(...right(p, clip(s, w), r)); r += 2; }
    ops.push(...right(p, longDate(now), r + 1)); r += 4;
    for (const s of [f.to, ...lines(f.toAddress)].filter(Boolean)) { ops.push(at(p.lm, r), say(clip(s, w))); r += 2; }
    ops.push(at(p.lm, r + 2), say(`Dear ${(f.to || 'friend').split(' ')[0]},`), at(p.lm + 5, r + 6));
    return ops;
  }
  if (p.mode === 'journal') {
    const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const day = now.toLocaleDateString('en-GB', { weekday: 'long' });
    return [at(p.lm, 7), say(`${day}, ${longDate(now)}`), ...right(p, t, 7), at(p.lm, 12)];
  }
  if (p.mode === 'manuscript') {
    const title = (f.title || 'Untitled').toUpperCase();
    if (p.chapter) return [...right(p, `${clip(title, 40)} / ${p.no}`, 5), ...centre(p, `CHAPTER ${p.chapter}`, 30), at(p.lm + 5, 38)];
    if (p.no > 1) return [...right(p, `${clip(title, 40)} / ${p.no}`, 5), at(p.lm, 12)];
    return [...centre(p, clip(title, w), 34), ...(f.author ? centre(p, clip('by ' + f.author, w), 39) : []), at(p.lm + 5, 50)];
  }
  if (p.mode === 'script') return p.no > 1 ? [...right(p, `${p.no}.`, 5), at(p.lm, 10)] : [at(p.lm, 8)];
  return [];
}

// Screenplay elements: indent, right limit, capitals, and what follows a return.
export const ELEMENTS = {
  scene:      { name: 'Scene heading', lm: 9,  end: 7,  upper: true,  next: 'action',    gap: 4 },
  action:     { name: 'Action',        lm: 9,  end: 7,  upper: false, next: 'action',    gap: 4 },
  character:  { name: 'Character',     lm: 28, end: 7,  upper: true,  next: 'dialogue',  gap: 2 },
  dialogue:   { name: 'Dialogue',      lm: 18, end: 16, upper: false, next: 'character', gap: 4 },
  transition: { name: 'Transition',    lm: 44, end: 7,  upper: true,  next: 'scene',     gap: 4 },
};
export function setElement(p, name) {
  const e = ELEMENTS[name];
  p.lm0 = ELEMENTS.scene.lm;
  p.el = name; p.lm = e.lm; p.limit = cols(p) - e.end; p.upper = e.upper;
  p.cur.c = p.lm;
}
export function nextElement(name) {
  const k = Object.keys(ELEMENTS);
  return k[(k.indexOf(name) + 1) % k.length];
}
export const pageRows = size => Math.floor(SIZES[size].h / HALF);
