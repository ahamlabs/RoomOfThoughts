import test from 'node:test';
import assert from 'node:assert/strict';
import { START, parse, fen, moves, move, over, square } from '../src/chess.js';
const count = (g, d) => (d ? moves(g).reduce((n, m) => n + count(move(g, m.from, m.to, m.promo), d - 1), 0) : 1), sq = square;
test('counts of legal positions match the known ones', () => {
  assert.equal(count(parse(START), 3), 8902);
  assert.equal(count(parse('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 3), 97862);
  assert.equal(count(parse('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 4), 43238);
  assert.equal(count(parse('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), 3), 9467);
});
test('illegal moves are refused and mate is seen', () => {
  let g = parse(START); assert.equal(move(g, sq('e2'), sq('e5')), null); assert.equal(fen(g), START);
  for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) g = move(g, sq(m.slice(0, 2)), sq(m.slice(2))); assert.equal(over(g), 'mate');
  assert.equal(over(parse('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'stalemate'); assert.equal(over(parse('7k/8/6K1/8/8/8/8/8 b - - 0 1')), 'material');
});
test('writes moves the way players do', async () => { const { san, between, move, parse, fen, square, START } = await import('../src/chess.js'); let g = parse(START); const go = (a, b, p) => { const s = san(g, square(a), square(b), p), n = move(g, square(a), square(b), p), m = between(fen(g), fen(n)); assert.deepEqual([m.from, m.to], [square(a), square(b)]); g = n; return s; }; assert.deepEqual([go('e2', 'e4'), go('d7', 'd5'), go('e4', 'd5'), go('d8', 'd5'), go('b1', 'c3'), go('d5', 'e5')], ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qe5+']); g = parse('4k3/P7/8/8/8/8/8/R3K2R w KQ - 0 1'); assert.equal(san(g, square('e1'), square('g1')), 'O-O'); assert.equal(san(g, square('a7'), square('a8'), 'n'), 'a8=N'); assert.equal(san(g, square('a7'), square('a8'), 'q'), 'a8=Q+'); });
