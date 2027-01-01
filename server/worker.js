// The house where the rooms are. One small object per writer keeps what that writer has chosen to share.
// It never sees plain text: documents, letters and the writing on a key arrive already encrypted, and the secret stays in the key.
import { DurableObject } from 'cloudflare:workers';
import { START, parse, fen, move, over } from '../src/chess.js';

const ID = /^[a-z2-7]{26}$/, NAME = /^[\w-]{4,40}$/, MAX = { doc: 1_800_000, room: 60_000_000, docs: 400, keys: 60, inbox: 200, text: 700_000, look: 6000, card: 240_000, files: 140_000_000, chat: 60_000_000, talk: 600 }, enc = new TextEncoder();
const B32 = 'abcdefghijklmnopqrstuvwxyz234567', hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join('');
export async function idOf(secret) { const h = await hash('room:' + secret); let s = '', v = 0, n = 0; for (const b of h) { v = (v << 8) | b; n += 8; while (n >= 5 && s.length < 26) { s += B32[(v >> (n - 5)) & 31]; n -= 5; } v &= 255; } return s; }
const SAFE = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' }, bad = (status, error) => Response.json({ error }, { status, headers: SAFE }), same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return !d; }, clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, n);

// Read a body without ever holding more than n bytes of it.
async function read(q, n) { if (+(q.headers.get('content-length') || 0) > n) throw bad(413, 'That is too large.'); if (!q.body) return new Uint8Array(0); const r = q.body.getReader(), l = []; let t = 0; for (; ;) { const { done, value } = await r.read(); if (done) break; if ((t += value.length) > n) { r.cancel().catch(() => { }); throw bad(413, 'That is too large.'); } l.push(value); } const o = new Uint8Array(t); let i = 0; for (const c of l) { o.set(c, i); i += c.length; } return o; }

export default {
  async fetch(q, env) { try { const r = await front(q, env); if (r.webSocket || r.status === 101 || !new URL(q.url).pathname.startsWith('/api/')) return r; const h = new Headers(r.headers); for (const k in SAFE) h.set(k, SAFE[k]); return new Response(r.body, { status: r.status, headers: h }); } catch (e) { if (e instanceof Response) return e; console.error(e); return bad(500, 'Something fell over in the other house. Try again in a moment.'); } },
};
// The front door: who may come through at all, and how often.
async function front(q, env) {
    const u = new URL(q.url), p = u.pathname.split('/').slice(1); if (p[0] === 'people' && !['same-origin', null].includes(q.headers.get('sec-fetch-site'))) return bad(403, 'Not from there.'); if (p[0] === 'people' && q.headers.get('sec-fetch-dest') === 'document') return bad(403, 'Not here.'); if (p[0] !== 'api') return env.ASSETS ? env.ASSETS.fetch(q) : bad(404, 'Not here.'); if (p[1] === 'hello') return Response.json({ app: 'typewriter', v: 2, private: !!env.HOUSE_CODE }); if (env.LIMIT) { const { success } = await env.LIMIT.limit({ key: q.headers.get('cf-connecting-ip') || 'local' }); if (!success) return bad(429, 'Slow down a little. Try again in a minute.'); }
    const from = q.headers.get('origin'); if (from && from !== u.origin) return bad(403, 'Wrong house.'); if (p[1] !== 'r' || !ID.test(p[2] || '')) return bad(404, 'No such room.');
    const ws = q.headers.get('upgrade') === 'websocket', proto = (q.headers.get('sec-websocket-protocol') || '').split(',').map(s => s.trim()), secret = ws ? proto[1] : (q.headers.get('authorization') || '').replace(/^Bearer /, ''), key = ws ? proto[2] : q.headers.get('x-key'); if (!secret || secret.length < 40 || secret.length > 60) return bad(401, 'Who is it?');
    const h = new Headers(); h.set('x-me', await idOf(secret)); h.set('x-room', p[2]); const code = q.headers.get('x-house'); if (code && env.HOUSE_CODE && same(hex(await hash(code)), hex(await hash(env.HOUSE_CODE)))) h.set('x-owner', '1'); if (key && key !== 'none') { const [kid, auth] = key.split('.'); if (!NAME.test(kid || '') || !auth) return bad(401, 'That is not a key.'); h.set('x-kid', kid); h.set('x-auth', hex(await hash('auth:' + auth))); } if (ws) { h.set('upgrade', 'websocket'); h.set('sec-websocket-protocol', 'tw'); }
    if (+(q.headers.get('content-length') || 0) > MAX.doc) return bad(413, 'That is too large to share.');
    return env.ROOM.get(env.ROOM.idFromName(p[2])).fetch(new Request(`https://room/${p.slice(3).join('/')}`, { method: q.method, headers: h, body: ['GET', 'HEAD'].includes(q.method) ? undefined : q.body }));
}

