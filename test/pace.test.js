import test from 'node:test'; import assert from 'node:assert/strict'; import { Pace } from '../src/pace.js';
// a machine whose frame time depends on the picture size; vsync at hz
const run = (cost, fixed, sec, { hz = 60, s = 1 } = {}) => { const app = { set: { quality: 'auto' }, quality: 2, time: 0, simpler() { this.quality = 0; } }, p = new Pace(app, s); let changes = 0, t = 0; while (t < sec) { const need = fixed + cost * p.s * p.s, raw = Math.ceil(need * hz - 1e-6) / hz; app.time += raw; t += raw; if (p.watch(raw)) changes++; } return { s: p.s, changes, ms: (fixed + cost * p.s ** 2) * 1000, app }; };
test('a fast machine keeps the full picture', () => { const r = run(.006, .002, 60); assert.equal(r.s, 1); assert.equal(r.changes, 0); });
test('a slow one gives up sharpness until it is smooth, then settles', () => { const r = run(.024, .002, 60); assert.ok(r.ms < 17.5, r.ms); assert.ok(r.changes < 14, r.changes); });
test('a remembered small picture grows back when there is room', () => { const r = run(.007, .002, 90, { s: .6 }); assert.ok(r.s > .95, r.s); });
test('a screen held at 30 by the system is not made blurry for nothing', () => { const r = run(.004, .002, 60, { hz: 30 }); assert.ok(r.s > .9, r.s); });
test('a hopeless machine gets the plain look', () => { const r = run(.2, .05, 90); assert.equal(r.app.quality, 0); });
test('uneven frame times come out even, and time is not lost', () => { const p = new Pace({ set: {} }); let a = 0, b = 0, big = 0, was = 1 / 60; for (let i = 0; i < 1200; i++) { const raw = 1 / 60 + (i % 3 - 1) * .003; a += raw; const e = p.even(raw); b += e; if (i > 100) big = Math.max(big, Math.abs(e - was)); was = e; } assert.ok(Math.abs(a - b) < .03, a - b); assert.ok(big < .0012, big); });
