// Movements for simulated players: each returns the pose at time s, for project() in human.mjs. Hand targets are in shoulder widths from the middle of the shoulders, y up.
import { project, rand } from './human.mjs';
import { PoseTracker } from '../js/pose.js';
import { read } from '../js/moves.js';
const SW = 0.35, U = 0.27, F = 0.25, mix = (a, b, k) => a + (b - a) * k, smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
// one arm reaching for (x, y), elbow out and down; `elbow` pushes the elbow itself to a height instead
export function arm(k, x, y, tall = 1) {
  const s = k === 'L' ? -1 : 1, X = x * SW - s * 0.175, Y = y * SW, d = Math.min(U + F - 0.005, Math.max(0.06, Math.hypot(X, Y))), dir = Math.atan2(X, -Y), c = Math.acos(Math.min(1, Math.max(-1, (U * U + d * d - F * F) / (2 * U * d)))), o = [dir + c, dir - c].sort((p, q) => s * Math.sin(q) - Math.cos(p) * -0.2 - (s * Math.sin(p) - Math.cos(q) * -0.2))[0];
  return { a: o, b: 0, hand: [(s * 0.175 + Math.sin(dir) * d) * tall, 0.5 * tall - Math.cos(dir) * d * tall] };
}
export const hands = (lx, ly, rx, ry, more = {}) => ({ arms: { L: arm('L', lx, ly), R: arm('R', rx, ry) }, ...more });
export const still = () => hands(-0.62, -1.35, 0.62, -1.35);
export const wait = () => hands(-0.35, -0.75, 0.35, -0.75); // hands loosely in front
// beat: time since the stroke began. A chop starts with the hands up and is down after `fast` seconds.
export const chop = (s, { top = 0.75, low = -0.95, fast = 0.2 } = {}) => { const y = mix(top, low, smooth(s / fast)); return hands(-0.18, y, 0.18, y); };
export const lift = (s, { top = 0.75, low = -0.95, slow = 0.3 } = {}) => { const y = mix(low, top, smooth(s / slow)); return hands(-0.18, y, 0.18, y); };
// a chop every `every` seconds: raise, hold, slam
export const chopping = (s, every = 1, o = {}) => { const q = s % every, up = Math.max(0.15, every - 0.45); return q < up ? lift(q, { ...o, slow: Math.min(0.35, up) }) : chop(q - up, o); };
export const raise = (s, { fast = 0.18, late = 0.03, top = 0.9 } = {}) => hands(-0.5, mix(-1, top, smooth(s / fast)), 0.5, mix(-1, top, smooth((s - late) / fast)));
export const drop = (s, { slow = 0.25, top = 0.9 } = {}) => { const y = mix(top, -1, smooth(s / slow)); return hands(-0.5, y, 0.5, y); };
export const one = (s, k = 'R') => { const y = mix(-1, 0.9, smooth(s / 0.18)); return k === 'R' ? hands(-0.5, -1, 0.5, y) : hands(-0.5, y, 0.5, -1); };
// chicken wings: elbow angle swings between hanging and level, hands tucked. deg: how high the elbow goes
export const wings = (l, r) => { const f = (k, q) => { const s = k === 'L' ? -1 : 1, a = s * mix(0.2, 1.5, q), ex = s * 0.175 + Math.sin(a) * U, ey = 0.5 - Math.cos(a) * U; return { a, b: 0, hand: [mix(ex, s * 0.1, 0.8), ey - 0.12] }; }; return { arms: { L: f('L', l), R: f('R', r) } }; };
export const flapping = (s, every = 0.7, amp = 1) => { const q = (s % every) / every, v = amp * (q < 0.55 ? smooth(q / 0.55) : 1 - smooth((q - 0.55) / 0.35)); return wings(v, v); };
export const climbing = (s, rate = 3, amp = 0.55) => { const v = Math.sin(s * Math.PI * rate) * amp; return hands(-0.2, -0.2 + v, 0.2, -0.2 - v); };
// arms swung over the shoulder: y goes round between `top` and `low`. phase 0..1: 0 = hand at the top. crawl: both arms, half a turn apart; oar: one side only, the other hand rests
const wheel = (k, q, top = 0.85, low = -0.95) => [(k === 'L' ? -1 : 1) * (0.55 + 0.25 * Math.abs(Math.sin(q * 6.2832))), (top + low) / 2 + ((top - low) / 2) * Math.cos(q * 6.2832)];
export const crawl = (s, every = 0.8, o = {}) => hands(...wheel('L', s / every, o.top, o.low), ...wheel('R', s / every + 0.5, o.top, o.low));
export const oar = (q, k = 'R', o = {}) => { const [x, y] = wheel(k, q, o.top, o.low); return k === 'R' ? hands(-0.5, -1, x, y) : hands(x, y, 0.5, -1); };
export const hug = () => hands(-0.25, -0.45, 0.25, -0.5);
export const carry = (y) => hands(-0.35, y, 0.35, y);
export const haul = (s, dir = 1, { fast = 0.28, back = 0.3, reach = 1.05 } = {}) => { const k = s < fast ? smooth(s / fast) : 1 - smooth((s - fast - 0.08) / back), x = dir * reach * k, y = mix(-0.4, -0.75, k); return hands(x - 0.2, y, x + 0.2, y, { lean: dir * 0.1 * k }); };
export const hauling = (s, dir = 1, every = 1) => haul(s % every, dir);
// one hand turning a crank in front of the chest, the other resting. turns: per second
export const crank = (s, turns = 1.5, r = 0.35, more = {}) => hands(-0.45, -0.7, 0.35 + r * Math.cos(s * 6.2832 * turns), -0.35 + r * Math.sin(s * 6.2832 * turns), more);
// n fingers held up in front of the shoulder. The camera reads them five times a second, sometimes misses the hand and sometimes is off by one
export const show = (n) => hands(-0.35, -0.85, 0.35, 0.05, { fingers: n });
export const shake = (s, v = 1) => hands(-0.6 + 0.25 * Math.sin(s * 17) * v, -0.2 + 0.4 * Math.sin(s * 13 + 1) * v, 0.6 + 0.25 * Math.sin(s * 15 + 2) * v, -0.2 + 0.4 * Math.sin(s * 14) * v, { x: 0.03 * Math.sin(s * 9) * v });
// running on the spot: bent arms pump, knees come up. rate: steps a second, amp: how big the movements are, legs: 0 for somebody who only swings the arms
export const running = (s, rate = 2.6, amp = 1, legs = 1) => { const k = Math.sin(s * Math.PI * rate), y = -0.5, h = 0.42 * amp; return hands(-0.5, y + h * k, 0.5, y - h * k, { step: [Math.max(0, k) * amp * legs, Math.max(0, -k) * amp * legs], up: 0.03 * amp * legs * Math.abs(Math.cos(s * Math.PI * rate)) }); };
export const freeze = (s0) => () => shake(s0);

