// A small PDF writer: one JPEG per page, with an invisible text layer so the file can be searched and copied.
import { rowsOf, SIZES, HALF, colW } from './engine.js';

const enc = new TextEncoder(), CP = { '\u20ac': 128, '\u201a': 130, '\u0192': 131, '\u201e': 132, '\u2026': 133, '\u2020': 134, '\u2021': 135, '\u02c6': 136, '\u2030': 137, '\u0160': 138, '\u2039': 139, '\u0152': 140, '\u017d': 142, '\u2018': 145, '\u2019': 146, '\u201c': 147, '\u201d': 148, '\u2022': 149, '\u2013': 150, '\u2014': 151, '\u02dc': 152, '\u2122': 153, '\u0161': 154, '\u203a': 155, '\u0153': 156, '\u017e': 158, '\u0178': 159 };
// Can the plain PDF typeface show everything on this page? If not, the page is drawn as a clean picture instead.
export const printable = p => rowsOf(p).every(r => r.cs.every(([, ch]) => { const n = ch.codePointAt(0); return ch === '\0' || CP[ch] || (n >= 32 && n < 127) || (n > 160 && n < 256); }));
const PT = 72 / 25.4 * 100;                     // points per scene unit (10 cm)
const esc = s => [...s].map(c => {
  const n = CP[c] || c.codePointAt(0);
  if (n > 255 || n < 32) return '?';
  if ('()\\'.includes(c)) return '\\' + c;
  return n > 126 ? '\\' + n.toString(8).padStart(3, '0') : c;
}).join('');

export function buildPdf(items) {              // [{page, jpeg: Uint8Array, w, h}], or [{page, clean: true}] for real text on a white page
  const parts = [], offs = []; let len = 0;
  const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (id, head, stream) => {
    offs[id] = len;
    if (!stream) return put(`${id} 0 obj\n${head}\nendobj\n`);
    put(`${id} 0 obj\n<<${head} /Length ${stream.length}>>\nstream\n`); put(stream); put('\nendstream\nendobj\n');
  };
  put('%PDF-1.4\n%');  put(new Uint8Array([226, 227, 207, 211])); put('\n');
  const kids = items.map((_, i) => 4 + i * 3);
  obj(1, '<</Type /Catalog /Pages 2 0 R>>');
  obj(2, `<</Type /Pages /Count ${items.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}]>>`);
  obj(3, '<</Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding>>');
  items.forEach(({ page, jpeg, w, h, clean }, i) => {
    const id = kids[i], S = SIZES[page.size], k = PT / 754, W = S.w * k, H = S.h * k, fs = colW(page) / 0.6 * k;
    const f = x => x.toFixed(2);
    const text = rowsOf(page).map(({ r, cs }) => {
      let s = '', from = cs[0][0], at = from;
      for (const [c, ch] of cs) { while (at < c) { s += ' '; at++; } s += ch === '\0' ? ' ' : ch; at = c + 1; }
      return `1 0 0 1 ${f(from * colW(page) * k)} ${f(H - r * HALF * k)} Tm (${esc(s)}) Tj`;
    }).join('\n');
    obj(id, `<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W)} ${f(H)}] /Contents ${id + 1} 0 R /Resources <</Font <</F1 3 0 R>> ${clean ? '' : `/XObject <</Im ${id + 2} 0 R>>`}>>>>`);
    obj(id + 1, '', enc.encode(`${clean ? '' : `q ${f(W)} 0 0 ${f(H)} 0 0 cm /Im Do Q\n`}BT ${clean ? 0 : 3} Tr /F1 ${f(fs)} Tf\n${text}\nET`));
    if (clean) return obj(id + 2, 'null');
    obj(id + 2, `/Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, jpeg);
  });
  const xref = len, count = 4 + items.length * 3;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let i = 1; i < count; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<</Size ${count} /Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
