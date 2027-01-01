// The drawer: a card of settings, plus the sheet list. Built from a plain description of its controls.
import { MACHINES } from './machines.js';
import { INKS, PAPERS, FACES } from './ink.js';
import { SIZES, wordCount, textOf } from './engine.js';
import { MODES } from './modes.js';
import { LIGHTS, DESKS, LAMPS, VIEWS, WALLS, CURTAINS, ROOMS } from './room.js';
import { COVERS, BOXES } from './library.js';
import { SKINS } from './hands.js';
import { SCAPES } from './sound.js';

const names = (o, skip = []) => Object.entries(o).filter(([k]) => !skip.includes(k)).map(([k, v]) => [k, v.name]);
const pick = (key, label, opts, note) => ({ t: 'pick', key, label, opts, note }), range = (key, label, min, max, step, ends) => ({ t: 'range', key, label, min, max, step, ends }), flag = (key, label) => ({ t: 'flag', key, label }), field = (key, label, area) => ({ t: 'field', key, label, area }), act = (id, label) => ({ t: 'act', id, label }), meter = (id, label) => ({ t: 'meter', id, label });

export const TABS = {
  machine: { name: 'Machine', items: [
    { t: 'cards', key: 'machine', label: 'Typewriter', opts: MACHINES },
    meter('ribbon', 'Ribbon left'), { t: 'row', items: [act('ribbon', 'Change the ribbon')] },
    meter('type', 'Type is clean'), { t: 'row', items: [act('clean', 'Brush the type')] },
    range('ribbonLife', 'How long a ribbon lasts', 1000, 20000, 500, ['Short', 'Long']),
    range('weight', 'How hard you strike', 0, 1, .05, ['Light', 'Heavy']),
    flag('faults', 'Let the paper jam now and then'),
  ] },
  paper: { name: 'Paper', note: 'These apply to the next sheet you take. Ink changes at once.', items: [
    pick('paper', 'Paper', names(PAPERS)), pick('size', 'Size', names(SIZES, ['envelope'])), pick('ink', 'Ribbon ink', names(INKS)), pick('face', 'Typeface', names(FACES)),
    pick('pitch', 'Letter width', [['pica', 'Pica, 10 to the inch'], ['elite', 'Elite, 12 to the inch']]), pick('spacing', 'Line spacing', [[2, 'Single'], [3, 'One and a half'], [4, 'Double']]),
    range('lm', 'Left margin', 3, 20, 1, ['Narrow', 'Wide']), range('rm', 'Right margin', 4, 20, 1, ['Narrow', 'Wide']), pick('vintage', 'Impression', [[true, 'Worn and uneven'], [false, 'Clean and even']]), range('stack', 'Sheets in the stack', 5, 60, 1, ['Few', 'A ream']),
  ] },
  writing: { name: 'Writing', items: [
    { t: 'cards', key: 'mode', label: 'What are you writing?', opts: MODES }, { t: 'fields' },
    pick('correction', 'Backspace', [['tape', 'Lifts the letter with tape'], ['fluid', 'Paints it white'], ['xout', 'Strikes it out with x'], ['step', 'Only moves back, like 1935']]), flag('auto', 'Return the carriage for me at the margin'), range('pace', 'Speed when typing pasted text', 3, 30, 1, ['Hunt and peck', 'Stenographer']),
  ] },
  room: { name: 'Room', items: [
    { t: 'rooms' },
    pick('light', 'Light', [['clock', 'Follow the clock'], ...names(LIGHTS)]), range('lampLevel', 'Lamp brightness', .2, 1.4, .05, ['Low', 'Full']),
    flag('rain', 'Rain at the window'), flag('thunder', 'Distant thunder'), flag('fire', 'Fire in the hearth'), flag('flicker', 'Lamp flickers'), flag('dust', 'Dust in the light'),
    pick('view', 'Outside', names(VIEWS)), pick('desk', 'Desk', names(DESKS)), pick('wall', 'Walls', names(WALLS)), pick('curtain', 'Curtains', names(CURTAINS)), pick('lampStyle', 'Lamp', names(LAMPS)), { t: 'things', label: 'On the desk', opts: [['coffee', 'Coffee'], ['pen', 'Pen and ink'], ['ash', 'Ashtray'], ['clock', 'Clock'], ['candle', 'Candle']] }, range('cats', 'Cats', 0, 6, 1, ['None', 'Six']), flag('catsDesk', 'Cats may sit on the desk'), flag('fps', 'Show the frame rate'), flag('blotter', 'Desk blotter'), pick('skin', 'Your hands', Object.entries(SKINS).map(([k, v]) => [k, v[0]])), flag('grain', 'Film grain'), flag('glow', 'Soft glow around lights'), pick('quality', 'Picture quality', [['auto', 'Automatic'], ['high', 'High'], ['low', 'Light']]),
  ] },
  sound: { name: 'Sound', items: [pick('scape', 'What you hear', names(SCAPES)), range('machineVol', 'Typewriter', 0, 1, .05, ['Off', 'Loud']), range('roomVol', 'Room', 0, 1, .05, ['Off', 'Loud']), range('musicVol', 'Music', 0, 1, .05, ['Off', 'Loud'])] },
  library: { name: 'Library', items: [{ t: 'library' }] },
  you: { name: 'You', items: [{ t: 'you' }] },
  keys: { name: 'Keys', items: [{ t: 'keys' }] },
};
const FIELDS = { letter: [field('to', 'To'), field('toAddress', 'Their address', true), field('from', 'From'), field('fromAddress', 'Your address', true), act('envelope', 'Type the envelope')], manuscript: [field('title', 'Title'), field('author', 'Author'), act('chapter', 'Start a new chapter')], script: [field('title', 'Title')] };
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids.flat().filter(k => k != null)); return e; };

