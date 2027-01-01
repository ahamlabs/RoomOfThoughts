import test from 'node:test';
import assert from 'node:assert/strict';
import { Typist, createPage, textOf, limitOf, lastRow, cols, KIND } from '../src/engine.js';
import { opening, setElement, setup, nextElement } from '../src/modes.js';
import { toMarkdown } from '../src/text.js';
import { buildPdf } from '../src/pdf.js';

const mk = (o = {}, p = {}) => { const t = new Typist({ rand: () => 0.5, ...o }); t.page = createPage(p); return t; };
const type = (t, s) => [...s].flatMap(c => t.type(c));

test('typing advances the carriage and leaves text', () => {
  const t = mk(); type(t, 'Hello there');
  assert.equal(textOf(t.page), 'Hello there');
  assert.equal(t.cur.c, t.page.lm + 11);
});
test('nothing prints without paper', () => { assert.equal(new Typist().type('a')[0].type, 'nopaper'); });
test('return goes to the left margin and rolls one line', () => {
  const t = mk(); const r = t.cur.r; type(t, 'a\nb');
  assert.equal(t.cur.r, r + t.page.spacing); assert.equal(textOf(t.page), 'a\nb');
});
test('blank lines survive', () => { const t = mk(); type(t, 'a\n\n\nb'); assert.equal(textOf(t.page), 'a\n\n\nb'); });
test('the bell rings once per line, before the margin', () => {
  const t = mk({ auto: false }); const ev = type(t, 'x'.repeat(limitOf(t.page) - t.page.lm));
  assert.equal(ev.filter(e => e.type === 'bell').length, 1);
  assert.equal(t.type('x')[0].type, 'locked');
});
test('automatic return never loses a letter', () => {
  const t = mk(); const s = 'The quick brown fox jumps over the lazy dog while extraordinarily incomprehensible weather continues outside. '.repeat(4).trim();
  type(t, s);
  assert.equal(textOf(t.page).replace(/-\n/g, '').replace(/\n/g, ' '), s);
});
test('known word lengths wrap without hyphens', () => {
  const t = mk(); const words = 'one incomprehensible sentence follows another incomprehensible sentence endlessly onwards'.split(' ');
  words.forEach((w, i) => { type(t, w); if (words[i + 1]) t.type(' ', words[i + 1].length); });
  assert.ok(!textOf(t.page).includes('-'));
  for (const l of textOf(t.page).split('\n')) assert.ok(l.length <= limitOf(t.page) - t.page.lm);
});
test('tape correction removes the letter but keeps the evidence', () => {
  const t = mk({ correction: 'tape' }); type(t, 'cat'); t.backspace(); type(t, 'r');
  assert.equal(textOf(t.page), 'car'); assert.equal(t.page.strikes.length, 5);
});
test('authentic backspace only moves, so letters overstrike', () => {
  const t = mk({ correction: 'step' }); type(t, 'ab'); t.backspace();
  assert.equal(textOf(t.page), 'ab'); type(t, '_'); assert.equal(textOf(t.page), 'ab');
});
test('x-ing out leaves the carriage in place and drops the word from the text', () => {
  const t = mk({ correction: 'xout' }); type(t, 'my bad'); const c = t.cur.c;
  t.backspace(); t.backspace(); t.backspace(); assert.equal(t.cur.c, c); type(t, ' good');
  assert.equal(textOf(t.page), 'my  good');
  assert.equal(t.page.strikes.filter(s => s.k === KIND.XOUT).length, 3);
});
test('a full sheet refuses another line', () => {
  const t = mk(); let e; do e = t.newline()[0]; while (e.type === 'return');
  assert.equal(e.type, 'full'); assert.ok(t.cur.r <= lastRow(t.page));
});
test('the ribbon wears as it is used', () => { const t = mk({ ribbonLife: 10 }); type(t, 'abcde'); assert.ok(Math.abs(t.o.wear - .5) < 1e-9); });
test('a jam blocks typing', () => {
  const t = mk({ faults: true, rand: () => 0.001 }); type(t, 'x'.repeat(20) + 'y '.repeat(50)); t.newline();
  assert.ok(t.page.jam); assert.equal(t.type('a')[0].type, 'jam');
});
test('letter and envelope openings fit on the sheet', () => {
  const f = { to: 'Clara Whitfield', toAddress: '12 Mill Lane\nOxford', from: 'S.', fromAddress: 'Durgapur' };
  for (const [mode, size] of [['letter', 'a4'], ['letter', 'a5'], ['letter', 'envelope'], ['manuscript', 'a4'], ['journal', 'letter']]) {
    const p = createPage({ mode, size, ...setup(mode, f) });
    for (const o of opening(p, f)) if (o.op === 'goto') { assert.ok(o.c >= 0 && o.c < cols(p)); assert.ok(o.r <= lastRow(p) + 4, mode + size + o.r); }
  }
});
test('script elements set indents and capitals', () => {
  const t = mk({}, { mode: 'script', spacing: 2 }); setElement(t.page, 'character'); type(t, 'mara');
  assert.match(textOf(t.page), /^ +MARA$/); assert.equal(nextElement('transition'), 'scene');
});
test('markdown joins wrapped prose and keeps verse', () => {
  const t = mk(); type(t, 'one two extra-\nordinary\nthree\n\nnew');
  assert.match(toMarkdown([t.page]), /one two extraordinary three\n\nnew/);
  const v = mk({}, { mode: 'poem' }); type(v, 'a\n   b'); assert.ok(toMarkdown([v.page]).includes('a\n   b'));
});
test('pdf offsets point at their objects', async () => {
  const t = mk(); type(t, 'hi (there) \u00e9');
  const s = Buffer.from(await buildPdf([{ page: t.page, jpeg: new Uint8Array([255, 216, 255, 217]), w: 1, h: 1 }]).arrayBuffer()).toString('latin1');
  const x = +s.match(/startxref\n(\d+)/)[1]; assert.ok(s.startsWith('xref', x));
  s.slice(x).match(/\d{10} 00000 n/g).forEach((o, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, parseInt(o))));
  assert.ok(s.includes('hi \\(there\\) \\351'));
});