// One, two or three people in front of one simulated camera, read the way the game reads them.
export const ROOMS = { laptop: {}, seated: { cam: { height: 1.15 }, body: { z: 1.25, seat: 0.45 }, apart: 0.36 }, far: { body: { z: 3 } }, child: { body: { tall: 0.68, z: 1.9 } }, slow: { fps: 12, lag: 0.12 }, noisy: { jitter: 0.006 } };
export class Room {
  constructor({ cam = {}, body = {}, fps = 24, lag = 0.07, jitter, apart = 0.42, seed = 1, players = 1, sizes = [1, 1, 1] } = {}) {
    Object.assign(this, { cam: { aspect: 4 / 3, ...cam }, body: { z: 2.3, ...body }, fps, lag, jitter, apart, players, sizes }); this.R = rand(seed); this.T = new PoseTracker(); this.T.count = players; this.t = 100; this.people = this.T.bodies;
    this.run(3, () => still()); this.T.calibrating = false; this.people.forEach((b) => { b.moves.take(); b.takeSwing(); b.takeJump(); });
  }
  see(poses) { this.t += 1 / this.fps; this.T.update(poses.slice(0, this.players).flatMap((m, i) => (m ? [project({ ...this.body, tall: (this.body.tall ?? 1) * this.sizes[i], ...m, x: (m.x ?? 0) + (i - (this.players - 1) / 2) * 2 * this.apart }, this.cam, this.R, this.jitter)] : [])), this.cam.aspect, this.t);
    if ((this.looked = (this.looked ?? 0) + 1) >= this.fps / 5) { this.looked = 0; poses.slice(0, this.players).forEach((m, i) => { if (m?.fingers == null || !this.people[i].present) return; const q = this.R.u(); if (q > 0.12) this.people[i].moves.tally(Math.min(5, Math.max(0, m.fingers + (q > 0.96 ? 1 : q > 0.92 ? -1 : 0))), this.t); }); } }
  // move(s, i): the pose of player i. watch(s, inputs) sees what the game would see, `lag` seconds late.
  run(sec, move, watch) { for (let n = 0, N = Math.round(sec * this.fps); n < N; n++) { const s = (n + 1) / this.fps; this.see(Array.from({ length: this.players }, (_, i) => move(s, i))); watch?.(s, this.people.map((b) => read(b, this.t + this.lag))); } return this; }
  count(sec, move, pick, i = 0) { const got = []; this.run(sec, move, (s, inp) => inp[i].ev.forEach((e) => pick(e) && got.push({ s, ...e }))); return got; }
}
