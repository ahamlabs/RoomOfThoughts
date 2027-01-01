import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseText, parseMarkdown, buildEpub, unzip, kindOf } from '../src/docs.js';
import { createPage, Typist } from '../src/engine.js';

test('shipped books parse into headings, prose and verse', () => {
  const a = parseText(readFileSync(new URL('../books/carroll-alice.txt', import.meta.url), 'utf8')); assert.equal(a.author, 'Lewis Carroll');
  assert.ok(a.blocks.filter(b => b.t === 'h' && /^CHAPTER/.test(b.s)).length >= 12); assert.ok(a.blocks.filter(b => b.t === 'p').length > 500);
  const b = parseText(readFileSync(new URL('../books/blake-poems.txt', import.meta.url), 'utf8')); assert.ok(b.blocks.filter(x => x.t === 'v').length > 100);
});
test('markdown keeps headings, lists and code', () => { const m = parseMarkdown('# One\n\nsome *soft* text\nwrapped\n\n- a\n- b\n\n```\nx  y\n```'); assert.equal(m.title, 'One'); assert.deepEqual(m.blocks.map(b => b.t), ['h', 'p', 'p', 'p', 'v']); assert.equal(m.blocks[1].s, 'some soft text wrapped'); });
test('an exported EPUB opens again with its text', async () => {
  const t = new Typist({ rand: () => .5 }); t.page = createPage(); for (const c of 'Salt & <rain>') t.type(c);
  const z = await unzip(await buildEpub({ id: 'q', title: 'A "B"', author: 'P' }, [t.page]).arrayBuffer()); assert.equal(z.names[0], 'mimetype'); assert.match(await z.text('s1.xhtml'), /Salt &amp; &lt;rain&gt;/); assert.match(await z.text('book.opf'), /A &quot;B&quot;/);
});
test('file kinds', () => { assert.equal(kindOf('a.b.PDF'), 'pdf'); assert.equal(kindOf('x.xlsx'), undefined); });
import { typeOut } from '../src/typescript.js';
import { textOf, lastRow, cols } from '../src/engine.js';
import { buildPdf, printable } from '../src/pdf.js';
import { parseGoogle } from '../src/docs.js';
test('a long document is typed onto sheets without losing a word', () => {
  const a = parseText(readFileSync(new URL('../books/carroll-alice.txt', import.meta.url), 'utf8')), some = a.blocks.filter(b => b.t === 'p').slice(0, 160), { sheets } = typeOut(some, { title: 'Alice' }, {}, 'x');
  assert.ok(sheets.length > 8); for (const p of sheets) for (const s of p.strikes) assert.ok(s.r <= lastRow(p) && s.c < cols(p));
  const flat = s => s.replace(/-\n/g, '').replace(/Alice \/ \d+/g, '').replace(/[\s-]+/g, ''); const got = flat(sheets.map(textOf).join('\n')), want = flat(some.map(b => b.s).join(' ')); assert.equal(got.replace(/^ALICE/, ''), want);
  assert.deepEqual(typeOut(some, { title: 'Alice' }, {}, 'x').sheets[3].strikes, sheets[3].strikes);
});
test('clean PDF pages hold real text and no pictures', async () => {
  const { sheets } = typeOut([{ t: 'h', s: 'Caf\u00e9' }, { t: 'p', s: 'Plain words.' }], { title: 'T' }); const s = Buffer.from(await buildPdf(sheets.map(page => ({ page, clean: true }))).arrayBuffer()).toString('latin1'); assert.ok(!s.includes('/DCTDecode')); assert.match(s, /BT 0 Tr/); assert.ok(printable(sheets[0])); assert.ok(!printable(typeOut([{ t: 'p', s: '\u0986\u09ae\u09bf' }]).sheets[0]));
});
test('Google markdown is unescaped and pictures dropped', () => { const r = parseGoogle('# Notes\n\nA \\- b, 3\\.5 and \\*this\\*. **bold**\n\n![][image1]\n\n[image1]: <data:image/png;base64,AAAA>\n'); assert.equal(r.title, 'Notes'); assert.deepEqual(r.blocks.map(b => b.s), ['Notes', 'A - b, 3.5 and *this*. bold']); });
