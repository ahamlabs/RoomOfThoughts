// Types a whole document onto sheets, the way the machine would: same margins, same wrapping, same strikes.
import { Typist, createPage, cols, limitOf, lastRow } from './engine.js';
import { rng } from './ink.js';

export const straight = s => s.replace(/\r\n?/g, '\n').replace(/[\u2018\u2019\u201a]/g, "'").replace(/[\u201c\u201d\u201e]/g, '"').replace(/\u2014/g, '--').replace(/[\u2013\u2212]/g, '-').replace(/\u2026/g, '...').replace(/[\u00a0\u2002-\u200a\u202f]/g, ' ').replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, '').replace(/\u2022/g, '-');

export function typeOut(blocks, { title = '', author = '' } = {}, style = {}, seed = 'doc') {
  let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const r = rng(h), t = new Typist({ rand: r, auto: true, weight: style.weight ?? .5, ink: style.ink || 'black', ribbonLife: 40000 }), pages = [], toc = [], { weight, ink, ...look } = style; let p;
  const sheet = () => { p = createPage({ lm: 8, rm: 6, tm: 9, bm: 6, spacing: 3, ...look, mode: 'manuscript', title, no: pages.length + 1 }); p.id = `${seed}-${p.no}`; t.page = p; pages.push(p); if (p.no > 1) { const s = `${title.slice(0, 36)}${title ? ' / ' : ''}${p.no}`; p.cur = { c: cols(p) - p.rm - s.length, r: 5 }; for (const ch of s) { t._strike(ch); p.cur.c++; } } p.cur = { c: p.lm, r: p.tm + (p.no > 1 ? 2 : 0) }; };
  const down = (n = 1) => { for (let i = 0; i < n; i++) if (t.newline()[0].type === 'full') { sheet(); return false; } return true; }, room = n => p.cur.r + n * p.spacing <= lastRow(p), fresh = () => p.cur.c === p.lm && p.cur.r <= p.tm + 2;
  const words = s => { const ws = s.split(/ +/).filter(Boolean); ws.forEach((w, i) => { for (const ch of w) { const e = t.type(ch); if (['locked', 'full'].includes(e.at(-1).type)) { sheet(); t.type(ch); } } if (i < ws.length - 1) { const e = t.type(' ', ws[i + 1].length); if (['locked', 'full'].includes(e.at(-1).type)) sheet(); } }); };
  const split = (s, w) => { const out = ['']; for (const q of s.split(' ')) { const k = (out.at(-1) + ' ' + q).trim(); if (k.length > w && out.at(-1)) out.push(q); else out[out.length - 1] = k; } return out; };
  const claim = (n, from, at) => { for (let q = from; q < pages.length; q++) for (const s of pages[q].strikes.slice(q === from ? at : 0)) if (!(pages[q].no > 1 && s.r === 5)) (pages[q].src ||= {})[s.r] = n; };
  sheet(); if (title) { let row = p.tm + 5; for (const l of split(straight(title).toUpperCase(), cols(p) - 16)) { p.cur.c = Math.max(0, Math.round((cols(p) - l.length) / 2)); p.cur.r = row; for (const ch of l) { t._strike(ch); p.cur.c++; } row += p.spacing; } if (author) { const l = 'by ' + straight(author); row += 1; p.cur = { c: Math.max(0, Math.round((cols(p) - l.length) / 2)), r: row }; for (const ch of l) { t._strike(ch); p.cur.c++; } row += p.spacing; } p.cur = { c: p.lm, r: row + p.spacing }; }
  claim(-1, 0, 0); let first = true, after = 'h', bi = -1, pg = 0, sk = 0;
  for (const b of blocks) {
    if (bi >= 0) claim(bi, pg, sk); bi++; pg = pages.length - 1; sk = p.strikes.length;
    if (b.t === 'break') { if (!fresh()) { sheet(); after = 'h'; } continue; } const s = straight(b.s || ''); if (b.t !== 'hr' && !s.trim()) continue;
    if (first && b.t === 'h' && s.trim().toLowerCase() === straight(title).trim().toLowerCase()) { first = false; continue; }
    if (!first && !fresh()) down(b.t === 'h' ? 2 : b.t === 'p' && after === 'p' ? 1 : after === 'h' && b.t === 'p' ? 1 : 2); first = false;
    if (b.t === 'hr') { if (!room(1)) sheet(); p.cur.c = Math.round(cols(p) / 2) - 3; for (const ch of '* * *') t.type(ch); after = 'h'; continue; }
    if (b.t === 'h') { if (!room(4)) sheet(); toc.push([b.s, pages.length - 1]); const big = (b.l || 1) < 3, ls = split(big ? s.toUpperCase() : s, limitOf(p) - p.lm - 4); ls.forEach((l, i) => { if (i) down(); if (big) p.cur.c = Math.max(p.lm, Math.round((cols(p) - l.length) / 2)); const from = p.cur.c; for (const ch of l) { t._strike(ch); p.cur.c++; } if (!big) { const e = p.cur.c; p.cur.c = from; while (p.cur.c < e) { t._strike('_'); p.cur.c++; } } }); after = 'h'; continue; }
    if (b.t === 'v') { s.split('\n').forEach((l, i) => { if (i) down(); const ind = Math.min(24, l.match(/^ */)[0].length); p.cur.c = p.lm + ind; words(l.trim()); }); after = 'v'; continue; }
    if (!/^- |^\d+[.)] /.test(s)) p.cur.c = p.lm + 5; words(s); after = 'p';
  }
  if (bi >= 0) claim(bi, pg, sk); for (const q of pages) q.n0 = q.strikes.length; return { sheets: pages, toc };
}
