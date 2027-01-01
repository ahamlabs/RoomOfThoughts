// Lets the room open without a connection. Online, the small files are always asked for fresh, so an update shows at once;
// the heavy ones (people, cats, books, pictures, the chess engine) come from the copy kept here and are renewed behind the scenes.
const KEEP = 'typewriter-4', HEAVY = /\/(people|cats|engine|books|art|music|vendor)\//, same = r => new URL(r.url).origin === location.origin;
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(KEEP), l = await fetch('shell.json', { cache: 'no-store' }).then(r => r.json()).then(j => j.now).catch(() => ['./']); await Promise.all(l.map(u => fetch(u, { cache: 'no-cache' }).then(r => r.ok && c.put(u, r)).catch(() => { }))); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('typewriter-') && k !== KEEP) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || !same(q) || u.pathname.startsWith('/api/') || q.headers.has('range')) return;
  e.respondWith((async () => {
    const c = await caches.open(KEEP), key = q.mode === 'navigate' ? './' : u.origin + u.pathname, had = await c.match(key), get = () => fetch(q).then(r => { if (r.ok && r.status === 200 && r.type === 'basic') c.put(key, r.clone()).catch(() => { }); return r; });
    if (had && HEAVY.test(u.pathname) && !u.pathname.endsWith('list.json')) { e.waitUntil(get().catch(() => { })); return had; }
    if (!had) return get(); const slow = new Promise(ok => setTimeout(ok, 4000, had)); return Promise.race([get().then(r => (r.status >= 500 ? had : r)).catch(() => had), slow]);
  })());
});
