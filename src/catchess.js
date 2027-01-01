// What a cat thinks with when it plays chess. Stockfish runs beside the room as a program of its own (engine/).
// Where it cannot be loaded, a small brain of our own plays instead. No 3D here.
import { parse, fen, moves, move, over, inCheck, square } from './chess.js';

// Elo, and what it is like to meet. From 1320 up Stockfish has settings of its own for a rating. Below that it plays at 1320
// and makes careless moves; how many was found by playing the levels against each other (CARELESS).
export const LEVELS = { 200: 'Pushes whatever is nearest', 400: 'Likes the taste of pawns', 600: 'Knows how the horses go', 800: 'Pays attention, then does not', 1000: 'A friendly game', 1200: 'Has read the first chapter', 1600: 'Plays at the club on Thursdays', 1800: 'Remembers your mistakes', 2000: 'An expert, and says so', 2200: 'A master, in fur', 2800: 'World class', 3000: 'Beyond any human', 3200: 'Everything Stockfish has' };
export const RATINGS = Object.keys(LEVELS).map(Number), FIRST = 1000;
// rating, share of careless moves, and how often a careless move at least takes something
const CARELESS = [[150, 1, 0], [200, 1, 0], [400, 1, .2], [600, .7, .5], [800, .35, .5], [1000, .155, .5], [1200, .04, .5], [1320, 0, .5]];
const OLD = { kitten: 400, house: 1200, alley: 2200, grand: 3200 };                       // how games were saved before
export const rating = v => OLD[v] || (RATINGS.includes(+v) ? +v : FIRST);
// A cross cat plays up to 50 points above its rating, a fond one up to 50 below. The top level never wavers.
export const playsAt = (v, mood = 0) => { const e = rating(v); return e >= 3200 ? e : Math.round((e - Math.max(-1, Math.min(1, mood)) * 50) / 10) * 10; };
export function careless(e) { if (e >= 1320) return [0, 0]; const k = Math.max(1, CARELESS.findIndex(r => r[0] >= e)), a = CARELESS[k - 1], b = CARELESS[k], t = Math.max(0, Math.min(1, (e - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export const readMove = s => { const m = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(s || ''); return m ? { from: square(m[1]), to: square(m[2]), ...(m[3] ? { promo: m[3] } : {}) } : null; };
const legal = (g, m) => !!m && moves(g, m.from).some(q => q.to === m.to && (q.promo || '') === (m.promo || ''));

// ---- the small brain: material, a liking for the middle, and looking a few moves ahead ----
const WORTH = { p: 100, n: 310, b: 325, r: 500, q: 900, k: 0 }, LATE = Date.now;
function worth(g) { let v = 0; for (let i = 0; i < 64; i++) { const p = g.B[i]; if (!p) continue; const w = p < 'a', t = p.toLowerCase(), r = i >> 3, c = i & 7, mid = 7 - Math.abs(3.5 - r) - Math.abs(3.5 - c), up = w ? 6 - r : r - 1; v += (w ? 1 : -1) * (WORTH[t] + (t === 'p' ? up * up * 2.2 + mid * 2 : t === 'k' ? -mid * 4 : t === 'q' ? mid : mid * 6)); } return g.w ? v : -v; }
function look(g, deep, a, b, until, quiet) {
  if (quiet) { const v = worth(g); if (v >= b || deep <= -3) return v; a = Math.max(a, v); } let l = moves(g), best = quiet ? a : -1e6; if (!l.length) return inCheck(g) ? -1e5 - deep : 0; const gain = m => (g.B[m.to] ? WORTH[g.B[m.to].toLowerCase()] * 10 - WORTH[g.B[m.from].toLowerCase()] : 0) + (m.promo === 'q' ? 9000 : 0); if (quiet) l = l.filter(m => g.B[m.to] || m.promo === 'q'); l.sort((x, y) => gain(y) - gain(x));
  for (const m of l) { if (LATE() > until) break; const v = -look(move(g, m.from, m.to, m.promo), deep - 1, -b, -a, until, deep <= 1); if (v > best) best = v; if (v > a) a = v; if (a >= b) break; } return best;
}
export function small(f, ply = 2, ms = 1200, rnd = Math.random) { const g = parse(f), l = moves(g); if (!l.length) return null; const until = LATE() + ms; let best = null, top = -1e9; for (const m of l.map(m => [rnd(), m]).sort((x, y) => x[0] - y[0]).map(x => x[1])) { const v = -look(move(g, m.from, m.to, m.promo), ply - 1, -1e6, -top, until, ply <= 1); if (v > top) { top = v; best = m; } if (LATE() > until) break; } return { ...best, score: top }; }

export class Brain {
  constructor(url = 'engine/stockfish.js') { this.url = url; this.line = Promise.resolve(); }
  start() {
    return this.up ||= new Promise(ok => {
      let w; const no = () => { clearTimeout(t); try { w?.terminate(); } catch { } this.w = null; ok(false); }, t = setTimeout(no, 20000); try { w = new Worker(this.url); } catch { return no(); }
      w.onerror = e => { e.preventDefault?.(); if (this.w) { this.w = null; this.hear?.('gone'); } no(); }; w.onmessage = e => { const s = String(e.data); if (s === 'uciok') w.postMessage('isready'); else if (s === 'readyok' && !this.w) { clearTimeout(t); this.w = w; ok(true); } this.hear?.(s); }; w.postMessage('uci');
    });
  }
  // One question at a time. mood is -1 to 1.
  think(f, level, mood = 0) { return this.line = this.line.catch(() => { }).then(() => this.ask(f, playsAt(level, mood))); }
  async ask(f, e) {
    const g = parse(f), l = moves(g); if (!l.length) return null; let got = null;
    if (await this.start()) {
      const how = e >= 3200 ? ['setoption name UCI_LimitStrength value false'] : ['setoption name UCI_LimitStrength value true', `setoption name UCI_Elo value ${Math.max(1320, Math.min(3190, e))}`], go = e < 1320 ? 'depth 4' : `movetime ${e < 2500 ? 300 : e < 2900 ? 600 : e < 3200 ? 900 : 1200}`;
      got = await new Promise(ok => { let score = 0; const t = setTimeout(() => { this.w?.postMessage('stop'); setTimeout(() => ok(null), 700); }, 8000); this.hear = s => { const c = /score (cp|mate) (-?\d+)/.exec(s); if (c) score = c[1] === 'mate' ? Math.sign(+c[2] || -1) * 1e5 : +c[2]; if (s === 'gone') { clearTimeout(t); ok(null); } const b = /^bestmove (\S+)/.exec(s); if (b) { clearTimeout(t); ok({ ...readMove(b[1]), score, by: 'stockfish' }); } }; for (const s of [...how, `position fen ${f}`, `go ${go}`]) this.w.postMessage(s); }); this.hear = null; if (!got || !legal(g, got)) got = null;
    }
    const [q, cap] = careless(e); if (Math.random() < q) { const nice = l.filter(m => g.B[m.to]), from = nice.length && Math.random() < cap ? nice : l; return { ...from[Math.floor(Math.random() * from.length)], score: got?.score, by: 'whim' }; }
    return got || { ...small(f, e < 1100 ? 1 : e < 1900 ? 2 : 3), by: 'small' };
  }
}
