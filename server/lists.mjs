// A web host cannot list a folder, so the names are written down just before the room goes online.
import { readdir, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
for (const d of ['art', 'music', 'books']) { const l = []; for (const f of (await readdir(d).catch(() => [])).sort()) if (!f.startsWith('.') && !/^(list\.json|MAP\.txt|README\.txt)$/.test(f)) l.push([f, (await stat(join(d, f))).mtimeMs]); if (d === 'art') l.sort((a, b) => b[1] - a[1]); const text = JSON.stringify(l.map(x => x[0])); let was; try { was = await (await import('node:fs/promises')).readFile(join(d, 'list.json'), 'utf8'); } catch { } if (was !== text) await writeFile(join(d, 'list.json'), text); }
import { writeHeaders, offline } from './headers.mjs'; await writeHeaders('.'); { const t = JSON.stringify(await offline('.')); if (await (await import('node:fs/promises')).readFile('shell.json', 'utf8').catch(() => '') !== t) await writeFile('shell.json', t); }
