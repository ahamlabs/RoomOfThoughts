import test from 'node:test'; import assert from 'node:assert/strict'; import { route, along, length } from '../src/route.js';
const box = (x, z) => x > -3 && x < 3 && z > -3 && z < 3, B = [-10, 10, -10, 10];
test('goes straight when nothing is in the way', () => assert.deepEqual(route([-8, 8], [8, 8], box, B), [[-8, 8], [8, 8]]));
test('goes round, never through, and not far out of the way', () => { const p = route([-8, 0], [8, 0], box, B), l = length(p); assert.ok(p.length > 2); for (let d = 0; d <= l; d += .1) assert.ok(!box(...along(p, d)), 'inside at ' + d); assert.ok(l < 19.5, l); });
test('starts and ends where asked, even against a wall', () => { const p = route([-3, 0], [8, 1], box, B); assert.deepEqual(p[0], [-3, 0]); assert.deepEqual(p.at(-1), [8, 1]); });
