// From typed sheets back to a document. Paragraphs you did not touch keep their original wording and, in a Word
// file, their original formatting. Only what the machine changed is written over, added or taken out.
import { rowsOf, textOf, Typist, cols } from './engine.js';
import { straight } from './typescript.js';
import { unzip, zip } from './docs.js';
import { rng } from './ink.js';

const HEAD = 5, tidy = s => s.replace(/\s+/g, ' ').trim(), big = b => b.t === 'h' && (b.l || 1) < 3;
const typed = b => { const s = straight(b.s || ''); return b.t === 'v' ? s.split('\n').map(l => l.trimEnd()).join('\n') : tidy(big(b) ? s.toUpperCase() : s); };

// The running head on page two and after sits on row 5. Put the right number there.
export function renumber(p, n, title = p.title) {
  const cut = p.n0 ?? p.strikes.length, keep = (s, i) => !(p.no > 1 && s.r === HEAD), before = p.strikes.slice(0, cut).filter(keep), after = p.strikes.slice(cut).filter(keep), t = new Typist({ rand: rng(n * 71), weight: .5, face: p.face, machine: p.machine }), q = { ...p, strikes: [] }, s = `${(title || '').slice(0, 36)}${title ? ' / ' : ''}${n}`;
  if (n > 1) { t.page = q; q.cur = { c: cols(p) - p.rm - s.length, r: HEAD }; for (const ch of s) { t._strike(ch); q.cur.c++; } } p.strikes = [...q.strikes, ...before, ...after]; p.n0 = q.strikes.length + before.length; p.no = n; return p;
}

// Rows of type become paragraphs again: { i: original block or undefined, lines, mod }
function groups(sheets) {
  const out = []; let cur = null, long = false; const by = new Map();   // a paragraph split by a sheet put in between stays one paragraph
  for (const p of sheets) {
    const mine = new Set(p.strikes.slice(p.n0 ?? 0).map(s => s.r)), wrap = new Set(p.wr || []), hy = new Set(p.strikes.filter(s => s.y).map(s => s.r)); let top = true;
    for (const { r, cs } of rowsOf(p)) {
      if (p.no > 1 && r <= HEAD) continue; const x0 = cs[0][0]; let s = '', at = x0; for (const [c, ch] of cs) { while (at < c) { s += ' '; at++; } if (ch !== '\0') s += ch; at = c + 1; } s = s.trimEnd(); const i = p.src?.[r], gone = !s.trim();
      const joins = cur && (i !== undefined ? cur.i === i : wrap.has(r) || (top && long && x0 <= p.lm)); if (!joins && by.has(i)) cur = by.get(i); else if (!joins) { if (gone && i === undefined) continue; out.push(cur = { i, lines: [], mod: i === undefined, x0, mid: x0 > p.lm + 7 }); if (i !== undefined) by.set(i, cur); } if (mine.has(r) || i === undefined) cur.mod = true;
      if (!gone) cur.lines.push({ s: s.trim(), pad: x0 - p.lm, hy: hy.has(r) && s.endsWith('-') }); top = false; long = at >= cols(p) - p.rm - 11 && (mine.has(r) || !p.src);
    }
  } return out;
}
const flow = ls => { let s = ''; for (const l of ls) s += l.hy ? l.s.slice(0, -1) : l.s + ' '; return tidy(s); }, lines = ls => ls.map(l => ' '.repeat(Math.max(0, l.pad)) + l.s).join('\n');

// -> { title, author, list: [{ b, i, state: 'same'|'more'|'new'|'gone'|'changed', add }] }
export function readBack(sheets, { title = '', author = '', blocks = [] } = {}) {
  const gs = groups(sheets), was = new Set(sheets.flatMap(p => Object.values(p.src || {}))), seen = new Set(gs.map(g => g.i)), list = []; let next = 0;
  const upTo = n => { for (; next < n; next++) if (!seen.has(next)) list.push({ b: blocks[next], i: next, state: was.has(next) ? 'gone' : 'same' }); };
  for (const g of gs) {
    if (g.i === -1) { if (!g.mod) continue; const ls = g.lines.map(l => l.s), by = ls.length > 1 && /^by /i.test(ls.at(-1)) ? ls.pop().slice(3) : null, s = tidy(ls.join(' ')); if (s && s !== tidy(straight(title).toUpperCase())) title = s; if (by && by !== tidy(straight(author))) author = by; continue; }
    if (g.i === undefined) { const s = flow(g.lines); if (!s) continue; list.push({ state: 'new', b: /^(\* ?){3,}$/.test(s) ? { t: 'hr' } : g.mid && s.length < 70 && /[A-Z]/.test(s) && s === s.toUpperCase() ? { t: 'h', l: 2, s } : { t: 'p', s: s.replace(/^- /, '\u2022 ') } }); continue; }
    const b = blocks[g.i]; upTo(g.i); if (g.i >= next) next = g.i + 1; if (!g.mod) { list.push({ b, i: g.i, state: 'same' }); continue; } const s = b.t === 'v' ? lines(g.lines) : flow(g.lines), a = b.t === 'v' ? s : s, o = typed(b);
    if (!s.trim()) list.push({ b, i: g.i, state: 'gone' }); else if (tidy(s) === tidy(o)) list.push({ b, i: g.i, state: 'same' }); else if (a.startsWith(o)) list.push({ i: g.i, state: 'more', add: a.slice(o.length), b: { ...b, s: b.s + a.slice(o.length) } }); else list.push({ i: g.i, state: 'changed', b: { ...b, s: s.replace(/^- /, '\u2022 ') } });
  }
  upTo(blocks.length); return { title, author, list };
}
export const blocksOf = back => back.list.filter(e => e.state !== 'gone').map(e => e.b);

