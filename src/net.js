// Your room's line to the outside. No 3D here.
// You are a secret kept in this browser. A key holds its own secret, and everything it opens is locked with that, so the server only ever holds scrambled text.
const te = new TextEncoder(), td = new TextDecoder(), S = crypto.subtle;
export const b64 = b => { let s = ''; b = new Uint8Array(b); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const secret = (n = 32) => b64(crypto.getRandomValues(new Uint8Array(n))), short = () => b64(crypto.getRandomValues(new Uint8Array(9)));
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
export async function idOf(s) { const h = new Uint8Array(await S.digest('SHA-256', te.encode('room:' + s))); let o = '', v = 0, n = 0; for (const b of h) { v = (v << 8) | b; n += 8; while (n >= 5 && o.length < 26) { o += B32[(v >> (n - 5)) & 31]; n -= 5; } v &= 255; } return o; }
const derive = async (s, what) => S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: te.encode('typewriter ' + what) }, await S.importKey('raw', un64(s), 'HKDF', false, ['deriveBits']), 256);
const aes = raw => S.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const pipe = async (b, f) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(f)).arrayBuffer());
async function unzip(b, most = 40_000_000) { const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), l = []; let n = 0; for (; ;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > most) throw new Error('That is too large to open.'); l.push(value); } const o = new Uint8Array(n); let i = 0; for (const c of l) { o.set(c, i); i += c.length; } return o; }
export async function seal(key, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, key, await pipe(te.encode(JSON.stringify(obj)), new CompressionStream('gzip')))), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
export async function open(key, b) { b = new Uint8Array(b); return JSON.parse(td.decode(await unzip(await S.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12))))); }
const rings = new Map();
export function cut(s) { if (!rings.has(s)) rings.set(s, (async () => ({ enc: await aes(await derive(s, 'lock')), auth: b64(await derive(s, 'door')) }))()); return rings.get(s); }          // what a key's secret can do: open things, and prove itself at the door
export const pack = k => b64(te.encode(JSON.stringify([k.room, k.kid, k.s, k.name])));
export function unpack(t) { try { const m = /key=([\w-]+)/.exec(t) || /^\s*([\w-]{60,})\s*$/.exec(t), [room, kid, s, name] = JSON.parse(td.decode(un64(m[1]))); if (!/^[a-z2-7]{26}$/.test(room) || !/^[\w-]{4,40}$/.test(kid) || un64(s).length !== 32) return null; return { room, kid, s, name: String(name || 'A writer').slice(0, 40) }; } catch { return null; } }

