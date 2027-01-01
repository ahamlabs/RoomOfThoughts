// The document engine: turns files into books with pages. Knows nothing about the room.
// A book offers { title, author, count, aspect, toc, draw(i, canvas) }.
import { SIZES, textOf } from './engine.js';

// ---- reading files ----
const verse = ls => ls.length > 1 && ls.slice(0, -1).reduce((a, l) => a + l.trimEnd().length, 0) / (ls.length - 1) < 52;
export function parseText(s) {
  const out = []; let title = '', author = '';
  const m = s.match(/^\s*\[(.+?) by (.+?) (\d{4})\]/); if (m) { title = m[1]; author = m[2]; s = s.slice(m[0].length); }
  for (const raw of s.replace(/\r\n?/g, '\n').replace(/\f/g, '\n\n').split(/\n[ \t]*\n+/)) {
    const ls = raw.split('\n').filter(l => l.trim()); if (!ls.length) continue; const one = ls.map(l => l.trim()).join(' ');
    if (one.length < 70 && (/^(chapter|book|part|act|scene|act\w+|canto|letter|volume|preface|introduction|epilogue|prologue|contents)\b/i.test(one) || /^[IVXLC]+\.?(\s|$)/.test(one) || (/[A-Z]{3}/.test(one) && one === one.toUpperCase()) || /^\[.*\]$/.test(one) || /^\}\s/.test(one))) out.push({ t: 'h', s: one.replace(/^\[|\]$|^\}\s*/g, '') });
    else if (/^[-*_=\s]{3,}$/.test(one)) out.push({ t: 'hr' });
    else if (verse(ls)) out.push({ t: 'v', s: ls.map(l => l.replace(/\t/g, '    ').trimEnd()).join('\n') });
    else out.push({ t: 'p', s: one });
  }
  return { title, author, blocks: out };
}
const plain = s => s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/(^|\W)[*_](\S[^*_]*?)[*_](?=\W|$)/g, '$1$2').replace(/`([^`]+)`/g, '$1');
export function parseMarkdown(s) {
  const out = []; let code = null, buf = [], title = ''; const flush = () => { if (buf.length) out.push({ t: 'p', s: plain(buf.join(' ')) }); buf = []; };
  for (const l of s.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*(```|~~~)/.test(l)) { if (code) { out.push({ t: 'v', s: code.join('\n') }); code = null; } else { flush(); code = []; } continue; } if (code) { code.push(l); continue; }
    const h = l.match(/^(#{1,6})\s+(.*?)\s*#*$/); if (h) { flush(); const t = plain(h[2]); if (!title && h[1].length === 1) title = t; out.push({ t: 'h', s: t, l: h[1].length }); }
    else if (/^\s*([-*_]\s*){3,}$/.test(l)) { flush(); out.push({ t: 'hr' }); } else if (!l.trim()) flush();
    else if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) { flush(); buf.push(l.trim().replace(/^[-*+]\s+/, '\u2022 ')); } else buf.push(l.trim().replace(/^>\s?/, ''));
  }
  if (code) out.push({ t: 'v', s: code.join('\n') }); flush(); return { title, author: '', blocks: out };
}
export async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), td = new TextDecoder(); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('This file is not a readable EPUB.');
  const files = new Map(); let p = v.getUint32(e + 16, true); for (let n = v.getUint16(e + 10, true); n > 0 && v.getUint32(p, true) === 0x02014b50; n--) { const nl = v.getUint16(p + 28, true); files.set(td.decode(u.subarray(p + 46, p + 46 + nl)), { m: v.getUint16(p + 10, true), crc: v.getUint32(p + 16, true), full: v.getUint32(p + 24, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) }); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return { names: [...files.keys()], raw(name) { const f = files.get(name), a = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true); return { m: f.m, crc: f.crc, full: f.full, data: u.subarray(a, a + f.size) }; }, async text(name) { const f = files.get(name) || files.get(decodeURIComponent(name)); if (!f) return null; const a = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), d = u.subarray(a, a + f.size); if (f.m === 0) return td.decode(d); return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } };
}
const BLOCK = /^(P|DIV|SECTION|ARTICLE|BODY|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|TABLE|TR|HR|FIGURE|ASIDE|HEADER|FOOTER|MAIN|NAV|DL|DT|DD)$/i;
function walk(node, out) {
  let run = ''; const flush = () => { const s = run.replace(/[ \t\n\u00a0]+/g, ' ').replace(/ ?\u2028 ?/g, '\n').trim(); run = ''; if (s) out.push(s.includes('\n') ? { t: 'v', s } : { t: 'p', s }); };
  for (const c of node.childNodes) {
    if (c.nodeType === 3) run += c.data; else if (c.nodeType === 1) { const n = c.localName.toUpperCase(); if (/^(SCRIPT|STYLE|HEAD)$/.test(n)) continue; if (n === 'BR') run += '\u2028'; else if (/^(IMG|SVG|IMAGE)$/.test(n)) { flush(); if (c.getAttribute?.('alt')) out.push({ t: 'p', s: '(Picture: ' + c.getAttribute('alt') + ')' }); } else if (BLOCK.test(n)) { flush(); if (/^H[1-6]$/.test(n)) { const s = c.textContent.replace(/\s+/g, ' ').trim(); if (s) out.push({ t: 'h', s, l: +n[1] }); } else if (n === 'PRE') out.push({ t: 'v', s: c.textContent }); else if (n === 'HR') out.push({ t: 'hr' }); else walk(c, out); } else if ([...c.children].some(k => BLOCK.test(k.localName))) { flush(); walk(c, out); } else { for (const k of c.childNodes) run += k.nodeType === 1 && k.localName === 'br' ? '\u2028' : k.textContent; } }
  } flush();
}
export async function parseEpub(buf) {
  const z = await unzip(buf), xml = s => new DOMParser().parseFromString(s, 'application/xml'), box = await z.text('META-INF/container.xml'); if (!box) throw new Error('This EPUB has no contents file.'); if (z.names.includes('META-INF/encryption.xml') && /EncryptedData[\s\S]*(xhtml|html)/.test(await z.text('META-INF/encryption.xml') || '')) throw new Error('This EPUB is copy-protected, so it cannot be opened here.');
  const path = xml(box).getElementsByTagNameNS('*', 'rootfile')[0].getAttribute('full-path'), opf = xml(await z.text(path)), dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '', tag = n => opf.getElementsByTagNameNS('*', n), items = new Map([...tag('item')].map(i => [i.getAttribute('id'), i])), blocks = [];
  for (const r of tag('itemref')) { const i = items.get(r.getAttribute('idref')); if (!i || /\bnav\b/.test(i.getAttribute('properties') || '')) continue; const name = new URL(i.getAttribute('href'), 'http://x/' + dir).pathname.slice(1), s = await z.text(decodeURIComponent(name)); if (!s) continue; let d = new DOMParser().parseFromString(s, 'application/xhtml+xml'); if (d.getElementsByTagName('parsererror').length) d = new DOMParser().parseFromString(s, 'text/html'); const b = d.getElementsByTagNameNS('*', 'body')[0] || d.body; if (b) { if (blocks.length) blocks.push({ t: 'break' }); walk(b, blocks); } }
  return { title: tag('title')[0]?.textContent.trim() || '', author: tag('creator')[0]?.textContent.trim() || '', blocks };
}