// Loose sheets from the desk, each its own piece unless it carries on from the one before.
export function deskBlocks(pages) {
  const out = []; pages.forEach((p, n) => { const q = pages[n - 1], on = q && p.mode === 'manuscript' && q.mode === 'manuscript' && p.title === q.title && p.no === q.no + 1; if (n && !on) out.push({ t: 'break' }); if (['poem', 'script', 'letter'].includes(p.mode) || p.size === 'envelope') out.push({ t: 'v', s: textOf(p) }); else out.push(...blocksOf(readBack([p.wr ? p : { ...p, wr: guess(p) }]))); }); return out;
}
function guess(p) { const rs = rowsOf(p), w = []; rs.forEach(({ r, cs }, i) => { const q = rs[i - 1]; if (q && r - q.r <= p.spacing && cs[0][0] <= p.lm && q.cs.at(-1)[0] >= cols(p) - p.rm - 14) w.push(r); }); return w; }

export const asText = ({ title, author, blocks }) => [title, author && 'by ' + author].filter(Boolean).join('\n') + (title ? '\n\n\n' : '') + blocks.map(b => (b.t === 'hr' ? '* * *' : b.t === 'break' ? null : b.s)).filter(s => s !== null && s !== undefined).join('\n\n') + '\n';
export const asMarkdown = ({ title, author, blocks }) => (title ? `# ${title}\n\n` : '') + (author ? `*${author}*\n\n` : '') + blocks.map(b => (b.t === 'hr' || b.t === 'break' ? '---' : b.t === 'h' ? '#'.repeat(Math.min(6, (b.l || 1) + (title ? 1 : 0))) + ' ' + b.s : b.t === 'v' ? '```text\n' + b.s + '\n```' : b.s.replace(/^\u2022 /, '- '))).join('\n\n') + '\n';