export class Net {
  constructor(base = '', store = {}) { this.base = base; this.s = store; this.on = false; }
  // house: the owner's code for a private server. Only sent with calls about your own room.
  // store: { secret, keys: [{kid, s, for, docs}], pocket: [{room, kid, s, name}], shared: {id: {dk, title}} }
  async start() { const s = this.s; s.secret ||= secret(); s.keys ||= []; s.pocket ||= []; s.shared ||= {}; this.id = await idOf(s.secret); try { const r = await fetch(this.base + '/api/hello', { cache: 'no-store' }); this.on = r.ok && (await r.json()).app === 'typewriter'; } catch { this.on = false; } if (this.on) await this.knock(); return this.on; }
  // Does this server know you? shut means it is somebody's private house and you have no key or code yet.
  async knock() { try { await this.mine('visit'); this.shut = false; } catch (e) { this.shut = e.status === 423; } return !this.shut; }
  async call(room, path, { method = 'GET', body, key, raw } = {}) {
    const h = { authorization: 'Bearer ' + this.s.secret }; if (this.s.house && room === this.id) h['x-house'] = this.s.house; if (key) h['x-key'] = `${key.kid}.${(await cut(key.s)).auth}`; let r; try { r = await fetch(`${this.base}/api/r/${room}/${path}`, { method, headers: h, body: body instanceof Uint8Array ? body : body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' }); } catch { throw new Error('The line is dead. Check your connection and try again.'); }
    if (!r.ok) { const e = new Error((await r.json().catch(() => null))?.error || 'The other house did not answer. Try again in a moment.'); e.status = r.status; throw e; } return raw ? r.arrayBuffer() : r.json();
  }
  mine(path, o) { return this.call(this.id, path, o); }
  // ---- your own keys and shelf ----
  async share(id, title, content, kind) { const d = this.s.shared[id] ||= { dk: secret() }; Object.assign(d, { title, kind }); await this.mine('doc/' + id, { method: 'PUT', body: await seal(await aes(un64(d.dk)), content) }); }
  async unshare(id) { delete this.s.shared[id]; for (const k of this.s.keys) if (k.docs.includes(id)) { k.docs = k.docs.filter(d => d !== id); await this.write(k); } await this.mine('doc/' + id, { method: 'DELETE' }); }
  // live: opens what is playing. open: opens the list of everything, for those you trust with it.
  async write(k) { const s = this.s, { enc, auth } = await cut(k.s); s.live ||= secret(); s.open ||= secret(); const card = b64(await seal(enc, { for: k.for, live: s.live, ...(k.all ? { open: s.open } : {}), docs: k.docs.filter(d => s.shared[d]).map(d => ({ id: d, dk: s.shared[d].dk, title: s.shared[d].title, kind: s.shared[d].kind })) })); await this.mine('key/' + k.kid, { method: 'PUT', body: { auth, card, docs: k.docs } }); k.v = 3; }
  async make(who, docs, all) { const k = { kid: short(), s: secret(), for: who, docs, all: !!all, made: Date.now() }; await this.write(k); this.s.keys.push(k); return k; }
  async cancel(k) { await this.mine('key/' + k.kid, { method: 'DELETE' }); this.s.keys = this.s.keys.filter(x => x !== k); }
  link(k, name, at = location.origin + location.pathname) { return `${at}#key=${pack({ room: this.id, kid: k.kid, s: k.s, name })}`; }
  // ---- somebody else's room ----
  take(k) { if (k.room === this.id) throw new Error('That is a key to your own room.'); const l = this.s.pocket, i = l.findIndex(x => x.room === k.room && x.kid === k.kid); if (i >= 0) return l[i]; l.push(k); return k; }
  async visit(k) { const v = await this.call(k.room, 'visit', { key: k }); v.card = await open((await cut(k.s)).enc, un64(v.card)); return v; }
  async read(k, d) { return open(await aes(un64(d.dk)), await this.call(k.room, 'doc/' + d.id, { key: k, raw: true })); }
  // ---- letters ----
  async post(to, m, content) { const ct = b64(await seal((await cut(to.s)).enc, content)); return to.room ? this.call(to.room, 'leave', { method: 'POST', key: to, body: { ...m, ct } }) : this.mine('send/' + to.kid, { method: 'POST', body: { ...m, ct } }); }
  async inbox() { const r = await this.mine('inbox'); this.skew = r.now - Date.now(); return r.list; }
  whose(m) { return m.room === this.id ? this.s.keys.find(k => k.kid === m.kid) : this.s.pocket.find(k => k.kid === m.kid && k.room === m.room); }
  async unseal(m) { const k = this.whose(m); if (!k) throw new Error('The key this was sealed with is gone.'); return open((await cut(k.s)).enc, un64(m.ct)); }
  burn(m) { return this.mine('inbox/' + m.id, { method: 'DELETE' }); }
  chess(k, body) { return k.room ? this.call(k.room, 'chess', { key: k, ...(body ? { method: 'POST', body } : {}) }) : this.mine('chess/' + k.kid, body ? { method: 'POST', body } : {}); }
  // ---- talking ----
  chat(k, path = '', body) { const room = k.room || this.id, o = { ...(k.room ? { key: k } : {}), ...(body ? { method: 'POST', body } : {}) }; return this.call(room, `chat/${k.kid}${path === '' ? '' : '/' + path}`, o); }
  async sealFor(k, o) { return b64(await seal((await cut(k.s)).enc, o)); }
  async openFrom(k, ct) { return open((await cut(k.s)).enc, un64(ct)); }
  // ---- larger things: sealed whole with a key of their own, sent in pieces, a few at a time ----
  async put(k, id, bytes, dk, { kind = 'file', step } = {}) {
    const room = k?.room || this.id, key = k?.room ? { key: k } : {}, iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await aes(un64(dk)), bytes)), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); const P = 1_000_000, n = Math.ceil(all.length / P); if (n > 80) throw new Error('That is too large to share. The most is about 80 MB.'); let done = 0;
    await some(n, 3, async i => { await again(() => this.call(room, `blob/${id}/${i}`, { method: 'PUT', body: all.slice(i * P, (i + 1) * P), ...key })); step?.(++done / n); }); await again(() => this.call(room, 'blob/' + id, { method: 'POST', body: { n, kind }, ...key })); return n;
  }
  async get(k, id, dk, step) {
    const room = k?.room || this.id, key = k?.room ? { key: k } : {}, { n } = await this.call(room, 'blob/' + id, key), l = []; let done = 0; await some(n, 4, async i => { l[i] = new Uint8Array(await again(() => this.call(room, `blob/${id}/${i}`, { raw: true, ...key }))); step?.(++done / n); }); const t = new Uint8Array(l.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of l) { t.set(b, o); o += b.length; } return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: t.subarray(0, 12) }, await aes(un64(dk)), t.subarray(12)));
  }
  async sealWith(dk, o) { return seal(await aes(un64(dk)), o); }
  async openWith(dk, b) { return open(await aes(un64(dk)), b); }

  // ---- the live lines. One to your own room, always. A second to the room you are visiting. ----
  line(k, hear) { if (!k) { if (this.shut) return; this.hang(); this.home ||= new Line(this); return this.home.open(null, hear); } this.away?.close(); this.home?.say({ t: 'bye' }); this.away = new Line(this); return this.away.open(k, hear); }
  hang() { this.away?.close(); this.away = null; }
  get ws() { return this.home?.ws; }
  get live() { return this.away || this.home; }
  say(m) { return this.live?.say(m) || false; }
  // Time by the server's clock, in milliseconds, so two rooms agree when a song began.
  now() { return Date.now() + (this.live?.skew ?? this.home?.skew ?? this.skew ?? 0); }
}
const pause = ms => new Promise(r => setTimeout(r, ms));
async function again(f) { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 2 || (e.status && e.status < 500 && e.status !== 429)) throw e; await pause(e.status === 429 ? 4000 : 500 * 2 ** i); } }
export async function some(n, wide, f) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, wide) }, async () => { while (i < n) await f(i++); })); }
class Line {
  constructor(net) { this.net = net; this.tries = 0; this.best = 1e9; if (typeof addEventListener === 'function') { this.wake = () => { if (!this.gone && !document.hidden && this.ws?.readyState !== 1 && this.ws?.readyState !== 0) { clearTimeout(this.next); this.tries = 0; this.dial(); } else if (!document.hidden) this.ping(); }; addEventListener('online', this.wake); document.addEventListener('visibilitychange', this.wake); } }
  async open(k, hear) { this.k = k; this.hear = hear; if (this.ws?.readyState <= 1) { if (this.ws.readyState === 1) hear({ t: 'open' }, this); return; } return this.dial(); }
  async dial() {
    const net = this.net, k = this.k, n = this.n = (this.n || 0) + 1, auth = k ? `${k.kid}.${(await cut(k.s)).auth}` : 'none'; if (n !== this.n || this.gone) return; let ws; try { ws = new WebSocket(`${(net.base || location.origin).replace(/^http/, 'ws')}/api/r/${k ? k.room : net.id}/ws`, ['tw', net.s.secret, auth]); } catch { return this.later(); } this.ws = ws;
    ws.onopen = () => { if (n !== this.n) return ws.close(); this.tries = 0; this.heard = Date.now(); this.best = 1e9; this.hear({ t: 'open' }, this); for (let i = 0; i < 4; i++) setTimeout(() => this.say({ t: 'time', c: Date.now() }), i * 350); clearInterval(this.beat); this.beat = setInterval(() => this.ping(), 20000); };
    ws.onmessage = e => { if (n !== this.n) return; this.heard = Date.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'time') { const t = Date.now() - m.c; if (t >= 0 && t < this.best) { this.best = t; this.skew = m.s + t / 2 - Date.now(); } return; } this.hear(m, this); };
    ws.onclose = e => { clearInterval(this.beat); if (n !== this.n || this.gone) return; this.hear({ t: 'down', gone: e.code === 4003 }, this); if (e.code !== 4003) this.later(); };
  }
  later() { clearTimeout(this.next); this.next = setTimeout(() => this.dial(), Math.min(20000, 400 * 1.8 ** this.tries++) * (.8 + Math.random() * .4)); }
  // A line can die without saying so (a laptop lid, a change of network). Ask, and dial again if nothing answers.
  ping() { const w = this.ws; if (w?.readyState !== 1) return; const t = Date.now(); try { w.send('ping'); } catch { } setTimeout(() => { if (this.ws === w && w.readyState === 1 && this.heard < t) { this.n++; try { w.close(); } catch { } clearInterval(this.beat); this.hear({ t: 'down' }, this); this.dial(); } }, 6000); }
  say(m) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  close() { this.gone = true; this.n = (this.n || 0) + 1; clearTimeout(this.next); clearInterval(this.beat); if (this.wake) { removeEventListener('online', this.wake); document.removeEventListener('visibilitychange', this.wake); } try { this.ws?.close(); } catch { } }
}
