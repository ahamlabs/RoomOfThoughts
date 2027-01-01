// The rules of chess. Used by the room to show legal moves, and by the server to refuse any others. No 3D here.
// Squares run 0 to 63 from a8 to h1. White pieces are capitals.
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const name = s => 'abcdefgh'[s & 7] + (8 - (s >> 3)), square = n => 'abcdefgh'.indexOf(n[0]) + (8 - n[1]) * 8;
const white = p => p < 'a', LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; LINES.q = LINES.k = [...LINES.b, ...LINES.r]; const HOPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
export function parse(fen) { const [b, turn, castle, ep, half, full] = fen.split(' '), B = []; for (const c of b.replace(/\//g, '')) if (c > '0' && c < '9') for (let i = 0; i < +c; i++) B.push(''); else B.push(c); return { B, w: turn === 'w', castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : square(ep), half: +half, full: +full }; }
export function fen(g) { let s = ''; for (let r = 0; r < 8; r++) { let n = 0; for (let c = 0; c < 8; c++) { const p = g.B[r * 8 + c]; if (!p) n++; else { s += (n || '') + p; n = 0; } } s += (n || '') + (r < 7 ? '/' : ''); } return `${s} ${g.w ? 'w' : 'b'} ${g.castle || '-'} ${g.ep < 0 ? '-' : name(g.ep)} ${g.half} ${g.full}`; }
const at = (r, c) => (r < 0 || c < 0 || r > 7 || c > 7 ? -1 : r * 8 + c);
export function attacked(B, s, byWhite) {
  const r = s >> 3, c = s & 7, is = (q, t) => q >= 0 && B[q] && white(B[q]) === byWhite && t.includes(B[q].toLowerCase()), d = byWhite ? 1 : -1; if (is(at(r + d, c - 1), 'p') || is(at(r + d, c + 1), 'p') || HOPS.some(([y, x]) => is(at(r + y, c + x), 'n'))) return true;
  for (const [y, x] of LINES.q) for (let k = 1, q; (q = at(r + y * k, c + x * k)) >= 0; k++) if (B[q]) { if (is(q, (y && x ? 'bq' : 'rq') + (k === 1 ? 'k' : ''))) return true; break; } return false;
}
export const inCheck = g => attacked(g.B, g.B.indexOf(g.w ? 'K' : 'k'), !g.w);
function play(g, m) {
  const B = [...g.B], p = B[m.from], t = p.toLowerCase(), hit = B[m.to] || (t === 'p' && m.to === g.ep); B[m.to] = m.promo ? (g.w ? m.promo.toUpperCase() : m.promo) : p; B[m.from] = ''; if (t === 'p' && m.to === g.ep) B[m.to + (g.w ? 8 : -8)] = ''; if (t === 'k' && Math.abs(m.to - m.from) === 2) { const k = m.to > m.from; B[(m.from + m.to) / 2] = B[k ? m.to + 1 : m.to - 2]; B[k ? m.to + 1 : m.to - 2] = ''; }
  const lost = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' }; let castle = g.castle; for (const s of [m.from, m.to]) for (const c of lost[s] || '') castle = castle.replace(c, ''); return { B, w: !g.w, castle, ep: t === 'p' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1, half: t === 'p' || hit ? 0 : g.half + 1, full: g.full + (g.w ? 0 : 1) };
}
export function moves(g, only) {
  const out = [], { B, w } = g, add = (from, to) => { const last = w ? to < 8 : to > 55; if (B[from].toLowerCase() === 'p' && last) for (const promo of 'qrbn') out.push({ from, to, promo }); else out.push({ from, to }); };
  for (let s = 0; s < 64; s++) { const p = B[s]; if (!p || white(p) !== w || (only !== undefined && s !== only)) continue; const r = s >> 3, c = s & 7, t = p.toLowerCase(), foe = q => q >= 0 && B[q] && white(B[q]) !== w;
    if (t === 'p') { const d = w ? -1 : 1, a = at(r + d, c); if (a >= 0 && !B[a]) { add(s, a); const b = at(r + 2 * d, c); if (r === (w ? 6 : 1) && !B[b]) add(s, b); } for (const x of [-1, 1]) { const q = at(r + d, c + x); if (foe(q) || (q >= 0 && q === g.ep)) add(s, q); } }
    else if (t === 'n') { for (const [y, x] of HOPS) { const q = at(r + y, c + x); if (q >= 0 && (!B[q] || foe(q))) add(s, q); } }
    else { for (const [y, x] of LINES[t]) for (let k = 1, q; (q = at(r + y * k, c + x * k)) >= 0; k++) { if (!B[q] || foe(q)) add(s, q); if (B[q] || t === 'k') break; } if (t === 'k' && !attacked(B, s, !w)) for (const [f, d, n] of [[w ? 'K' : 'k', 1, 2], [w ? 'Q' : 'q', -1, 3]]) { if (!g.castle.includes(f)) continue; let ok = !attacked(B, s + d, !w); for (let i = 1; i <= n; i++) if (B[s + d * i]) ok = false; if (ok) add(s, s + 2 * d); } }
  }
  return out.filter(m => { const n = play(g, m); return !attacked(n.B, n.B.indexOf(w ? 'K' : 'k'), !w); });
}
// Play a move if it is legal. Gives the new position, or null.
export function move(g, from, to, promo) { const m = moves(g, from).find(q => q.to === to && (!q.promo || q.promo === (promo || 'q'))); return m ? play(g, m) : null; }
const bare = B => { const l = B.map((p, i) => [p.toLowerCase(), ((i >> 3) + i) & 1]).filter(([p]) => p && p !== 'k'); return !l.length || (l.length === 1 && 'bn'.includes(l[0][0])) || (l.every(([p]) => p === 'b') && new Set(l.map(x => x[1])).size === 1); };
export const key = f => f.split(' ').slice(0, 4).join(' ');
// past: every position so far, as fen
export function over(g, past = []) { if (!moves(g).length) return inCheck(g) ? 'mate' : 'stalemate'; if (bare(g.B)) return 'material'; if (g.half >= 100) return 'fifty'; const k = key(fen(g)); return past.filter(f => key(f) === k).length >= 3 ? 'repeat' : null; }
// A move as players write it: Nf3, exd5, O-O, e8=Q+
export function san(g, from, to, promo) { const p = g.B[from], n = move(g, from, to, promo); if (!n) return ''; const t = p.toUpperCase(), hit = g.B[to] || (t === 'P' && (from & 7) !== (to & 7)); let s; if (t === 'K' && Math.abs((from & 7) - (to & 7)) === 2) s = to > from ? 'O-O' : 'O-O-O'; else if (t === 'P') s = (hit ? 'abcdefgh'[from & 7] + 'x' : '') + name(to) + ((to >> 3) % 7 === 0 ? '=' + (promo || 'q').toUpperCase() : ''); else { const l = moves(g).filter(m => m.to === to && m.from !== from && g.B[m.from] === p); s = t + (l.length ? (l.every(m => (m.from & 7) !== (from & 7)) ? 'abcdefgh'[from & 7] : l.every(m => m.from >> 3 !== from >> 3) ? 8 - (from >> 3) : name(from)) : '') + (hit ? 'x' : '') + name(to); } return s + (inCheck(n) ? (moves(n).length ? '+' : '#') : ''); }
// The move that leads from one position to the next.
export function between(a, b) { const g = parse(a), k = key(b); for (const m of moves(g)) for (const pr of m.promo ? ['q', 'r', 'b', 'n'] : [undefined]) if (key(fen(play(g, { ...m, promo: pr }))) === k) return { from: m.from, to: m.to, promo: pr }; return null; }
