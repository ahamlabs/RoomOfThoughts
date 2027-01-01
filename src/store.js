// Everything on the desk is kept in this browser (IndexedDB), with memory as a fallback.
export const DEFAULTS = {
  machine: 'harrow', paper: 'white', size: 'a4', ink: 'black', face: 'machine', pitch: 'pica', vintage: true, spacing: 3, lm: 7, rm: 5,
  correction: 'tape', auto: true, pace: 9, weight: .5, faults: false, ribbonLife: 6000, wear: 0, dirt: 0,
  light: 'midnight', lampLevel: 1, flicker: true, rain: true, thunder: true, fire: false, dust: true, desk: 'walnut', lampStyle: 'green', view: 'city', blotter: true, stack: 24,
  things: { coffee: true, pen: true, clock: true, candle: false, ash: true }, lampAt: null, wall: 'olive', curtain: 'wine',
  drink: 'coffee', cup: null, cupAt: null, rings: [], musicVol: .55, music: { on: true, source: 'radio', station: 'jazz', record: null },
  machineVol: .8, roomVol: .5, scape: 'rain', mode: 'free', grain: true, glow: true, skin: 'own', quality: 'auto', sharp: .9, fps: false, hints: true, cats: 2, catsDesk: true, catBowl: .5, catBox: 0, name: '', catNames: {}, catAway: {}, board: null, banter: true, me: null, looks: null,
  fields: { title: '', author: '', to: '', toAddress: '', from: '', fromAddress: '' },
};
const open = () => new Promise((ok, no) => { const r = indexedDB.open('typewriter', 2); r.onupgradeneeded = () => { for (const n of ['desk', 'files']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }; r.onblocked = () => no(new Error('blocked')); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); });
let db = null; export let durable = true;
export async function load() {
  try { db = await open(); return await new Promise((ok, no) => { const q = db.transaction('desk').objectStore('desk').get('state'); q.onsuccess = () => ok(q.result || null); q.onerror = () => no(q.error); }); }
  catch { durable = false; return null; }
}
export function save(state) {
  if (!db) return Promise.resolve(false);
  return new Promise(ok => { try { const t = db.transaction('desk', 'readwrite'); t.objectStore('desk').put(state, 'state'); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch { ok(false); } });
}
// Imported books and records, kept whole and apart from the desk's own state.
const run = (mode, f) => new Promise((ok, no) => { if (!db) return no(new Error('This browser is not letting the desk keep files.')); const t = db.transaction('files', mode), q = f(t.objectStore('files')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error?.name === 'QuotaExceededError' ? new Error('There is no room left in this browser for that file.') : t.error || new Error('The file could not be kept.')); });
export const files = { get: id => run('readonly', s => s.get(id)).catch(() => null), put: (id, blob) => run('readwrite', s => s.put(blob, id)), del: id => run('readwrite', s => s.delete(id)).catch(() => { }) };
