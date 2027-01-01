// What RoomOfThoughts.cmd runs once Node is there: the menu, and the icon to double-click next time.
import { createInterface } from 'node:readline/promises'; import { dirname, join, delimiter, resolve } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { readFile, writeFile, mkdir, chmod, access, unlink } from 'node:fs/promises'; import { spawn, spawnSync } from 'node:child_process'; import { homedir } from 'node:os';
const room = resolve(fileURLToPath(new URL('..', import.meta.url))), home = dirname(room), sys = process.platform, win = sys === 'win32', node = process.execPath, me = join(room, 'server', 'open.mjs'); process.chdir(room);
process.env.PATH = dirname(node) + delimiter + (process.env.PATH || '');                                   // Cloudflare's tool finds this Node, and nothing else needs installing
const there = p => access(p).then(() => true, () => false), q = s => `'${s.replaceAll("'", `'\\''`)}'`;

export async function icon() {
  for (const f of [join(homedir(), 'Desktop', 'Typewriter.command'), join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'applications', 'typewriter.desktop')]) if (/Typewriter\/room\/server\/open\.mjs/.test(await readFile(f, 'utf8').catch(() => ''))) await unlink(f).catch(() => { });   // the icon from when this was called Typewriter leads nowhere now
  const png = join(room, 'icons', 'icon-192.png');
  if (sys === 'darwin') { const f = join(homedir(), 'Desktop', 'Room of Thoughts.command'); await writeFile(f, `#!/bin/sh\nexec ${q(node)} ${q(me)}\n`); await chmod(f, 0o755); return 'Room of Thoughts.command on your Desktop'; }
  if (win) {
    const p = await readFile(png), h = Buffer.alloc(22); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h[6] = 192; h[7] = 192; h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(p.length, 14); h.writeUInt32LE(22, 18); const ico = join(room, 'icons', 'room.ico'); await writeFile(ico, Buffer.concat([h, p]));
    const r = spawnSync('powershell', ['-NoProfile', '-Command', "$d=[Environment]::GetFolderPath('Desktop');$w=New-Object -ComObject WScript.Shell;$o=Join-Path $d 'Typewriter.lnk';if((Test-Path $o) -and $w.CreateShortcut($o).Arguments -like '*Typewriter*open.mjs*'){Remove-Item $o};$s=$w.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Room of Thoughts.lnk'));$s.TargetPath=$env:TW_NODE;$s.Arguments='\"'+$env:TW_ME+'\"';$s.WorkingDirectory=$env:TW_ROOM;$s.IconLocation=$env:TW_ICO;$s.Save()"], { env: { ...process.env, TW_NODE: node, TW_ME: me, TW_ROOM: room, TW_ICO: ico }, stdio: 'ignore' }); if (r.status) throw 0; return 'Room of Thoughts on your Desktop';
  }
  const d = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'applications'), e = s => `"${s.replace(/(["\\`$])/g, '\\$1')}"`; await mkdir(d, { recursive: true }); await writeFile(join(d, 'room-of-thoughts.desktop'), `[Desktop Entry]\nType=Application\nName=Room of Thoughts\nComment=A writer's room\nExec=${e(node)} ${e(me)}\nIcon=${png}\nTerminal=true\nCategories=Office;\n`); return 'Room of Thoughts in your applications menu';
}
const show = u => spawn(sys === 'darwin' ? 'open' : win ? 'rundll32' : 'xdg-open', win ? ['url.dll,FileProtocolHandler', u] : [u], { stdio: 'ignore', detached: true }).on('error', () => console.log(`\n  Open this in your browser: ${u}`)).unref();
const start = async () => { process.argv.push('--open'); await import(pathToFileURL(join(room, 'serve.mjs')).href); };
const online = () => new Promise(ok => spawn(node, [join(room, 'server', 'setup.mjs')], { stdio: 'inherit' }).on('close', ok));

if (process.argv.includes('--first')) { try { console.log(`\n  Next time, open ${await icon()}.`); } catch { console.log('\n  No icon could be made. Run this same file again next time.'); } console.log(`  Everything is in ${home}. Your own music and books go in ${join(room, 'music')} and ${join(room, 'books')}.`); }
if (process.argv.includes('open') || !process.stdin.isTTY && !process.argv.includes('online')) await start();
else if (process.argv.includes('online')) process.exitCode = await online();
else for (;;) {
  const house = JSON.parse(await readFile('.house.json', 'utf8').catch(() => '{}')), up = house.url && house.code;
  console.log(`\n  Room of Thoughts\n\n  1  Open the room on this computer\n  2  ${up ? 'Send changes to your house online' : 'Put it online with Cloudflare, so friends can visit'}\n${up ? '  3  Open your house online\n' : ''}  0  Close\n`);
  const r = createInterface({ input: process.stdin, output: process.stdout }); let shut = false; r.on('close', () => { shut = true; }); const a = await Promise.race([r.question('  Type a number and press Enter [1]: '), new Promise(k => r.once('close', () => k('0')))]); if (!shut) r.close(); const c = a.trim() || '1';
  if (c === '1') { await start(); break; } if (c === '2') await online(); else if (c === '3' && up) show(`${house.url}/#house=${house.code}`); else if (c === '0') break;
}