// The desk by the door of a private house: writers who may have a room here. The owner's code lets you in, and so does a friend's key.
export class Desk extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec('create table if not exists writers(id text primary key, by text, at integer)'); }
  allow(id, by) { if (!ID.test(id)) return false; if (this.knows(id)) return true; if (this.sql.exec('select count(*) n from writers').toArray()[0].n >= 500) return false; this.sql.exec('insert into writers values(?,?,?)', id, by, Date.now()); return true; }
  knows(id) { return !!this.sql.exec('select id from writers where id=?', id).toArray()[0]; }
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.rate = new Map(); this.sql.exec(`create table if not exists meta(k text primary key, v text); create table if not exists keys(kid text primary key, auth text, card text, docs text, bound text, name text, made integer, seen integer); create table if not exists docs(id text primary key, data blob, size integer, at integer); create table if not exists inbox(id text primary key, kid text, at integer, arrive integer, body text); create table if not exists games(kid text primary key, white text, line text, moves text, state text, at integer);
      create table if not exists chat(kid text, id text, at integer, side text, kind text, ct text, blob text, primary key(kid,id)); create index if not exists talk on chat(kid,at); create table if not exists reads(kid text, side text, at integer, primary key(kid,side)); create table if not exists blobs(id text primary key, by text, kind text, n integer, size integer, ready integer, used integer); create table if not exists parts(id text, i integer, data blob, primary key(id,i));`);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; } all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  meta(k, v) { if (v === undefined) return this.one('select v from meta where k=?', k)?.v; this.sql.exec('insert into meta values(?,?) on conflict(k) do update set v=excluded.v', k, v); }
  tell(m, who = () => true) { const s = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a && who(a)) try { w.send(s); } catch { } } }
  // Who is knocking? The owner, or the holder of a key. A key belongs to the first writer who uses it.
  enter(h) { const me = h.get('x-me'), room = h.get('x-room'); if (me === room) return { me, owner: true }; const k = h.get('x-kid') && this.one('select * from keys where kid=?', h.get('x-kid')); if (!k || !same(k.auth, h.get('x-auth'))) return null; if (!k.bound) { this.sql.exec('update keys set bound=? where kid=?', me, k.kid); k.bound = me; this.tell({ t: 'keys', list: this.keyList() }, a => a.owner); } if (k.bound !== me) return { taken: true }; if (Date.now() - (k.seen || 0) > 60000) this.sql.exec('update keys set seen=? where kid=?', Date.now(), k.kid); return { me, kid: k.kid, key: k }; }
  // News for the holder of a key, wherever they are: here through their own line, or at home through their own room.
  tellKey(room, kid, m) { this.tell(m, a => a.kid === kid); const b = this.one('select bound from keys where kid=?', kid)?.bound; if (b) this.ctx.waitUntil(this.env.ROOM.get(this.env.ROOM.idFromName(b)).ring({ ...m, room, kid }).catch(() => { })); }
  ring(m) { this.tell(m, a => a.owner); return true; }
  keyList() { return this.all('select kid,bound,name,made,seen from keys'); }

  get desk() { return this.env.DESK.get(this.env.DESK.idFromName('desk')); }
  // On a private server a room opens only for someone the desk knows.
  async welcome(me, code) { if (!this.env.HOUSE_CODE || this.meta('ok')) return true; if (code ? await this.desk.allow(me, 'owner') : await this.desk.knows(me)) { this.meta('ok', '1'); return true; } return false; }
  async fetch(q) {
    try { return await this.serve(q); } catch (e) { if (e instanceof Response) return e; throw e; }
  }
  async serve(q) {
    const who = this.enter(q.headers); if (!who) return bad(403, 'This key does not turn. It may have been cancelled.'); if (who.taken) return bad(409, 'This key already belongs to someone else.'); if (who.owner && !(await this.welcome(who.me, q.headers.get('x-owner')))) return bad(423, 'This is a private house. You need a key from someone who lives here.'); if (!who.owner && this.env.HOUSE_CODE && q.url.endsWith('/visit')) await this.desk.allow(who.me, q.headers.get('x-room'));
    const [a, b, c3] = new URL(q.url).pathname.slice(1).split('/'), M = q.method, own = who.owner, here = q.headers.get('x-room'), json = async n => { const t = new TextDecoder().decode(await read(q, n)); try { return JSON.parse(t); } catch { throw bad(400, 'That could not be read.'); } };
    try {
      if (a === 'ws' && q.headers.get('upgrade') === 'websocket') { const [c, s] = Object.values(new WebSocketPair()); if (this.ctx.getWebSockets().length > 24) return bad(429, 'The room is full.'); this.ctx.acceptWebSocket(s); s.serializeAttachment({ me: who.me, owner: !!own, kid: who.kid || null, name: '' }); return new Response(null, { status: 101, webSocket: c, headers: { 'sec-websocket-protocol': 'tw' } }); }
      if (a === 'visit' && M === 'GET') return Response.json({ name: this.meta('name') || 'A writer', look: JSON.parse(this.meta('look') || '{}'), card: own ? null : who.key.card, docs: own ? this.all('select id,size from docs') : JSON.parse(who.key.docs), game: own ? null : this.game(who.kid, who) });
      if (a === 'chess') return await this.chess(own ? b : who.kid, who, M, json, here);
      if (a === 'chat') return await this.chat(own ? b : who.kid, c3, who, M, json, here);
      if (a === 'blob' && NAME.test(b || '')) return await this.blob(b, c3, who, M, q, json);
      if (a === 'shelf' && (M === 'GET' || own)) { if (M === 'PUT') { const d = await read(q, 900_000); this.sql.exec('insert or replace into parts values(?,?,?)', 'shelf', 0, d); this.tell({ t: 'shelf' }, s => !s.owner); return Response.json({}); } const d = this.one('select data from parts where id=? and i=0', 'shelf'); return d ? new Response(d.data, { headers: { 'content-type': 'application/octet-stream' } }) : bad(404, 'Nothing there.'); }
      if (a === 'doc' && M === 'GET') { if (!own && !JSON.parse(who.key.docs).includes(b)) return bad(403, 'Your key does not open that.'); const d = this.one('select data from docs where id=?', b); return d ? new Response(d.data, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } }) : bad(404, 'That page is gone.'); }
      if (a === 'leave' && M === 'POST' && !own) { const m = await json(MAX.text); return this.deliver({ ...this.pack(m), kid: who.kid, room: q.headers.get('x-room'), from: who.me }); }
      if (a === 'name' && M === 'PUT' && !own) { const m = await json(400); this.sql.exec('update keys set name=? where kid=?', clip(m.name, 40), who.kid); return Response.json({}); }
      if (!own) return bad(403, 'Only the owner can do that.');

      if (a === 'profile' && M === 'PUT') { const m = await json(MAX.look); this.meta('name', clip(m.name, 40) || 'A writer'); this.meta('look', JSON.stringify(m.look && typeof m.look === 'object' ? m.look : {})); this.tell({ t: 'look' }, s => !s.owner); return Response.json({}); }
      if (a === 'doc' && NAME.test(b || '')) {
        if (M === 'DELETE') { this.sql.exec('delete from docs where id=?', b); return Response.json({}); }
        if (M === 'PUT') { const d = await read(q, MAX.doc), t = this.one('select count(*) n, coalesce(sum(size),0) s from docs where id<>?', b); if (d.byteLength > MAX.doc) return bad(413, 'That document is too large to share.'); if (t.n >= MAX.docs || t.s + d.byteLength > MAX.room) return bad(413, 'The shared shelf is full. Stop sharing something first.'); this.sql.exec('insert into docs values(?,?,?,?) on conflict(id) do update set data=excluded.data,size=excluded.size,at=excluded.at', b, d, d.byteLength, Date.now()); this.tell({ t: 'doc', id: b }, s => !s.owner); return Response.json({}); }
      }
      if (a === 'keys' && M === 'GET') return Response.json(this.keyList());
      if (a === 'key' && NAME.test(b || '')) {
        if (M === 'DELETE') { this.tellKey(here, b, { t: 'cut' }); this.sql.exec('delete from parts where id in (select blob from chat where kid=? and blob is not null)', b); this.sql.exec('delete from blobs where id in (select blob from chat where kid=? and blob is not null)', b); this.sql.exec('delete from chat where kid=?', b); this.sql.exec('delete from reads where kid=?', b); this.sql.exec('delete from keys where kid=?', b); this.sql.exec('delete from games where kid=?', b); for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.kid === b) w.close(4003, 'Key cancelled'); return Response.json({}); }
        if (M === 'PUT') { const m = await json(MAX.card); if (typeof m.auth !== 'string' || typeof m.card !== 'string' || !Array.isArray(m.docs)) return bad(400, 'That is not a key.'); if (!this.one('select kid from keys where kid=?', b) && this.one('select count(*) n from keys').n >= MAX.keys) return bad(413, 'You have made too many keys. Cancel one first.'); this.sql.exec('insert into keys(kid,auth,card,docs,made) values(?,?,?,?,?) on conflict(kid) do update set auth=excluded.auth,card=excluded.card,docs=excluded.docs', b, hex(await hash('auth:' + m.auth)), m.card, JSON.stringify(m.docs.map(String).filter(d => NAME.test(d)).slice(0, MAX.docs)), Date.now()); this.tellKey(here, b, { t: 'card' }); return Response.json({}); }
      }
      if (a === 'send' && M === 'POST') { const k = this.one('select * from keys where kid=?', b || ''); if (!k?.bound) return bad(409, 'They have not used your key yet, so the cat would not know the way.'); const m = await json(MAX.text); return this.env.ROOM.get(this.env.ROOM.idFromName(k.bound)).take({ ...this.pack(m), kid: b, room: q.headers.get('x-room'), from: who.me }).then(r => (r.error ? bad(r.status, r.error) : Response.json(r))); }
      if (a === 'inbox') { if (M === 'GET') return Response.json({ now: Date.now(), list: this.all('select id,at,arrive,body from inbox order by at').map(r => ({ ...JSON.parse(r.body), id: r.id, at: r.at, arrive: r.arrive })) }); if (M === 'DELETE') { this.sql.exec('delete from inbox where id=?', b); return Response.json({}); } }
      return bad(404, 'Nothing there.');
    } catch (e) { if (e instanceof Response) return e; throw e; }
  }
  // ---- letters and notes ----
  pack(m) { return { kind: m.kind === 'letter' ? 'letter' : 'note', ct: String(m.ct || ''), spot: ['desk', 'armchair', 'fire', 'door'].includes(m.spot) ? m.spot : 'desk', wait: Math.max(0, Math.min(600, +m.wait || 0)), stay: Math.max(0, Math.min(900, +m.stay || 0)), cat: m.kind === 'letter' ? { coat: clip(m.cat?.coat, 12), name: clip(m.cat?.name, 24) } : null, name: clip(m.name, 40) }; }
  take({ wait, ...m }) { const n = this.one('select count(*) n, sum(kid=?) k from inbox', m.kid); if (n.n >= MAX.inbox || n.k >= 40) return { status: 429, error: 'Their letterbox is full.' }; if (!m.ct) return { status: 400, error: 'The envelope is empty.' }; const id = crypto.randomUUID(), now = Date.now(), arrive = now + wait * 1000; this.sql.exec('insert into inbox values(?,?,?,?,?)', id, m.kid, now, arrive, JSON.stringify(m)); this.tell({ t: 'inbox' }, a => a.owner); return { id, arrive }; }
  deliver(m) { const r = this.take(m); return r.error ? bad(r.status, r.error) : Response.json(r); }
  // ---- chess: one game for each key, checked here so nobody can cheat ----
  game(kid, who) { const g = this.one('select * from games where kid=?', kid); return g ? { fen: g.line.split('|').at(-1), last: g.moves.split(' ').filter(Boolean).at(-1) || null, n: g.moves.split(' ').filter(Boolean).length, moves: g.moves, white: (g.white === 'owner') === !!who.owner, state: g.state || null, at: g.at } : null; }
  async chess(kid, who, M, json, here) {
    if (!kid || !this.one('select kid from keys where kid=?', kid)) return bad(404, 'There is no such game.'); const now = Date.now(), side = who.owner ? 'owner' : 'guest'; if (M === 'POST') { const m = await json(200), g = this.one('select * from games where kid=?', kid);
      if (m.new) { if (g && !g.state && g.moves && !m.sure) return bad(409, 'A game is still going.'); this.sql.exec('insert or replace into games values(?,?,?,?,?,?)', kid, m.white ? side : side === 'owner' ? 'guest' : 'owner', START, '', '', now); }
      else if (!g || g.state) return bad(409, 'The game is over.'); else if (m.resign) this.sql.exec('update games set state=?,at=? where kid=?', side === g.white ? 'resign-white' : 'resign-black', now, kid);
      else { const line = g.line.split('|'), p = parse(line.at(-1)); if (p.w !== (g.white === side)) return bad(409, 'It is not your turn.'); const n = move(p, +m.from, +m.to, m.promo); if (!n) return bad(422, 'That piece cannot go there.'); line.push(fen(n)); this.sql.exec('update games set line=?,moves=?,state=?,at=? where kid=?', line.join('|'), `${g.moves} ${+m.from}-${+m.to}`.trim(), over(n, line) || '', now, kid); } this.tell({ t: 'chess', kid, g: this.game(kid, { owner: true }) }, a => a.owner); this.tellKey(here, kid, { t: 'chess', kid, g: this.game(kid, {}) }); }
    return Response.json(this.game(kid, who));
  }
  // ---- talking: one thread for each key. The words and the voices are sealed; this only keeps the order. ----
  async chat(kid, what, who, M, json, here) {
    if (!kid || !this.one('select kid from keys where kid=?', kid)) return bad(404, 'There is nobody there.'); const side = who.owner ? 'owner' : 'guest', now = Date.now();
    if (M === 'GET') { const since = Math.max(0, +what || 0), reads = Object.fromEntries(this.all('select side,at from reads where kid=?', kid).map(r => [r.side, r.at])); return Response.json({ now, reads, side, list: this.all('select id,at,side,kind,ct,blob from (select * from chat where kid=? and at>? order by at desc limit 200) order by at', kid, since) }); }
    if (M === 'POST' && what === 'read') { const m = await json(100), at = Math.min(now, Math.max(0, +m.at || 0)); this.sql.exec('insert into reads values(?,?,?) on conflict(kid,side) do update set at=max(at,excluded.at)', kid, side, at); this.hear(here, kid, side, { t: 'read', side, at }); return Response.json({}); }
    if (M === 'POST') { const m = await json(40_000), id = String(m.id || ''), kind = ['text', 'voice', 'photo'].includes(m.kind) ? m.kind : 'text'; if (!NAME.test(id) || typeof m.ct !== 'string' || !m.ct) return bad(400, 'That could not be read.'); if (m.blob && !(NAME.test(m.blob) && this.one('select id from blobs where id=? and by=? and ready=1', m.blob, who.me))) return bad(409, 'The recording did not arrive. Try again.');
      let r = this.one('select id,at,side,kind,ct,blob from chat where kid=? and id=?', kid, id); if (!r) { const last = this.one('select max(at) a from chat where kid=?', kid).a || 0, at = Math.max(now, last + 1); r = { id, at, side, kind, ct: m.ct, blob: m.blob || null }; this.sql.exec('insert into chat values(?,?,?,?,?,?,?)', kid, id, at, side, kind, r.ct, r.blob); for (const o of this.all('select id,blob from chat where kid=? order by at desc limit 50 offset ?', kid, MAX.talk)) { this.sql.exec('delete from chat where kid=? and id=?', kid, o.id); if (o.blob) this.drop(o.blob); } } this.hear(here, kid, side, { t: 'msg', m: r }); return Response.json(r); }
    return bad(404, 'Nothing there.');
  }
  // Both ends hear it at once, on every device they have open.
  hear(here, kid, side, m) { this.tell({ ...m, room: here, kid }, a => a.owner); this.tellKey(here, kid, { ...m, room: here, kid }); }
  // ---- larger things, in pieces: recordings, photographs, records, books. All sealed before they get here. ----
  drop(id) { this.sql.exec('delete from parts where id=?', id); this.sql.exec('delete from blobs where id=?', id); }
  async blob(id, i, who, M, q, json) {
    const now = Date.now(), b = this.one('select * from blobs where id=?', id);
    if (M === 'GET') { if (!b?.ready) return bad(404, 'That is not here yet.'); if (i === undefined) { if (now - b.used > 3600e3) this.sql.exec('update blobs set used=? where id=?', now, id); return Response.json({ n: b.n, size: b.size }); } const d = this.one('select data from parts where id=? and i=?', id, +i); return d ? new Response(d.data, { headers: { 'content-type': 'application/octet-stream' } }) : bad(404, 'That is gone.'); }
    if (b && b.by !== who.me) return bad(409, 'That belongs to someone else.');
    if (M === 'PUT') { const k = +i; if (!Number.isInteger(k) || k < 0 || k > 79) return bad(413, 'That is too large to share.'); const d = await read(q, 1_100_000); if (b?.ready) return Response.json({}); if (!b) this.sql.exec('insert into blobs values(?,?,?,?,?,?,?)', id, who.me, '', 0, 0, 0, now); this.sql.exec('insert or replace into parts values(?,?,?)', id, k, d); return Response.json({}); }
    if (M === 'POST') { const m = await json(200), n = +m.n, kind = m.kind === 'chat' ? 'chat' : 'file', t = this.one('select count(*) n, coalesce(sum(length(data)),0) s from parts where id=?', id); if (!b || !n || t.n !== n) return bad(409, 'Some of it did not arrive. Try again.'); this.sql.exec('update blobs set kind=?,n=?,size=?,ready=1,used=? where id=?', kind, n, t.s, now, id); this.sql.exec('delete from parts where id in (select id from blobs where ready=0 and used<?)', now - 3600e3); this.sql.exec('delete from blobs where ready=0 and used<?', now - 3600e3);
      for (const [k, most] of [['file', MAX.files], ['chat', MAX.chat]]) { let s = this.one('select coalesce(sum(size),0) s from blobs where kind=?', k).s; for (const o of s > most ? this.all('select id,size from blobs where kind=? and id<>? order by used', k, id) : []) { if (s <= most) break; s -= o.size; this.drop(o.id); } } if (kind === 'file') this.tell({ t: 'have', id }); return Response.json({ n, size: t.s }); }
    if (M === 'DELETE') { this.drop(id); return Response.json({}); } return bad(404, 'Nothing there.');
  }
  // ---- who is in the room right now ----
  webSocketMessage(ws, s) {
    if (typeof s !== 'string' || s.length > 6000) return; const a = ws.deserializeAttachment(); if (!a) return; const r = this.rate.get(ws) || { n: 0, t: 0 }, now = Date.now(); if (now - r.t > 1000) { r.t = now; r.n = 0; } this.rate.set(ws, r); if (++r.n > 45) return; let m; try { m = JSON.parse(s); } catch { return; }
    const others = f => { const o = JSON.stringify(f); for (const w of this.ctx.getWebSockets()) if (w !== ws) try { w.send(o); } catch { } }; a.sid ||= crypto.randomUUID().slice(0, 8);
    if (m.t === 'hi') { a.name = clip(m.name, 40) || 'A writer'; a.cats = (Array.isArray(m.cats) ? m.cats : []).slice(0, 6).map(c => ({ coat: clip(c.coat, 12), name: clip(c.name, 24) })); a.looks = m.looks && typeof m.looks === 'object' && !Array.isArray(m.looks) ? Object.fromEntries(Object.entries(m.looks).slice(0, 20).map(([k, v]) => [clip(k, 10), typeof v === 'string' ? clip(v, 14) : v ? 1 : 0])) : null; const first = !a.said; a.said = true; ws.serializeAttachment(a); others({ t: 'here', sid: a.sid, name: a.name, owner: a.owner, cats: a.cats, looks: a.looks }); if (first) ws.send(JSON.stringify({ t: 'who', list: this.ctx.getWebSockets().filter(w => w !== ws).map(w => w.deserializeAttachment()).filter(b => b?.said).map(b => ({ sid: b.sid, name: b.name, owner: b.owner, cats: b.cats, looks: b.looks })) })); if (first) { const mu = this.meta('music'); if (mu && this.ctx.getWebSockets().length > 1) ws.send(mu); } }
    else if (m.t === 'bye' && a.said) { a.said = false; ws.serializeAttachment(a); others({ t: 'left', sid: a.sid }); }
    else if (m.t === 'time') ws.send(JSON.stringify({ t: 'time', c: +m.c || 0, s: now }));
    else if (m.t === 'music' && a.said && typeof m.ct === 'string') { const o = { t: 'music', ct: m.ct, sid: a.sid }; this.meta('music', JSON.stringify(o)); others(o); }
    else if (m.t === 'do' && a.said && ['lamp', 'candle', 'fire', 'window'].includes(m.k)) others({ t: 'do', k: m.k, v: m.v ? 1 : 0, sid: a.sid, ...(m.to ? { to: clip(m.to, 8) } : {}) });
    else if (m.t === 'want' && a.said && NAME.test(m.id || '')) { const o = JSON.stringify({ t: 'want', id: m.id }); let n = 0; for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.owner) { try { w.send(o); n++; } catch { } } if (!n) ws.send(JSON.stringify({ t: 'none', id: m.id })); }
    else if (m.t === 'at' && a.said && Array.isArray(m.p)) others({ t: 'at', sid: a.sid, p: m.p.slice(0, 9).map(v => (Number.isFinite(+v) ? Math.round(+v * 100) / 100 : 0)) });
  }
  webSocketClose(ws) { this.gone(ws); } webSocketError(ws) { this.gone(ws); }
  gone(ws) { this.rate.delete(ws); const a = ws.deserializeAttachment(); if (a?.said) { const o = JSON.stringify({ t: 'left', sid: a.sid }); let n = 0; for (const w of this.ctx.getWebSockets()) if (w !== ws) try { w.send(o); n++; } catch { } if (n < 2 && this.meta('music')) this.meta('music', ''); } try { ws.close(); } catch { } }
}