export async function parseDocx(buf) {
  const z = await unzip(buf), src = await z.text('word/document.xml'); if (!src) throw new Error('This is not a readable Word file.'); const d = new DOMParser().parseFromString(src, 'application/xml'), W = (e, n) => [...e.getElementsByTagNameNS('*', n)], val = e => e && [...e.attributes].find(a => a.localName === 'val')?.value, out = []; let title = '', author = '', tx, x = -1;
  for (const p of W(d, 'p')) { x++; if (p.parentNode.localName === 'txbxContent') continue; let s = '', brk = false; for (const e of p.getElementsByTagNameNS('*', '*')) { if (e.localName === 't' && !e.closest?.('del')) s += e.textContent; else if (e.localName === 'tab' && e.parentNode.localName === 'r') s += '    '; else if (e.localName === 'br' || e.localName === 'cr') { if ([...e.attributes].some(a => a.localName === 'type' && a.value === 'page')) brk = true; else s += '\n'; } } const st = val(W(p, 'pStyle')[0]) || '', list = W(p, 'numPr').length && val(W(p, 'numId')[0]) !== '0'; if (brk) out.push({ t: 'break' }); if (!s.trim()) continue; const h = st.match(/^Heading ?(\d)/i); if (/^Title$/i.test(st)) { if (!title) { title = s.trim(); tx = x; } else out.push({ t: 'h', s: s.trim(), l: 1, x }); } else if (h) out.push({ t: 'h', s: s.replace(/\s+/g, ' ').trim(), l: +h[1], x }); else out.push(s.includes('\n') ? { t: 'v', s, x } : { t: 'p', x, s: (list || /^List/i.test(st) ? '\u2022 ' : '') + s.replace(/\s+/g, ' ').trim() }); }
  const core = await z.text('docProps/core.xml'); if (core) { const c = new DOMParser().parseFromString(core, 'application/xml'); title ||= W(c, 'title')[0]?.textContent.trim() || ''; author = W(c, 'creator')[0]?.textContent.trim() || ''; } return { title, author: /^(un-named|python-docx|microsoft|user)/i.test(author) ? '' : author, tx, blocks: out };
}
// Google's Markdown export escapes punctuation and appends pictures as data; take both back out.
export function parseGoogle(s) { const r = parseMarkdown(s.replace(/^\[image\d+\]:.*$/gm, '').replace(/!\[[^\]]*\](\[[^\]]*\]|\([^)]*\))/g, '').replace(/^\|?[\s:|-]+\|[\s:|-]*$/gm, '').replace(/^\|(.*)\|\s*$/gm, (_, x) => x.split('|').map(c => c.trim()).filter(Boolean).join('   ') + '\n').replace(/\\([\\`*_{}\[\]()#+\-.!<>~|=&$])/g, (_, c) => (c === '*' || c === '_' ? (c === '*' ? '\uE001' : '\uE002') : c)).replace(/ {2,}$/gm, '')); for (const b of r.blocks) if (b.s) b.s = b.s.replace(/\uE001/g, '*').replace(/\uE002/g, '_'); return r; }

// ---- setting type ----
const W = 1000, H = 1412, L = 118, T = 128, B = 1412 - 132, FACE = '"EB Garamond", Georgia, serif';
export class TextBook {
  constructor({ title, author, blocks }) { this.title = title; this.author = author; this.aspect = W / H; this.pages = [{ cover: true }]; this.toc = []; this.set(blocks); this.count = this.pages.length; }
  set(blocks) {
    const c = document.createElement('canvas').getContext('2d'), cache = new Map(), BODY = `39px ${FACE}`, HEAD = `50px ${FACE}`; let font = ''; const w = (s, f) => { const k = f + s; let v = cache.get(k); if (v === undefined) { if (f !== font) c.font = font = f; cache.set(k, v = c.measureText(s).width); } return v; };
    let pg = [], y = T; const turn = () => { if (pg.length) this.pages.push({ lines: pg }); pg = []; y = T; }, line = (l, h) => { if (y + h > B) turn(); y += h; pg.push({ ...l, y }); }, width = W - L * 2; let after = 'h';
    const wrap = (s, f, h, first, o = {}) => { const sp = w(' ', f); let cur = [], len = first; const out = (last) => { line({ s: cur.join(' '), x: o.x ?? L + (cur.first ? first : 0), f, just: last || o.c ? 0 : width - (cur.first ? first : 0), c: o.c }, h); }; cur.first = true; for (let word of s.split(' ')) { if (!word) continue; while (w(word, f) > width - 10) { let n = word.length; while (n > 1 && w(word.slice(0, n) + '-', f) > width - len) n--; if (n < 2 && cur.length) { out(true); cur = []; len = 0; continue; } cur.push(word.slice(0, n) + '-'); out(true); cur = []; len = 0; word = word.slice(n); } const ww = w(word, f); if (cur.length && len + sp + ww > width) { out(false); cur = []; len = 0; } len += (cur.length ? sp : 0) + ww; cur.push(word); } if (cur.length) out(true); };
    for (const b of blocks) {
      if (b.t === 'break') { turn(); after = 'h'; continue; } if (b.t === 'hr') { if (after === 'hr' || !pg.length) continue; line({ s: '\u2042', c: true, f: BODY }, 74); after = 'hr'; continue; }
      if (b.t === 'h') { const big = (b.l || 1) < 3; if (y > T + 40 && (y > B - 330 || (big && /^(chapter|act |book |part |[IVXLC]+\.)/i.test(b.s)))) turn(); if (pg.length) y += 46; else y += big ? 60 : 0; if (this.toc.length < 400) this.toc.push([b.s, this.pages.length]); wrap(b.s, HEAD, 58, 0, { c: true }); y += 34; after = 'h'; continue; }
      if (b.t === 'v') { if (pg.length) y += 24; for (const raw of b.s.split('\n')) { const ind = Math.min(260, (raw.match(/^ */)[0].length) * 14), s = raw.trim(); if (!s) { y += 26; continue; } if (w(s, BODY) + ind > width - 40) { const parts = []; let cur = ''; for (const q of s.split(' ')) { if (cur && w(cur + ' ' + q, BODY) > width - ind - 80) { parts.push(cur); cur = q; } else cur = cur ? cur + ' ' + q : q; } parts.push(cur); parts.forEach((t, i) => line({ s: t, x: L + 30 + ind + (i ? 50 : 0), f: BODY }, 50)); } else line({ s, x: L + 30 + ind, f: BODY }, 50); } y += 20; after = 'h'; continue; }
      wrap(b.s, BODY, 51, after === 'p' ? 44 : 0); after = 'p';
    }
    turn(); if (this.pages.length === 1) this.pages.push({ lines: [] });
  }
  async draw(i, cv) {
    cv.width = W; cv.height = H; const x = cv.getContext('2d'), p = this.pages[i]; leaf(x, W, H, i); if (!p) return; x.fillStyle = '#2a2018'; x.textAlign = 'left';
    if (p.cover) return titleLeaf(x, this.title, this.author);
    for (const l of p.lines) { x.font = l.f; if (l.c) { x.textAlign = 'center'; x.fillText(l.s, W / 2, l.y); x.textAlign = 'left'; continue; } const ws = l.just ? l.s.split(' ') : null; if (!ws || ws.length < 3) { x.fillText(l.s, l.x, l.y); continue; } const tot = ws.reduce((a, q) => a + x.measureText(q).width, 0), gap = (l.just - tot) / (ws.length - 1); let X = l.x; for (const q of ws) { x.fillText(q, X, l.y); X += x.measureText(q).width + gap; } }
    x.globalAlpha = .62; x.textAlign = 'center'; x.font = `italic 28px ${FACE}`; x.fillText((i % 2 ? this.title : this.author || this.title).slice(0, 60), W / 2, 74); x.fillText(i + 1, W / 2, H - 62); x.globalAlpha = 1;
  }
}
export function leaf(x, w, h, i) {
  x.fillStyle = '#efe4cb'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(i % 2 ? w : 0, 0, i % 2 ? 0 : w, 0); g.addColorStop(0, 'rgba(70,44,18,.34)'); g.addColorStop(.09, 'rgba(70,44,18,.08)'); g.addColorStop(.3, 'rgba(70,44,18,0)'); g.addColorStop(.94, 'rgba(90,60,20,0)'); g.addColorStop(1, 'rgba(90,60,20,.16)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
}
function titleLeaf(x, title, author, extra) {
  x.textAlign = 'center'; let size = 82; x.font = `${size}px ${FACE}`; const words = (title || 'Untitled').split(' '), fit = () => { const ls = ['']; for (const w of words) { const t = (ls.at(-1) + ' ' + w).trim(); if (x.measureText(t).width > 740 && ls.at(-1)) ls.push(w); else ls[ls.length - 1] = t; } return ls; }; let ls = fit(); while ((ls.length > 5 || ls.some(l => x.measureText(l).width > 780)) && size > 34) { size -= 6; x.font = `${size}px ${FACE}`; ls = fit(); }
  ls.forEach((l, i) => x.fillText(l, W / 2, 430 + i * size * 1.18)); const y = 430 + ls.length * size * 1.18 + 30; x.fillRect(W / 2 - 70, y, 140, 3); x.font = `italic 46px ${FACE}`; x.fillText(author || '', W / 2, y + 90, 780); if (extra) { x.font = `italic 38px ${FACE}`; extra.split('\n').slice(0, 6).forEach((l, i) => x.fillText(l, W / 2, 1040 + i * 50, 780)); }
}

let lib; const PDFJS = new URL('../vendor/pdf/', import.meta.url).href;
export class PdfBook {
  static async open(buf, title, author) {
    lib ||= import(PDFJS + 'pdf.js').then(m => { m.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.js'; return m; }).catch(() => { lib = null; throw new Error('The PDF reader could not be loaded. Check your connection.'); });
    const m = await lib, task = m.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }), d = await task.promise.catch(e => { throw new Error(e?.name === 'PasswordException' ? 'This PDF is locked with a password.' : 'This PDF could not be read.'); }), b = new PdfBook(); b.d = d; b.count = d.numPages; const v = (await d.getPage(1)).getViewport({ scale: 1 }); b.aspect = Math.max(.5, Math.min(1.5, v.width / v.height)); const i = await d.getMetadata().catch(() => null); const t = (i?.info?.Title || '').trim(); b.title = title || (/^(untitled|microsoft word|document\d*$)/i.test(t) || /\.(docx?|tex|dvi|indd)$/i.test(t) ? '' : t); b.author = author || (/^(anonymous|unknown|user|admin.*)$/i.test(i?.info?.Author || '') ? '' : i?.info?.Author || ''); b.toc = []; b.jobs = new Map(); return b;
  }
  async draw(i, cv) {
    const h = 1500, w = Math.round(h * this.aspect); cv.width = w; cv.height = h; const x = cv.getContext('2d'); if (i < 0 || i >= this.count) return leaf(x, w, h, i); const p = await this.d.getPage(i + 1), v0 = p.getViewport({ scale: 1 }), s = Math.min(w / v0.width, h / v0.height), v = p.getViewport({ scale: s }), t = document.createElement('canvas'); t.width = Math.ceil(v.width); t.height = Math.ceil(v.height); await p.render({ canvasContext: t.getContext('2d'), viewport: v }).promise; leaf(x, w, h, i); x.globalCompositeOperation = 'multiply'; x.drawImage(t, (w - t.width) / 2, (h - t.height) / 2); x.globalCompositeOperation = 'source-over'; p.cleanup();
  }
  close() { this.d?.destroy(); }
}
// Typed sheets sewn into one volume, with a title page and an optional dedication.
export class BoundBook {
  constructor(item, sheets, paint, lead = 2, toc) { this.title = item.title; this.author = item.author; this.item = item; this.sheets = sheets; this.paint = paint; this.lead = lead; this.count = sheets.length + this.lead; this.aspect = SIZES.a4.w / SIZES.a4.h; this.toc = toc || sheets.map((p, i) => [p.title || textOf(p).trim().split('\n')[0]?.slice(0, 50) || 'Sheet', i + 2]); }
  async draw(i, cv) {
    cv.width = W; cv.height = H; const x = cv.getContext('2d'); leaf(x, W, H, i); x.fillStyle = '#2a2018'; if (this.lead && i === 0) return titleLeaf(x, this.title, this.author); if (this.lead && i === 1) { x.textAlign = 'center'; x.font = `italic 44px ${FACE}`; (this.item.dedication || '').split('\n').forEach((l, k) => x.fillText(l, W / 2, 520 + k * 60, 780)); return; }
    const p = this.sheets[i - this.lead]; if (!p) return; const t = this.paint(p, { worn: true, scale: .8 }), s = Math.min(W / t.width, H / t.height); x.drawImage(t, (W - t.width * s) / 2, 0, t.width * s, t.height * s); const g = x.createLinearGradient(i % 2 ? W : 0, 0, i % 2 ? 0 : W, 0); g.addColorStop(0, 'rgba(50,30,10,.4)'); g.addColorStop(.12, 'rgba(50,30,10,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
}
export const kindOf = name => ({ pdf: 'pdf', epub: 'epub', txt: 'txt', text: 'txt', md: 'md', markdown: 'md', docx: 'docx' })[name.toLowerCase().split('.').pop()];
export async function openBook(kind, blob, meta) {
  if (kind === 'pdf') return PdfBook.open(await blob.arrayBuffer(), meta.title, meta.author);
  const d = kind === 'epub' ? await parseEpub(await blob.arrayBuffer()) : kind === 'md' ? parseMarkdown(await blob.text()) : parseText(await blob.text()); if (!d.blocks.some(b => b.s)) throw new Error('There is no text in this file.'); return new TextBook({ title: meta.title || d.title, author: meta.author || d.author, blocks: d.blocks });
}

// ---- writing an EPUB ----
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files, type = 'application/epub+zip') {
  const te = new TextEncoder(), out = [], dir = []; let at = 0; for (const [name, body] of files) { const n = te.encode(name), o = typeof body === 'string' ? null : body, d = o ? o.data : te.encode(body), full = o ? o.full : d.length, m = o ? o.m : 0, h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), k = o ? o.crc : crc(d); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, m, true); h.setUint16(12, 33, true); h.setUint32(14, k, true); h.setUint32(18, d.length, true); h.setUint32(22, full, true); h.setUint16(26, n.length, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(10, m, true); c.setUint16(14, 33, true); c.setUint32(16, k, true); c.setUint32(20, d.length, true); c.setUint32(24, full, true); c.setUint16(28, n.length, true); c.setUint32(42, at, true); out.push(new Uint8Array(h.buffer), n, d); dir.push(new Uint8Array(c.buffer), n); at += 30 + n.length + d.length; }
  const size = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type });
}
const X = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
export function buildEpub(item, sheets) {
  const doc = (t, b) => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${X(t)}</title><style>pre{white-space:pre-wrap;font-family:"Courier New",monospace}h1,.c{text-align:center}</style></head><body>${b}</body></html>`, ch = sheets.map((p, i) => ({ f: `s${i + 1}.xhtml`, t: p.title || `Page ${i + 1}`, b: doc(p.title || item.title, `<pre>${X(textOf(p))}</pre>`) }));
  const all = [{ f: 'title.xhtml', t: item.title, b: doc(item.title, `<h1>${X(item.title)}</h1><p class="c">${X(item.author)}</p><p class="c"><i>${X(item.dedication)}</i></p>`) }, ...ch];
  return zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['book.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">typewriter-${X(item.id)}</dc:identifier><dc:title>${X(item.title)}</dc:title><dc:creator>${X(item.author || 'Unknown')}</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">${new Date(item.added || Date.now()).toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${all.map((c, i) => `<item id="c${i}" href="${c.f}" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${all.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`],
    ['nav.xhtml', doc('Contents', `<nav epub:type="toc"><h1>Contents</h1><ol>${all.map(c => `<li><a href="${c.f}">${X(c.t)}</a></li>`).join('')}</ol></nav>`)], ...all.map(c => [c.f, c.b])]);
}