export class Drawer {
  constructor(root, app) { this.root = root; this.app = app; this.tab = 'machine'; this.body = root.querySelector('.body'); this.nav = root.querySelector('nav'); this.nav.append(...Object.entries(TABS).map(([k, t]) => el('button', { type: 'button', id: 'tab-' + k, textContent: t.name, onclick: () => this.show(k) }))); root.querySelector('.close').onclick = () => this.close(); }
  get open() { return this.root.classList.contains('open'); }
  show(tab = this.tab) { const change = tab !== this.tab || !this.open; this.tab = tab; if (!this.open) this.app.sound.play('wood', { gain: .5, pan: .6 }); this.root.inert = false; this.root.classList.add('open'); this.draw(); if (change) this.body.scrollTop = 0; }
  close() { if (!this.open) return; this.root.classList.remove('open'); this.root.inert = true; this.app.sound.play('wood', { gain: .4, pan: .6, rate: 1.1 }); this.app.focus(); }
  draw() {
    const T = TABS[this.tab], top = this.body.scrollTop; for (const b of this.nav.children) b.setAttribute('aria-current', b.id === 'tab-' + this.tab);
    const f = document.activeElement?.id; this.body.replaceChildren(...(T.note ? [el('p', { className: 'note', textContent: T.note })] : []), ...T.items.map(i => this.item(i)).flat()); this.body.scrollTop = top; if (f && this.body.querySelector('#' + CSS.escape(f))) document.getElementById(f).focus({ preventScroll: true });
  }
  meters() { if (!this.open || this.tab !== 'machine') return; const s = this.app.set; for (const [id, v] of [['ribbon', 1 - s.wear], ['type', 1 - s.dirt]]) { const m = this.body.querySelector('#m-' + id); if (m) { m.style.setProperty('--v', v); m.nextSibling.textContent = Math.round(v * 100) + '%'; } } }
  item(i) {
    const s = this.app.set, set = (k, v) => { this.app.change(k, v); if (!['range', 'field'].includes(i.t)) this.draw(); };
    if (i.t === 'pick') return el('fieldset', {}, el('legend', { textContent: i.label }), el('div', { className: 'chips' }, i.opts.map(([v, n]) => el('button', { type: 'button', id: `o-${i.key}-${v}`, textContent: n, 'aria-pressed': s[i.key] === v, onclick: () => set(i.key, v) }))));
    if (i.t === 'cards') return el('fieldset', {}, el('legend', { textContent: i.label }), el('div', { className: 'cards' }, Object.entries(i.opts).map(([v, o]) => el('button', { type: 'button', id: `o-${i.key}-${v}`, 'aria-pressed': s[i.key] === v, onclick: () => set(i.key, v) }, el('b', { textContent: o.name }), o.era ? el('i', { textContent: o.era }) : null, el('span', { textContent: o.note })))));
    if (i.t === 'range') { const id = 'r-' + i.key; return el('div', { className: 'range' }, el('label', { htmlFor: id, textContent: i.label }), el('input', { id, type: 'range', min: i.min, max: i.max, step: i.step, value: s[i.key], oninput: e => set(i.key, +e.target.value) }), el('small', {}, el('span', { textContent: i.ends[0] }), el('span', { textContent: i.ends[1] }))); }
    if (i.t === 'flag') return el('label', { className: 'flag' }, el('input', { id: 'f-' + i.key, type: 'checkbox', checked: s[i.key], onchange: e => set(i.key, e.target.checked) }), el('span', { textContent: i.label }));
    if (i.t === 'things') return el('fieldset', {}, el('legend', { textContent: i.label }), el('div', { className: 'chips' }, i.opts.map(([v, n]) => el('button', { type: 'button', id: 'th-' + v, textContent: n, 'aria-pressed': !!s.things[v], onclick: () => set('things', { ...s.things, [v]: !s.things[v] }) }))));
    if (i.t === 'field') { const id = 'x-' + i.key; return el('div', { className: 'field' }, el('label', { htmlFor: id, textContent: i.label }), el(i.area ? 'textarea' : 'input', { id, value: s.fields[i.key], ...(i.area ? { rows: 2 } : {}), oninput: e => this.app.change('fields', { ...this.app.set.fields, [i.key]: e.target.value }) })); }
    if (i.t === 'fields') return (FIELDS[s.mode] || []).map(f => this.item(f));
    if (i.t === 'act') return el('button', { type: 'button', className: 'do', id: 'a-' + i.id, textContent: i.label, onclick: () => this.app.action(i.id) });
    if (i.t === 'rooms') return el('fieldset', {}, el('legend', { textContent: 'A whole room at once' }), el('div', { className: 'chips' }, Object.entries(ROOMS).map(([v, o]) => el('button', { type: 'button', id: 'room-' + v, textContent: o.name, 'aria-pressed': s.room === v, onclick: () => this.app.setRoom(v) }))));
    if (i.t === 'row') return el('div', { className: 'row' }, i.items.map(x => this.item(x)));
    if (i.t === 'meter') { const v = 1 - (i.id === 'ribbon' ? s.wear : s.dirt), m = el('span', { id: 'm-' + i.id, className: 'bar' }); m.style.setProperty('--v', v); return el('div', { className: 'meter' }, el('span', { textContent: i.label }), m, el('span', { textContent: Math.round(v * 100) + '%' })); }
    if (i.t === 'library') return this.library(); if (i.t === 'keys') return this.app.keysPanel(); if (i.t === 'you') return this.app.youPanel();
  }
  library() {
    const a = this.app, cur = a.page, day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), b = (t, f, id) => el('button', { type: 'button', className: 'do', textContent: t, onclick: f, ...(id ? { id } : {}) });
    const sheet = p => el('li', {}, el('button', { type: 'button', onclick: () => { if (p !== cur) { this.close(); a.read(p); } } }, el('b', { textContent: p.title || (textOf(p).trim().split('\n')[0] || 'Blank sheet').slice(0, 34) }), el('span', { textContent: `${p === cur ? 'In the machine' : p.archived ? BOXES[p.mode] : 'On the desk'}, ${wordCount(p)} words, ${day(p.created)}` })));
    const book = k => { const open = this.detail === k.id, box = el('li', { className: 'book' }, el('button', { type: 'button', onclick: () => a.pull(k.id, true) }, el('b', { textContent: k.title }), el('span', { textContent: [k.author, k.type === 'typed' ? 'typescript' : k.type === 'bound' ? 'bound by you' : k.type === 'txt' ? 'text' : k.type.toUpperCase(), k.at ? `page ${k.at + 1} of ${k.pages}` : ''].filter(Boolean).join(', ') })), b(open ? 'Done' : 'Details', () => { this.detail = open ? null : k.id; this.sure = null; a.syncShelf(); this.draw(); })); if (open) { const f = (key, label) => el('div', { className: 'field' }, el('label', { htmlFor: `b-${key}`, textContent: label }), el('input', { id: `b-${key}`, value: k[key] || '', oninput: e => { k[key] = e.target.value; a.dirty(); } })); box.append(el('div', { className: 'detail' }, f('title', 'Title'), f('author', 'Author'), f('tags', 'Tags'), this.swatches(k.colour, c => { k.colour = c; a.syncShelf(); a.dirty(); this.draw(); }), el('div', { className: 'row' }, k.type === 'typed' ? [b('Write on it', () => a.writeOn(k)), b('Save as Word, text or PDF', () => a.saveCard(k)), b('Take the sheets out', () => a.takeOut(k)), b(this.sure === k.id ? 'Remove it for good' : 'Remove from the shelf', () => { if (this.sure === k.id) a.discard(k); else this.sure = k.id; this.draw(); })] : k.type === 'bound' ? [b('Render to PDF', () => a.exportBook(k, 'pdf')), b('Save as EPUB', () => a.exportBook(k, 'epub')), b('Unbind', () => { a.unbind(k); this.draw(); })] : b(this.sure === k.id ? 'Remove it for good' : 'Remove from the shelf', () => { if (this.sure === k.id) a.discard(k); else this.sure = k.id; this.draw(); })))); } return box; };
    const results = el('div', { id: 'results' }), fill = () => { const r = a.search(this.q || ''), out = []; if (r.books.length) out.push(el('h3', { textContent: 'Books' }), el('ul', { className: 'pages' }, r.books.map(book))); const own = [...(cur && !this.q ? [cur] : []), ...r.pages]; if (own.length) out.push(el('h3', { textContent: 'Your writing' }), el('ul', { className: 'pages' }, own.map(sheet))); if (!out.length) out.push(el('p', { textContent: 'Nothing on the shelf matches that.' })); results.replaceChildren(...out); }; fill();
    const live = a.pages.filter(p => !p.archived), loose = a.pages.filter(p => !p.book && p !== cur && p.strikes.length), m = a.months(), top = Math.max(1, ...m.map(x => x.w)), B = this.bindForm ||= { title: '', author: a.set.fields.author || '', dedication: '', colour: 'oxblood', ids: null }, chosen = new Set((B.ids || live.filter(p => p !== cur && p.strikes.length).map(p => p.id))), bf = (key, label) => el('div', { className: 'field' }, el('label', { htmlFor: 'bind-' + key, textContent: label }), el(key === 'dedication' ? 'textarea' : 'input', { id: 'bind-' + key, value: B[key], ...(key === 'dedication' ? { rows: 2 } : {}), oninput: e => { B[key] = e.target.value; } }));
    return [el('p', { className: 'note', textContent: a.durable ? 'Everything here is kept in this browser only, so save a copy of anything you care about.' : 'This browser is not letting the desk save, so download your pages before you leave.' }), el('div', { className: 'row' }, b('Walk to the shelf', () => a.goShelf()), b('Open a Word file', () => a.action('word')), b('Type up my Google Docs', () => a.docsCard()), b('Bring in PDF, EPUB or text', () => a.action('bring'))),
      el('div', { className: 'field' }, el('label', { htmlFor: 'q-lib', textContent: 'Card index' }), el('input', { id: 'q-lib', type: 'search', placeholder: 'Title, author, tag, or words you typed', value: this.q || '', oninput: e => { this.q = e.target.value; fill(); } })), results,
      el('details', { id: 'd-bind', open: !!this.bindOpen, ontoggle: e => { this.bindOpen = e.target.open; } }, el('summary', { textContent: 'Bind sheets into a book' }), loose.length ? [el('ul', { className: 'pages ticks' }, loose.map(p => el('li', {}, el('label', { className: 'flag' }, el('input', { type: 'checkbox', id: 'tick-' + p.id, checked: chosen.has(p.id), onchange: e => { e.target.checked ? chosen.add(p.id) : chosen.delete(p.id); B.ids = [...chosen]; } }), el('span', { textContent: p.title || textOf(p).trim().split('\n')[0].slice(0, 32) || 'Sheet' }))))), bf('title', 'Title'), bf('author', 'Author'), bf('dedication', 'Dedication'), this.swatches(B.colour, c => { B.colour = c; this.draw(); }), b('Bind it', () => { a.bind({ ...B, ids: loose.filter(p => chosen.has(p.id)).map(p => p.id) }); this.bindForm = null; }, 'a-bind')] : el('p', { textContent: 'Take a finished page out of the machine first.' })),
      el('fieldset', {}, el('legend', { textContent: 'Save copies of the sheets on the desk' }), el('div', { className: 'row' }, [['pdf', 'Render to PDF'], ['docx', 'Word'], ['txt', 'Text'], ['md', 'Markdown'], ['png', 'Image of the open page'], ['copy', 'Copy the text']].map(([k, n]) => this.item(act('save-' + k, n))))),
      m.length ? el('fieldset', {}, el('legend', { textContent: 'What you have written' }), m.map(x => { const r = el('div', { className: 'meter' }, el('span', { textContent: x.t }), el('span', { className: 'bar' }), el('span', { textContent: x.w })); r.children[1].style.setProperty('--v', x.w / top); r.title = `${x.n} sheets, ${x.w} words`; return r; }), el('small', { textContent: 'Words per month' })) : null].filter(Boolean);
  }
  swatches(cur, f) { return el('fieldset', {}, el('legend', { textContent: 'Cover' }), el('div', { className: 'chips' }, Object.entries(COVERS).map(([k, [n, c]]) => { const x = el('button', { type: 'button', className: 'swatch', title: n, 'aria-label': n, 'aria-pressed': k === cur, onclick: () => f(k) }); x.style.background = c; return x; }))); }
}
// One small card for whatever object is being used. It goes away when you go back to work.
export class Card {
  constructor(root, app) { this.root = root; this.app = app; this.kind = null; }
  show(title, nodes, kind) { const f = this.root.contains(document.activeElement) ? document.activeElement.id : null, top = this.root.scrollTop, same = kind && this.kind === kind; this.kind = kind || 'break'; this.root.dataset.kind = this.kind; this.root.replaceChildren(el('header', {}, el('h2', { textContent: title }), el('button', { type: 'button', textContent: 'Close', onclick: () => { this.hide(); if (!this.app.book) this.app.leaveSpot(); this.app.focus(); } })), ...nodes.filter(Boolean)); this.root.hidden = false; if (same) this.root.scrollTop = top; if (f) document.getElementById(f)?.focus({ preventScroll: true }); $hint(); }
  hide() { this.kind = null; this.root.hidden = true; }
}
const $hint = () => document.getElementById('hint').classList.remove('on');