// ---- Word ----
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', kids = (e, n) => [...e.childNodes].filter(c => c.localName === n);
export async function patchDocx(buf, back) {
  const z = await unzip(buf), name = 'word/document.xml', d = new DOMParser().parseFromString(await z.text(name), 'application/xml'), ns = d.documentElement.namespaceURI || NS, all = n => [...d.getElementsByTagNameNS('*', n)], ps = all('p'), body = all('body')[0], pre = d.documentElement.prefix ? d.documentElement.prefix + ':' : '', mk = n => d.createElementNS(ns, pre + n);
  const run = (s, like) => { const r = mk('r'), pr = like && kids(like, 'rPr')[0]; if (pr) r.append(pr.cloneNode(true)); s.split('\n').forEach((l, i) => { if (i) r.append(mk('br')); const t = mk('t'); t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve'); t.textContent = l; r.append(t); }); return r; };
  const texts = p => [...p.getElementsByTagNameNS('*', 'r')].filter(r => ['t', 'tab', 'br', 'cr'].some(n => kids(r, n).length) && !['drawing', 'pict', 'object', 'fldChar', 'instrText', 'footnoteReference', 'commentReference', 'AlternateContent'].some(n => kids(r, n).length) && !r.closest('txbxContent'));
  const put = (p, s, only) => { const rs = texts(p), like = only ? rs[0] : rs.at(-1), r = run(s, like); if (!only) { let at = like; while (at && at.parentNode !== p) at = at.parentNode; at ? at.after(r) : p.append(r); return; } let at = like; while (at && at.parentNode !== p) at = at.parentNode; at ? at.before(r) : p.append(r); for (const x of rs) { const h = x.parentNode; x.remove(); if (h !== p && h.localName === 'hyperlink' && !h.childNodes.length) h.remove(); } };
  const plainPr = () => { for (const p of [...(at ? [at] : []), ...ps]) { const pr = kids(p, 'pPr')[0]; if (p.localName !== 'p' || !texts(p).length || (pr && (kids(pr, 'numPr').length || /^(Heading|Title|List)/i.test(kids(pr, 'pStyle')[0]?.getAttributeNS(ns, 'val') || '')))) continue; return { pr, r: texts(p)[0] }; } return {}; };
  let at = null; const bare = s => s.replace(/^\u2022 /, ''), spot = p => { let o = p; for (let v = p.parentNode; v && v !== body; v = v.parentNode) o = v; return o; };
  for (const e of back.list) {
    if (e.state === 'new') { const p = mk('p'), like = plainPr(); if (like.pr) { const pr = like.pr.cloneNode(true); for (const n of ['sectPr', 'numPr', 'pPrChange']) kids(pr, n).forEach(x => x.remove()); p.append(pr); } if (e.b.t === 'h') { const r = run(e.b.s, like.r); let pr = kids(r, 'rPr')[0]; if (!pr) r.prepend(pr = mk('rPr')); if (!kids(pr, 'b').length) { const f = kids(pr, 'rFonts')[0], b = mk('b'); f ? f.after(b) : pr.prepend(b); } p.append(r); } else { const r = run(e.b.t === 'hr' ? '* * *' : e.b.s, like.r), pr = kids(r, 'rPr')[0]; if (pr) for (const n of ['b', 'bCs', 'i', 'iCs', 'u', 'strike', 'highlight', 'vertAlign', 'rStyle', 'ins', 'rPrChange']) kids(pr, n).forEach(x => x.remove()); p.append(r); } at ? at.after(p) : body.prepend(p); at = p; continue; }
    const p = ps[e.b?.x]; if (!p || !p.isConnected) continue; if (e.state === 'more') put(p, e.add, false); if (e.state === 'changed') put(p, bare(e.b.s), true);
    if (e.state === 'gone') { const safe = !p.getElementsByTagNameNS('*', 'drawing').length && !p.getElementsByTagNameNS('*', 'pict').length && !p.getElementsByTagNameNS('*', 'sectPr').length && p.parentNode === body; if (safe) { const q = p.previousSibling; p.remove(); if (at === p) at = q; continue; } texts(p).forEach(r => r.remove()); } at = spot(p);
  }
  if (back.tx !== undefined && back.title !== back.was && ps[back.tx]) put(ps[back.tx], back.title, true);
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + new XMLSerializer().serializeToString(d.documentElement); return zip(z.names.filter(n => !n.endsWith('/')).map(n => [n, n === name ? xml : z.raw(n)]), DOCX);
}
const X = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
export function buildDocx({ title = '', author = '', blocks }) {
  const t = s => s.split('\n').map(l => `<w:t xml:space="preserve">${X(l)}</w:t>`).join('<w:br/>'), p = (style, s, num = '') => `<w:p><w:pPr><w:pStyle w:val="${style}"/>${num}</w:pPr><w:r>${t(s)}</w:r></w:p>`; let after = 'h';
  const body = (title ? p('Title', title) : '') + (author ? p('Subtitle', author) : '') + blocks.map(b => { const f = after; after = b.t; if (b.t === 'break') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; if (b.t === 'hr') return p('Subtitle', '* * *'); if (b.t === 'h') return p('Heading' + Math.min(3, b.l || 1), b.s); if (b.t === 'v') return p('Verse', b.s); if (b.s.startsWith('\u2022 ')) return p('ListBullet', b.s.slice(2), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'); return p(f === 'p' ? 'BodyTextIndent' : 'Normal', b.s); }).join('');
  const st = (id, name, ppr, rpr, base = 'Normal') => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : `<w:basedOn w:val="${base}"/>`}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`, W = `xmlns:w="${NS}"`, H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', K = 'http://schemas.openxmlformats.org/', RT = K + 'officeDocument/2006/relationships/', CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  return zip([['[Content_Types].xml', `${H}<Types xmlns="${K}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${CT}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CT}styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${CT}numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${K}package/2006/relationships"><Relationship Id="rId1" Type="${RT}officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${K}package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['word/_rels/document.xml.rels', `${H}<Relationships xmlns="${K}package/2006/relationships"><Relationship Id="rId1" Type="${RT}styles" Target="styles.xml"/><Relationship Id="rId2" Type="${RT}numbering" Target="numbering.xml"/></Relationships>`],
    ['docProps/core.xml', `${H}<cp:coreProperties xmlns:cp="${K}package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${X(title)}</dc:title><dc:creator>${X(author)}</dc:creator></cp:coreProperties>`],
    ['word/numbering.xml', `${H}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`],
    ['word/styles.xml', `${H}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="24"/></w:rPr></w:rPrDefault></w:docDefaults>${st('Normal', 'Normal', '<w:spacing w:line="360" w:lineRule="auto"/>', '')}${st('BodyTextIndent', 'Body Text Indent', '<w:ind w:firstLine="720"/>', '')}${st('Title', 'Title', '<w:spacing w:before="1200" w:after="240"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="32"/>')}${st('Subtitle', 'Subtitle', '<w:spacing w:after="480"/><w:jc w:val="center"/>', '')}${[1, 2, 3].map(n => st('Heading' + n, 'heading ' + n, `<w:keepNext/><w:spacing w:before="360" w:after="120"/>${n < 3 ? '<w:jc w:val="center"/>' : ''}<w:outlineLvl w:val="${n - 1}"/>`, '<w:b/>')).join('')}${st('Verse', 'Verse', '<w:spacing w:after="240"/>', '')}${st('ListBullet', 'List Bullet', '', '')}</w:styles>`],
    ['word/document.xml', `${H}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`]], DOCX);
}
