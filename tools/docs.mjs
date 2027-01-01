// Makes the documentation site in dist/docs from docs/pages: npm run docs
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const PAGES = [['index', 'Start here'], ['visiting', 'Visiting a friend'], ['install', 'Install'], ['writing', 'Writing'], ['room', 'The room'], ['online', 'Put it online'], ['help', 'Help']], OUT = 'dist/docs/';
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), slug = s => s.toLowerCase().replace(/[^\w\- ]/g, '').trim().replace(/ /g, '-');
const line = s => s.split(/(`[^`]+`)/).map(p => p[0] === '`' && p.length > 1 ? `<code>${esc(p.slice(1, -1))}</code>` : esc(p).replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>')).join('');
const bold = s => line(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
function html(md, heads) {
  const L = md.split('\n'), o = []; let i = 0;
  const list = ind => { const re = /^( *)(-|\d+\.) (.*)$/, tag = /\d/.test(L[i].trim()[0]) ? 'ol' : 'ul'; let s = `<${tag}>`; while (i < L.length) { const m = re.exec(L[i]); if (!m || m[1].length < ind) break; i++; let t = `<li>${bold(m[3])}`; const n = re.exec(L[i] || ''); if (n && n[1].length > ind) t += list(n[1].length); s += t + '</li>'; } return s + `</${tag}>`; };
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) i++;
    else if ((m = /^(#{1,3}) (.+)$/.exec(l))) { const id = slug(m[2]); if (m[1].length === 2) heads.push([id, m[2]]); o.push(`<h${m[1].length} id="${id}">${bold(m[2])}</h${m[1].length}>`); i++; }
    else if ((m = /^!\[(.*)\]\((.+)\)$/.exec(l))) { o.push(`<img src="${m[2]}" alt="${esc(m[1])}" width="1280" height="760">`); i++; }
    else if (l[0] === '|') { const row = r => r.trim().slice(1, -1).split('|').map(c => bold(c.trim())), h = row(l); i += 2; const b = []; while (L[i]?.[0] === '|') b.push(row(L[i++])); o.push(`<div class="scroll"><table><thead><tr>${h.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${b.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); }
    else if (/^(-|\d+\.) /.test(l)) o.push(list(0));
    else { const p = []; while (L[i]?.trim() && !/^(#|\||!\[|- |\d+\. )/.test(L[i])) p.push(L[i++]); if (!p.length) throw new Error('Cannot read: ' + l); o.push(`<p>${bold(p.join(' '))}</p>`); }
  }
  return o.join('\n');
}
await mkdir(OUT + 'images', { recursive: true }); await mkdir(OUT + 'fonts', { recursive: true }); const all = {}, src = [];
for (const [k] of PAGES) { const heads = [], md = await readFile(`docs/pages/${k}.md`, 'utf8'); src.push(md); all[k] = { heads, body: html(md, heads) }; }
for (const [n, [k, t]] of PAGES.entries()) {
  const nav = PAGES.map(([q, name]) => `<li><a href="${q}.html"${q === k ? ' aria-current="page"' : ''}>${name}</a>${q === k && all[k].heads.length > 1 ? `<ul>${all[k].heads.map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`).join('')}</ul>` : ''}</li>`).join('\n'), nx = PAGES[n + 1];
  await writeFile(`${OUT}${k}.html`, `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${k === 'index' ? 'Room of Thoughts: documentation' : `${t}, Room of Thoughts`}</title>\n<meta name="description" content="How to use Room of Thoughts, a writer's room in your browser.">\n<link rel="icon" href="icon.png">\n<link rel="stylesheet" href="style.css">\n</head>\n<body>\n<a class="skip" href="#main">Skip to the page</a>\n<header class="wall"><div>\n<a class="name" href="index.html">Room of Thoughts</a>\n<nav aria-label="Documentation"><ul>\n${nav}\n</ul></nav>\n</div></header>\n<main id="main">\n${all[k].body}\n${nx && k !== 'index' ? `<p class="next">Next: <a href="${nx[0]}.html">${nx[1]}</a></p>\n` : ''}</main>\n</body>\n</html>\n`);
}
// every link and picture has to lead somewhere
for (const k in all) for (const [, u] of all[k].body.matchAll(/href="([^"]+)"/g)) { if (/^https?:/.test(u)) continue; const [f, h] = u.split('#'), q = f ? f.replace('.html', '') : k; if (!all[q] || h && !all[q].body.includes(`id="${h}"`)) throw new Error(`${k}: broken link ${u}`); }
const F = { Limelight: ['limelight', 400, 'normal'], 'EB Garamond': ['eb-garamond', 400, 'normal'], 'EB Garamond ': ['eb-garamond', 400, 'italic'], 'Courier Prime': ['courier-prime', 400, 'normal'], 'Courier Prime ': ['courier-prime', 700, 'normal'] }; let css = '';
for (const [n, [f, w, s]] of Object.entries(F)) { const file = `${f}-latin-${w}-${s}.woff2`; await cp('vendor/fonts/' + file, OUT + 'fonts/' + file); css += `@font-face { font-family: '${n.trim()}'; font-weight: ${w}; font-style: ${s}; font-display: swap; src: url(fonts/${file}) format('woff2'); }\n`; }
await writeFile(OUT + 'style.css', css + await readFile('tools/docs.css', 'utf8')); await cp('vendor/fonts/LICENSES.txt', OUT + 'fonts/LICENSES.txt'); await cp('icons/icon-192.png', OUT + 'icon.png'); await writeFile(OUT + '.nojekyll', '');
for (const [, f] of src.join('\n').matchAll(/\]\(images\/([\w-]+\.jpg)\)/g)) await cp('docs/images/' + f, OUT + 'images/' + f);
await writeFile(OUT + 'README.md', '# Room of Thoughts: documentation\n\nRead it at https://psypherion.github.io/room-of-thoughts-docs/\n\nThese pages are generated. The text is in `docs/pages` of the main repository; `npm run docs` makes this folder.\n');
console.log(`${PAGES.length} pages in ${OUT}`);
