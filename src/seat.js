// Sitting down and getting up, for each chair in the room: walk round, take hold of the back and draw it out, step in front, turn, lower yourself, and pull it in. Mixed into the walker.
import * as THREE from 'three';
import { FLOOR, EYE, ARM, CHESS, HALL } from './place.js';
import { route, along, length } from './route.js';
import { rod, grasp, facing } from './hands.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t);
// at: where your hips end up. yaw: which way you face. eye: how high your eyes are, sitting. out: how far the chair is drawn back. grip: where its back is held.
export const SEATS = {
  desk: { x: 0, z: 6.5, yaw: 0, eye: 12.9, h: 48, out: 2.3, step: 2.1, side: 3.4, chair: a => a.room.chair, home: 6.6, rail: [1.1, 9.0, 2.05] },
  arm: { x: ARM.x, z: ARM.z - .8, yaw: 0, eye: 11.4, h: 40, out: 0, step: 4.5, side: 5.2, pitch: -.12, rest: [2.95, -2.1, -2.0] },
  chessW: { x: CHESS.x, z: CHESS.z + 4.75, yaw: 0, eye: 12.6, h: 48, out: 1.75, step: 1.55, side: 3.6, chair: a => a.table.chairs[1], home: 4.7, rail: [1.2, 8.72, 1.4], base: CHESS.z },
  chessB: { x: CHESS.x, z: CHESS.z - 4.75, yaw: Math.PI, eye: 12.6, h: 48, out: 1.75, step: 1.55, side: 3.6, chair: a => a.table.chairs[-1], home: -4.7, rail: [-1.2, 8.72, -1.4], base: CHESS.z },
};
export const seating = {
  // You are somewhere else all of a sudden: whatever was moving you stops, and the chair goes back.
  cut() { this.trip = (this.trip || 0) + 1; const S = SEATS[this.seat], c = S?.chair?.(this.app); if (c) c.position.z = S.home; this.seat = null; this.sit01 = 0; this.bow = 0; },
  // Walk there round whatever is in the way, looking where you go, and end facing yaw.
  async travel(x, z, yaw, pitch = -.12, { speed = 13, stop = 0 } = {}) {
    const a = this.app, B = this.bounds(), p = route([this.pos.x, this.pos.z], [x, z], (u, v) => this.hits(u, v), B), l = length(p) - stop; if (l < .05) return this.glide(this.pos.x, this.pos.z, yaw, pitch, .3); const sec = Math.max(.45, l / speed + .35), p0 = this.pitch; let was = 0; const me = this.trip; this.v.set(0, 0, 0); this.down.clear();
    await a.tween(sec, k => { if (this.trip !== me) return; const d = l * k, q = along(p, d), f = along(p, Math.min(l, d + 1.6)), left = l - d, dx = f[0] - q[0], dz = f[1] - q[1]; let want = yaw; if (l > 4.5 && left > .8 && Math.hypot(dx, dz) > .2) { const go = Math.atan2(-dx, -dz), m = Math.min(1, Math.max(0, (left - .8) / 2.6)) * Math.min(1, (l - 4.5) / 4); want = yaw + wrap(go - yaw) * m; } const turn = wrap(want - this.yaw); this.yaw += turn * Math.min(1, .05 + k * .16 + (left < 1.4 ? .12 : 0)); this.pitch = p0 + (pitch - p0) * ease(Math.min(1, k * 1.6)); this.pos.x = q[0]; this.pos.z = q[1]; const n = Math.floor((this.stride += (d - was) / 7.4)); if (n !== this.lastStep) { this.lastStep = n; if (d > .5) this.step(); } was = d; });
    this.yaw = wrap(this.yaw); if (Math.abs(wrap(yaw - this.yaw)) > .02) await this.glide(this.pos.x, this.pos.z, yaw, pitch, .15 + Math.abs(wrap(yaw - this.yaw)) * .28);
  },
  bounds() { return [-HALL.x + 1.8, HALL.x - 1.8, -12.2, HALL.back - 1.9]; },
  taken(name) { const S = SEATS[name]; for (const f of this.app.folk?.values() || []) if (f.at[4] > .3 && Math.hypot(f.at[0] - S.x, f.at[1] - S.z) < 2.6) return f; return null; },
  // The hand that draws a chair: laid over the top rail, and it goes where the chair goes.
  async hold(S, chair) { const R = this.app.rit; R.makeHands(); const h = R.free(); if (!h || R.busy || R.smoking) return null; const s = Math.cos(S.yaw), m = h.side, G = R.G.rail ||= grasp(rod(V(-1, 1.02, .22), V(1, 1.02, .22), .16), { from: [.1, .3, .2], to: V(.25, .85, .36) }), at = up => R.grips(chair, [S.rail[0] * m * 1, S.rail[1] + up, S.rail[2]], [0, -.42, -s], [0, -1, .35 * s], [0, 1.02, .22], m); R.busy = true; await R.go(h, at(.7), .38, 'ready', .1); await R.go(h, at(0), .16, G, 0); return h; },
  // A hand on the arm of the chair, to let yourself down on or push up from.
  async brace(S, sec = .4) { const R = this.app.rit; if (!S.rest) return null; R.makeHands(); const h = R.free(); if (!h || R.busy || R.smoking) return null; const m = h.side, q = facing([-.1 * m, -.12, -1], [-.12 * m, -1, .1]), at = V(S.x + S.rest[0] * m, S.rest[1] + .2, S.z + S.rest[2]).sub(V(0, .9, 0).applyQuaternion(q)); R.busy = true; await R.go(h, () => ({ p: at.clone(), q: q.clone() }), sec, 'open', .1); return h; },
  async let(h) { if (!h) return; const R = this.app.rit; R.busy = false; await R.away(h, .4); },
  // Slide a chair along its own line, from where it is.
  async haul(S, chair, to, sec, body) { const z0 = chair.position.z, b0 = this.pos.z; this.app.sound.play('wood', { gain: .28, rate: .6 }); await this.app.tween(sec, k => { chair.position.z = z0 + (to - z0) * k; if (body) this.pos.z = b0 + (to - z0) * k; }); },

  async take(name) {
    const a = this.app, S = SEATS[name], s = Math.cos(S.yaw) > 0 ? 1 : -1, chair = S.chair?.(a), other = this.taken(name); if (this.moving || this.seat) return false; if (other) { a.hint(`${other.name} is sitting there.`, 4); return false; } this.moving = true; this.unlock(); this.down.clear(); a.sound.play('settle', { gain: .2 }); this.leanT.set(0, 0, 0);
    const side = Math.abs(this.pos.x - S.x) < .3 ? 1 : Math.sign(this.pos.x - S.x), base = S.base ?? 0, inFront = S.z - s * S.step;
    if (chair) {
      // behind the chair, a little to the side, hand on its back
      const back = S.base === undefined ? S.home + S.rail[2] + 3.1 : S.base + S.home + S.rail[2] + s * 3.1, sd = S.x + side * .5; if (!this.hits(sd, back)) { await this.travel(sd, back, S.yaw + side * .06 * s, -.98); const h = await this.hold(S, chair); await Promise.all([this.haul(S, chair, S.home + s * S.out, .55), this.glide(sd, Math.max(-12, Math.min(HALL.back - 1.9, back + s * S.out * .8)), S.yaw + side * .06 * s, -1.0, .55)]); this.let(h); } else await this.haul(S, chair, S.home + s * S.out, .5);
      const wide = S.x + side * S.side * s * s; await this.line([[wide, S.z + s * 2.2], [wide, S.z - s * .6], [S.x + side * 1.2, inFront + s * .35], [S.x, inFront + s * .55]], S.yaw, .85);
    } else { await this.travel(S.x + side * S.side, S.z - s * 3.6, S.yaw + side * 1.75, -.62); await this.line([[S.x + side * 2.4, S.z - s * (S.step + .2)], [S.x, S.z - s * S.step]], S.yaw, .95, -.8); }
    const arm = this.brace(S, .55); if (S.rest) await a.pause(.2);
    // Down: the weight goes forward over the feet first, then back and down.
    const seatZ = chair ? S.z + s * S.out : S.z, z0 = this.pos.z, p0 = this.pitch, y0 = this.yaw, dy = wrap(S.yaw - y0); this.seat = name; this.seatEye = S.eye; await a.tween(chair ? 1.0 : 1.25, k => { this.sit01 = ease(Math.max(0, (k - .12) / .88)); this.bow = Math.sin(Math.min(1, k * 1.15) * Math.PI) * (chair ? .8 : 1.1); this.pos.z = z0 + (seatZ - z0) * ease(Math.max(0, (k - .1) / .9)); this.pos.x += (S.x - this.pos.x) * k; this.yaw = y0 + dy * k; this.pitch = p0 + ((S.pitch ?? -.3) - p0) * k - .28 * Math.sin(k * Math.PI); }); this.bow = 0; this.sit01 = 1; if (S.rest) arm.then(h => this.let(h)); a.sound.play('settle', { gain: chair ? .5 : .85, rate: chair ? 1 : .7 }); void base;
    if (chair) await this.haul(S, chair, S.home, .55, true); this.pos.x = S.x; this.pos.z = S.z; this.moving = false; return true;
  },
  async line(pts, yaw, sec, low = -.3) { const p = [[this.pos.x, this.pos.z], ...pts], l = length(p), y0 = this.yaw, dy = wrap(yaw - y0), p0 = this.pitch; this.step(); const me = this.trip; await this.app.tween(sec, k => { if (this.trip !== me) return; [this.pos.x, this.pos.z] = along(p, l * k); this.yaw = y0 + dy * ease(Math.max(0, k * 1.25 - .25)); this.pitch = p0 + (low - p0) * k; this.stride += .012; }); this.step(); },
  // Up again: chair back, weight forward, stand, step clear, and the chair goes home.
  async rise(quick) {
    const name = this.seat, S = SEATS[name], a = this.app; if (!S || this.moving) return; this.moving = true; this.down.clear(); const s = Math.cos(S.yaw) > 0 ? 1 : -1, chair = S.chair?.(a); if (chair) await this.haul(S, chair, S.home + s * S.out, quick ? .3 : .45, true); const arm = await this.brace(S, .35); const z0 = this.pos.z, z1 = S.z - s * (S.step - .4), p0 = this.pitch; await a.tween(chair ? .85 : 1.05, k => { this.sit01 = 1 - ease(Math.max(0, (k - .18) / .82)); this.bow = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 1.0; this.pos.z = z0 + (z1 - z0) * k; this.pitch = p0 - .2 * Math.sin(k * Math.PI); }); this.bow = 0; this.sit01 = 0; this.seat = null; this.let(arm); a.sound.play('settle', { gain: .35, rate: 1.2 }); const free = d => !this.hits(S.x + d * S.side, S.z - s * .4), side = free(1) ? 1 : -1;
    if (chair) { await this.line([[S.x + side * 1.4, z1 + s * .2], [S.x + side * S.side, S.z - s * .4], [S.x + side * (S.side + .15), S.z + s * 1.6]], S.yaw - side * s * .5, .8); this.haul(S, chair, S.home, .7); } else await this.line([[S.x, S.z - s * (S.step + .4)]], S.yaw, .35);
    this.moving = false;
  },
  // Chairs others are using move with them.
  chairs() { const a = this.app; if (!a.table?.chairs || !a.folk) return; for (const n of ['chessW', 'chessB', 'desk']) { const S = SEATS[n], c = S.chair(a), s = Math.cos(S.yaw) > 0 ? 1 : -1; if (!c || this.seat === n || (this.moving && !this.on)) continue; for (const f of a.folk.values()) if (Math.abs(f.at[0] - S.x) < 1.2 && f.at[4] > .04 && Math.abs(f.at[1] - S.z) < 3.2) { c.position.z = S.home + s * Math.max(0, Math.min(S.out, (f.at[1] - S.z) * s)); c.userData.lent = true; } else if (c.userData.lent && !(Math.abs(f.at[0] - S.x) < 2 && Math.abs(f.at[1] - S.z) < 4)) { c.position.z += (S.home - c.position.z) * .08; if (Math.abs(S.home - c.position.z) < .01) c.userData.lent = false; } if (!a.folk.size && c.userData.lent) { c.position.z = S.home; c.userData.lent = false; } } },
};
void FLOOR; void EYE;
