// What two rooms share while they are both open: talk, music in step, the lamp and the fire, and anything on the shelf. Mixed into the app.
import { AUDIO, STATIONS } from './music.js';
import { short, secret, some } from './net.js';

const clip = (s, n = 40) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n), num = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d), DK = /^[\w-]{43}$/, ID = /^[\w-]{4,40}$/, BOOKS = ['pdf', 'epub', 'txt', 'md'];
const MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm' };
export const mimeOf = (name, type) => (/^audio\//.test(type || '') ? type : MIME[(AUDIO.exec(name || '')?.[1] || '').toLowerCase()] || 'audio/mpeg');

export const live = {
  // Somebody else is in the room you are in, or you are in theirs.
  get company() { return !!(this.visiting || this.folk?.size); },
  get liveKey() { return this.visiting ? this.visiting.card?.live : this.net?.s.live; },

  // ---- talk ----
  // One conversation for each friend, even when each of you holds the other's key. It is written in the thread of the smaller room name, so both ends agree.
  threadOf(f) { const T = this.threads ||= new Map(); let t = T.get(f.id); if (!t) T.set(f.id, t = { id: f.id, list: [], had: new Set(), reads: {}, mine: {}, f }); t.f = f; return t; },
  whoIs(room, kid) { const own = room === this.net.id, k = own ? this.net.s.keys.find(q => q.kid === kid) : this.net.s.pocket.find(q => q.kid === kid && q.room === room); if (!k) return null; const id = own ? k.bound : k.room, f = this.friends().find(q => q.id === id); return f && { f, k, own }; },
  async hearTalk(m) { const w = this.whoIs(m.room, m.kid); if (!w) { if (m.room === this.net.id) await this.syncKeys(); return; } const t = this.threadOf(w.f); if (m.t === 'read') { if (m.side !== (w.own ? 'owner' : 'guest')) t.reads[m.kid] = Math.max(t.reads[m.kid] || 0, m.at); else t.mine[m.kid] = Math.max(t.mine[m.kid] || 0, m.at); return this.phone?.fresh(t); } if (await this.addTalk(t, m.m, w.k, w.own)) { const q = t.list.at(-1); if (!q.me) { this.sound.play('ding', { gain: .5 }); this.phone?.rang(t, q); } this.phone?.fresh(t); } },
  async addTalk(t, m, k, own) {
    if (!m || t.had.has(m.id)) return false; t.had.add(m.id); const q = { id: m.id, at: num(m.at, 0, 9e15, 0), me: m.side === (own ? 'owner' : 'guest'), kind: ['text', 'voice', 'photo'].includes(m.kind) ? m.kind : 'text', k, blob: ID.test(m.blob || '') ? m.blob : null }; try { const c = await this.net.openFrom(k, String(m.ct)); if (q.kind === 'text') q.text = String(c.text ?? '').slice(0, 8000); else Object.assign(q, { dk: DK.test(c.dk) ? c.dk : '', mime: q.kind === 'photo' ? 'image/jpeg' : ['audio/mp4', 'audio/webm', 'audio/ogg'].includes(c.mime) ? c.mime : 'audio/mp4', sec: num(c.sec, 0, 600, 0), wave: (Array.isArray(c.wave) ? c.wave : []).slice(0, 48).map(v => num(v, 0, 1, 0)), w: num(c.w, 1, 4000, 3), h: num(c.h, 1, 4000, 4) }); } catch { q.kind = 'text'; q.text = 'This message could not be opened.'; }
    const i = t.list.findIndex(x => x.id === q.id); if (i >= 0) t.list.splice(i, 1, q); else { let n = t.list.length; while (n && !t.list[n - 1].wait && t.list[n - 1].at > q.at) n--; t.list.splice(n, 0, q); } return true;
  },
  async loadTalk(t) {
    const f = t.f; await Promise.all(f.ks.map(async k => { const own = !k.room, since = t.list.reduce((a, m) => (m.k === k && !m.wait ? Math.max(a, m.at) : a), 0), r = await this.net.chat(k, since || ''); for (const s of ['owner', 'guest']) { const at = r.reads[s] || 0; if (s === (own ? 'owner' : 'guest')) t.mine[k.kid] = Math.max(t.mine[k.kid] || 0, at); else t.reads[k.kid] = Math.max(t.reads[k.kid] || 0, at); } for (const m of r.list) await this.addTalk(t, m, k, own); })); t.loaded = true; this.phone?.fresh(t);
  },
  loadAllTalk() { if (!this.net?.on || this.net.shut) return; const l = this.friends(); return some(l.length, 4, i => this.loadTalk(this.threadOf(l[i])).catch(() => { })); },
  unread(t) { return t.list.reduce((n, m) => n + (!m.me && !m.wait && m.at > (t.mine[m.k.kid] || 0) ? 1 : 0), 0); },
  readTalk(t) { for (const k of t.f.ks) { const at = t.list.reduce((a, m) => (m.k === k && !m.me ? Math.max(a, m.at) : a), 0); if (at > (t.mine[k.kid] || 0)) { t.mine[k.kid] = at; this.net.chat(k, 'read', { at }).catch(() => { }); } } },
  // Shown at once, sent straight after, and tried again by itself if the connection drops. The same message is never stored twice.
  async sayTo(t, kind, body, bytes) {
    const k = t.f.k, own = !k.room, q = { id: short(), at: this.net.now(), me: true, kind, k, wait: true, ...body }; if (bytes) q.local = bytes; t.had.add(q.id); t.list.push(q); this.phone?.fresh(t);
    const go = async () => { q.failed = false; try { if (bytes && !q.sent) { q.blob ||= short(); q.dk ||= secret(); await this.net.put(k, q.blob, new Uint8Array(await bytes.arrayBuffer()), q.dk, { kind: 'chat' }); q.sent = true; } const ct = await this.net.sealFor(k, kind === 'text' ? { text: q.text } : { dk: q.dk, mime: q.mime, sec: q.sec, wave: q.wave, w: q.w, h: q.h }), r = await this.net.chat(k, '', { id: q.id, kind, ct, blob: q.blob }); q.at = r.at; q.wait = false; } catch (e) { q.failed = true; q.why = e.message; if (!e.status || e.status >= 500) { clearTimeout(q.again); q.again = setTimeout(() => q.failed && go(), 5000); } } this.phone?.fresh(t); }; q.go = go; void own; return go();
  },
  async talkFile(m) { if (m.local) return m.local; return m.local = await (m.getting ||= this.net.get(m.k, m.blob, m.dk).then(b => new Blob([b], { type: m.mime })).finally(() => { m.getting = null; })); },

  // ---- files: anything heavy on the shelf or by the player goes across only when somebody wants it ----
  fileKey(id) { const F = this.net.s.files ||= {}; return F[id] ||= { id: short(), dk: secret() }; },
  async bytesOf(it) { const b = it.url ? await fetch(it.url).then(r => (r.ok ? r.blob() : null)) : await this.localFiles.get(it.id); if (!b) throw new Error('That file is missing from this browser.'); return new Uint8Array(await b.arrayBuffer()); },
  holdings() { const H = this.my; return [...(this.localRecords || []), ...H.records.filter(r => !r.far), ...H.books.filter(b => BOOKS.includes(b.type) && !b.far)]; },
  async sendUp(it, k = null) { const f = this.fileKey(it.id), room = k?.room || this.net.id, at = room + f.id; this.sending ||= new Map(); if (this.sending.has(at)) return this.sending.get(at); const p = (async () => { try { await this.net.call(room, 'blob/' + f.id, k?.room ? { key: k } : {}); return f; } catch (e) { if (e.status !== 404) throw e; } await this.net.put(k, f.id, await this.bytesOf(it), f.dk); return f; })(); this.sending.set(at, p); p.catch(() => { }).finally(() => this.sending.delete(at)); return p; },
  async wanted(id) { if (this.visiting) return; const it = this.holdings().find(x => this.net.s.files?.[x.id]?.id === id); if (it) try { await this.sendUp(it); } catch (e) { this.hint(e.message, 6); } },
  // Fetch from the room you are visiting. If it has not been sent up yet, ask the owner's room for it and wait.
  async fetchFar(f, title, step) {
    const C = this.farGot ||= new Map(); if (C.has(f.id)) return C.get(f.id); const k = this.visiting?.k || null; const p = (async () => { for (let n = 0; ; n++) try { return await this.net.get(k, f.id, f.dk, step); } catch (e) { if (e.status !== 404 || n > 2) throw e; const r = await new Promise(ok => { (this.waiting3 ||= new Map()).set(f.id, ok); this.net.say({ t: 'want', id: f.id }); setTimeout(() => ok('late'), 120000); }); this.waiting3.delete(f.id); if (r === 'none') throw new Error(`${title} is still at home with its owner, who is out. Try again when they are in.`); if (r === 'late') throw new Error(`${title} is taking too long to arrive. Try again in a moment.`); } })(); C.set(f.id, p); p.catch(() => C.delete(f.id)); while (C.size > 6) C.delete(C.keys().next().value); return p;
  },
  // The list of everything, for friends you have opened the whole room to.
  async publishShelf() { if (!this.net?.on || this.visiting || this.net.shut || !this.net.s.keys.some(k => k.all)) return; const l = this.holdings().filter(x => !(x.url && /^books\//.test(x.url))).slice(0, 400), c = { v: 1, list: l.map(x => ({ ...this.fileKey(x.id), kind: x.type || 'record', title: clip(x.title, 90), author: clip(x.author, 60), colour: x.colour, pages: x.pages | 0, name: x.url || x.title })) }, s = JSON.stringify(c.list.map(x => x.id + x.title)); if (s === this.shelfWas) return; await this.net.mine('shelf', { method: 'PUT', body: await this.net.sealWith(this.net.s.open, c) }); this.shelfWas = s; },
  async readShelf() {
    const v = this.visiting, o = v?.card?.open; if (!o || !DK.test(o)) return; let c; try { c = await this.net.openWith(o, await this.net.call(v.k.room, 'shelf', { key: v.k, raw: true })); } catch { return; } if (this.visiting !== v || !Array.isArray(c.list)) return; this.far = new Map(); const recs = [], books = this.books.filter(b => !b.far);
    for (const x of c.list.slice(0, 400)) { if (!ID.test(x.id) || !DK.test(x.dk)) continue; const id = 'far-' + x.id, it = { id, title: clip(x.title, 90) || 'Untitled', far: { id: x.id, dk: x.dk } }; this.far.set(id, it); if (x.kind === 'record') recs.push({ ...it, mime: mimeOf(x.name) }); else if (BOOKS.includes(x.kind)) books.push({ ...it, type: x.kind, author: clip(x.author, 60), colour: clip(x.colour, 12), pages: num(x.pages, 0, 9999, 0), added: Date.now(), tags: '' }); }
    this.farRecords = recs; this.books = books; this.syncRecords(); this.syncShelf();
  },
  // Books and records are asked for by name; this decides whether they are here or in the other house.
  openFiles(files) { this.localFiles = files; this.files = { ...files, get: async id => { const it = this.far?.get(id); if (!it) return files.get(id); let last = 0; this.hint(`${it.title} is on its way.`, 20); const b = await this.fetchFar(it.far, it.title, k => { if (k - last > .24) { last = k; this.hint(`${it.title}: ${Math.round(k * 100)}%`, 8); } }); return new Blob([b]); } }; },

  // ---- music, heard together ----
  // Whoever starts something is the one the others follow. A song is described by where it was at a moment on the server's clock.
  async tellMusic() {
    const m = this.music; if (!this.company || !this.liveKey || m.following) return; if (m.on === 'spotify' && !this.warned2) { this.warned2 = true; this.hint('Spotify plays for you alone: its rules do not allow passing it on. Everyone in the room hears the radio and your own records.', 9); } const n = this.told = (this.told || 0) + 1; let s = { src: 'off' };
    if (m.on === 'radio') s = { src: 'radio', st: m.st, seed: m.seed, t0: m.t0 }; else if (m.on === 'record') { const r = m.list[m.i]; if (!r) return; const f = r.far || this.fileKey(r.id); s = { src: 'record', id: f.id, dk: f.dk, title: r.title, mime: r.mime || mimeOf(r.url || r.name || r.title), on: !!m.running, pos: m.el?.currentTime || 0, t0: this.net.now() }; if (!r.far) this.sendUp(r, this.visiting?.k || null).catch(e => this.hint(e.message, 6)); }
    this.dj = 'me'; const ct = await this.net.sealFor({ s: this.liveKey }, s); if (n === this.told) this.net.say({ t: 'music', ct }); this.lastMusic = s;
  },
  async hearMusic(o) {
    const k = this.liveKey; if (!k) return; let s; try { s = await this.net.openFrom({ s: k }, o.ct); } catch { return; } const m = this.music; this.dj = o.sid; this.lastMusic = null; const who = this.folk.get(o.sid)?.name || 'Your friend';
    if (s.src === 'radio' && Object.hasOwn(STATIONS, s.st)) { if (m.on === 'radio' && m.st === s.st && m.seed === s.seed && m.t0 === s.t0) return; m.tune(s.st, { seed: num(s.seed, 0, 2 ** 31, 1), t0: num(s.t0, 0, 9e15, 0) }); this.hint(`${who} has the radio on: ${STATIONS[s.st].name}.`, 5); }
    else if (s.src === 'record' && ID.test(s.id) && DK.test(s.dk)) { const title = clip(s.title, 90) || 'A record', p = { id: s.id, dk: s.dk, title, pos: num(s.pos, 0, 36000, 0), t0: num(s.t0, 0, 9e15, 0), on: !!s.on }; if (m.following?.id === s.id) return m.follow({ ...m.following, ...p }); this.hint(`${who} is playing ${title}.`, 6); const f = m.follow({ ...p, bytes: null }); try { const b = await this.fetchFar({ id: s.id, dk: s.dk }, title); if (m.following?.id === s.id) m.follow({ ...m.following, blob: new Blob([b], { type: mimeOf(title, clip(s.mime, 40)) }) }); } catch (e) { if (m.following?.id === s.id) { m.stop(true, true); this.hint(e.message, 7); } } void f; }
    else if (m.following || m.on === 'radio' && this.visiting || m.on && this.dj !== 'me') m.stop(true, true);
  },
  // Keep in step: small slips are caught by playing a hair faster or slower, large ones by moving the needle.
  tick3() {
    if (this.time < (this.t3 || 0)) return; this.t3 = this.time + 1; const m = this.music; m.keepUp(this.net?.now?.() ?? Date.now());
    if (this.company && this.dj === 'me' && m.on === 'record' && m.running && this.lastMusic?.src === 'record') { const L = this.lastMusic, at = L.pos + (L.on ? (this.net.now() - L.t0) / 1000 : 0); if (Math.abs(at - m.el.currentTime) > .2) this.tellMusic(); }
    // the lamp, the candle, the fire and the window are the same for everyone in the room
    if (!this.company || this.dozing || !this.net?.live) { this.was3 = null; return; } const now = { lamp: !!this.room.lampOn, candle: !!this.room.snuffed, fire: !!this.set.fire, window: !!this.windowT }; if (!this.was3 || this.time < (this.quiet3 || 0)) { this.was3 = now; return; } for (const k in now) if (now[k] !== this.was3[k]) this.net.say({ t: 'do', k, v: now[k] }); this.was3 = now;
  },
  hearDo(m) { const v = !!m.v; if (m.k === 'lamp') { if (this.room.lampOn !== v) this.sound.play('click', { gain: .6 }); this.room.lampOn = v; } else if (m.k === 'candle') this.room.snuffed = v; else if (m.k === 'window') { if (!!this.windowT !== v) { this.windowT = v ? 1 : 0; this.sound.play('sash', { gain: .6 }); this.sound.air(this.windowT); } } else if (m.k === 'fire' && !!this.set.fire !== v) this.change('fire', v); if (this.was3) this.was3[m.k] = v; },
  tellRoom() { for (const [k, v] of [['lamp', this.room.lampOn], ['candle', this.room.snuffed], ['fire', this.set.fire], ['window', this.windowT]]) this.net.say({ t: 'do', k, v: !!v }); },
};
