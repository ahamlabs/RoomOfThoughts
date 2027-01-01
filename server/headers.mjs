// One policy for the page, used by the local server and written to _headers for Cloudflare.
import { readFile, writeFile } from 'node:fs/promises'; import { createHash } from 'node:crypto';
export async function headers(root = '.') {
  const html = await readFile(`${root}/index.html`, 'utf8'), inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`), sp = 'https://sdk.scdn.co';
  return {
    'content-security-policy': ["default-src 'none'", `script-src 'self' 'wasm-unsafe-eval' ${inline.join(' ')} ${sp}`, "worker-src 'self' blob:", "style-src 'self'", "img-src 'self' blob: data: https://i.scdn.co", "font-src 'self'", "connect-src 'self' blob: data: https://*.spotify.com wss://*.spotify.com https://*.scdn.co", "media-src 'self' blob:", `frame-src ${sp}`, "manifest-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join('; '),
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'x-robots-tag': 'noindex',
  };
}
export async function writeHeaders(root = '.') { const h = await headers(root), t = '/*\n' + Object.entries({ ...h, 'strict-transport-security': 'max-age=31536000' }).map(([k, v]) => `  ${k}: ${v}`).join('\n') + '\n'; if (await readFile(`${root}/_headers`, 'utf8').catch(() => '') !== t) await writeFile(`${root}/_headers`, t); }
// What the app needs to open without a connection.
import { readdir } from 'node:fs/promises';
export async function shell(root = '.') { const l = ['./', 'style.css', 'app.webmanifest', 'icons/icon-192.png', 'art/list.json', 'music/list.json', 'books/list.json']; for (const d of ['src', 'vendor/three', 'vendor/fonts']) for (const f of await readdir(`${root}/${d}`, { recursive: true, withFileTypes: true })) if (f.isFile() && /\.(js|css|woff2)$/.test(f.name)) l.push(`${(f.parentPath ?? f.path).replace(/\\/g, '/').replace(`${root}/`, '')}/${f.name}`); return l.sort(); }
// The heavy things, fetched quietly a little later.
export async function later(root = '.') { const l = []; for (const d of ['cats', 'art', 'people', 'engine', 'vendor/pdf', 'books']) for (const f of await readdir(`${root}/${d}`).catch(() => [])) if (/\.(glb|bin|js|wasm|jpe?g|png|webp|avif|gif|txt|epub|pdf)$/i.test(f) && !/^(README|MAP|LICENSE.*|NOTICE)\.txt$/.test(f)) l.push(`${d}/${encodeURIComponent(f)}`); return l; }
export const offline = async root => ({ now: await shell(root), later: await later(root) });
