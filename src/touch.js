// The solid things your hands and arms must go round, and how to get past them.
import * as THREE from 'three';
import { FLOOR, HALL, WZ, ARM, SHELF, HEARTH, CATS, CHESS, MIRROR } from './place.js';

// Each is [x0, x1, y0, y1, z0, z1].
const F = FLOOR, BOXES = [
  [-6.3, 6.3, -1.0, 0, -3.3, 3.3], [-6.1, 6.1, F, -1, 2.75, 3.05], [-6.1, -5.7, F, -.4, -2.8, 2.8], [5.7, 6.1, F, -.4, -2.8, 2.8],                              // the desk
  [-1.8, 1.5, 0, 1.85, -1.1, .1], [-1.55, 1.3, 0, .82, .1, 1.72], [3.2, 5.4, 0, 1.3, -2.8, -1.4], [-3.95, -2.3, 0, .16, -.5, 2.5],                              // the typewriter, the radio, the paper
  [ARM.x - 3.5, ARM.x + 3.5, F, -2.15, ARM.z - 2.9, ARM.z + 3.6], [ARM.x - 3, ARM.x + 3, F, 2.1, ARM.z + 2.3, ARM.z + 4],                                       // the armchair
  [SHELF.x - 2.8, 16.9, F, 13.6, WZ - 1, WZ + .85], [HEARTH.x - 4.7, HEARTH.x + 4.7, F, 5.2, WZ - 1, WZ + 2.2],
  [HALL.x - 1.2, HALL.x + 1, F, 13.6, -9.4, 1.9], [-HALL.x - 1, 1.2 - HALL.x, F, 13.6, 11.2, 22.4], [CATS.shelf.x - 1.3, HALL.x + 1, F, -1.4, CATS.shelf.z - 1.9, CATS.shelf.z + 1.9], [-HALL.x - 1, MIRROR.x + .1, F, 10, MIRROR.z - 4.6, MIRROR.z + 4.6],
  [CHESS.x - 2.8, CHESS.x + 2.8, F + 6.3, F + 6.95, CHESS.z - 2.8, CHESS.z + 2.8], [CHESS.x - .5, CHESS.x + .5, F, F + 6.3, CHESS.z - .5, CHESS.z + .5],
  [-HALL.x, HALL.x, F - 2, F, -15, 41], [-HALL.x - 3, -HALL.x, F, 21, -15, 41], [HALL.x, HALL.x + 3, F, 21, -15, 41], [-HALL.x, 5, F, 21, HALL.back, HALL.back + 3], [13, HALL.x, F, 21, HALL.back, HALL.back + 3], [-HALL.x, -5.2, F, 21, -17, WZ], [3, HALL.x, F, 21, -17, WZ], [-5.2, 3, F, -2.2, -17, WZ],
];
// How far a ball at p has gone into the nearest thing, and nothing if it is clear. grown: how thick the ball is.
export function deep(p, r = 0, near = BOXES) { let d = 0; for (const b of near) { const x = Math.min(p.x - b[0], b[1] - p.x) + r, y = Math.min(p.y - b[2], b[3] - p.y) + r, z = Math.min(p.z - b[4], b[5] - p.z) + r; if (x > 0 && y > 0 && z > 0) d = Math.max(d, Math.min(x, y, z)); } return d; }
// Things worth asking about from here
export const movers = []; // boxes for whoever is about, filled each frame by the cats
export const around = (p, far = 8) => [...BOXES, ...movers].filter(b => p.x > b[0] - far && p.x < b[1] + far && p.y > b[2] - far && p.y < b[3] + far && p.z > b[4] - far && p.z < b[5] + far);
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = [[0, 1.55, .12], [0, .8, .1], [0, 0, 0], [0, -.9, 0]];
// How high a reach must arch so the hand passes over what lies between, leaving the two ends as they are.
export function rise(a, b, arc = 0) {
  const near = around(a.p, 9), at = (k, up) => { let w = 0; Q.copy(a.q).slerp(b.q, k); for (const s of S) { P.set(...s).applyQuaternion(Q); P.x += a.p.x + (b.p.x - a.p.x) * k; P.y += a.p.y + (b.p.y - a.p.y) * k + up; P.z += a.p.z + (b.p.z - a.p.z) * k; w = Math.max(w, deep(P, .12, near)); } return w; };
  let up = arc; const clear = h => { for (let i = 3; i <= 13; i++) { const k = i / 16, e = Math.max(at(0, 0), at(1, 0)); if (at(k, Math.sin(k * Math.PI) * h) > e + .02) return false; } return true; }; while (up < 3.2 && !clear(up)) up += .2; return up < 3.2 ? up : arc;
}
