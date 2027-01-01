// Puts a freshly unpacked copy in place. What the writer added or changed (music, books, pictures, the house code) is left alone.
import { readdir, rm, cp, rename, access, writeFile } from 'node:fs/promises'; import { join } from 'node:path';
const [from, to, stamp] = process.argv.slice(2), OWN = ['music', 'books', 'art'], there = p => access(p).then(() => true, () => false);
if (!await there(to)) await rename(from, to);
else { for (const f of await readdir(from)) { if (OWN.includes(f)) await cp(join(from, f), join(to, f), { recursive: true, force: false, errorOnExist: false }); else { await rm(join(to, f), { recursive: true, force: true }); await cp(join(from, f), join(to, f), { recursive: true }); } } await rm(from, { recursive: true, force: true }); }
await writeFile(join(to, '.build'), stamp);
