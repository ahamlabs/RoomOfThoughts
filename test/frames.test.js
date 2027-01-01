import test from 'node:test';
import assert from 'node:assert/strict';
import { hang, fade } from '../src/frames.js';

test('a picture goes to the frame its name says', () => {
  const m = hang(['3.PNG', '1.jpg', '01.webp', '12.jpeg', '13.jpg', '0.jpg', 'notes.txt', 'cat.png', '4.txt']);
  assert.deepEqual([...m].sort((a, b) => a[0] - b[0]), [[1, '1.jpg'], [3, '3.PNG'], [12, '12.jpeg']]);
});
test('one picture means one frame', () => assert.deepEqual([...hang(['7.jpg'])], [[7, '7.jpg']]));
test('pictures are faded: no pure black or white, and quieter colour', () => {
  const d = fade(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 255, 0, 0, 255, 255]), 2, 2);
  assert.ok(d[0] > 25 && d[4] < 235); assert.ok(d[8] - d[9] < 150 && d[8] > d[9]); assert.equal(d[3], 255);
});
