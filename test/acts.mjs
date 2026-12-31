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
  constructor({ cam = {}, body = {}, fps = 24, lag = 0.07, jitter, apart = 0.42, seed = 1, players = 1, sizes = [1, 1, 1], fine = false } = {}) {
    Object.assign(this, { cam: { aspect: 4 / 3, ...cam }, body: { z: 2.3, ...body }, fps, lag, jitter, apart, players, sizes }); this.R = rand(seed); this.T = new PoseTracker(); this.T.count = players; this.T.fine = fine; this.t = 100; this.people = this.T.bodies;
    this.run(3, () => still()); this.T.calibrating = false; this.people.forEach((b) => { b.moves.take(); b.takeSwing(); b.takeJump(); });
  }
  see(poses) { this.t += 1 / this.fps; this.T.update(poses.slice(0, this.players).flatMap((m, i) => (m ? [project({ ...this.body, tall: (this.body.tall ?? 1) * this.sizes[i], ...m, x: (m.x ?? 0) + (i - (this.players - 1) / 2) * 2 * this.apart }, this.cam, this.R, this.jitter)] : [])), this.cam.aspect, this.t);
    if ((this.looked = (this.looked ?? 0) + 1) >= this.fps / 5) { this.looked = 0; poses.slice(0, this.players).forEach((m, i) => { if (m?.fingers == null || !this.people[i].present) return; const q = this.R.u(); if (q > 0.12) this.people[i].moves.tally(Math.min(5, Math.max(0, m.fingers + (q > 0.96 ? 1 : q > 0.92 ? -1 : 0))), this.t); }); } }
  // move(s, i): the pose of player i. watch(s, inputs) sees what the game would see, `lag` seconds late.
  run(sec, move, watch) { for (let n = 0, N = Math.round(sec * this.fps); n < N; n++) { const s = (n + 1) / this.fps; this.see(Array.from({ length: this.players }, (_, i) => move(s, i))); watch?.(s, this.people.map((b) => read(b, this.t + this.lag))); } return this; }
  count(sec, move, pick, i = 0) { const got = []; this.run(sec, move, (s, inp) => inp[i].ev.forEach((e) => pick(e) && got.push({ s, ...e }))); return got; }
}

// ---- The sports games (PARTY[id].fine). Every movement takes the time since it began, winds up, strikes and recovers the way a person does.
// Options: hand: 'L' | 'R' (the one that strikes), amp: size of the swing (0.3 = a third), dur: seconds the strike itself takes. X.at(o) is the moment the hand is fastest (the contact).
// A key pose: { R: [x, y, forward, fx, fy], L: [...], yaw, x, down, lean }. x, y as in hands(); forward 0..1: the arm points at the camera; fx fy: the way the tool points (else the way of the forearm)
const jerk = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
const HOME = { L: [-0.35, -0.75], R: [0.35, -0.75], yaw: 0, x: 0, down: 0, lean: 0 };
const flip = (p) => ({ ...p, L: [-p.R[0], ...p.R.slice(1)].map((v, i) => (i === 3 ? -v : v)), R: [-p.L[0], ...p.L.slice(1)].map((v, i) => (i === 3 ? -v : v)), yaw: -(p.yaw ?? 0), x: -(p.x ?? 0), lean: -(p.lean ?? 0) });
// (the curve of a path is for the striking hand, or for both on one grip)
const blend = (a, b, k, bow) => { const n = (x = 0, y = 0) => x + (y - x) * k, h = (s) => { const p = a[s] ?? HOME[s], q = b[s] ?? HOME[s], held = s === 'R' || Math.hypot((a.L ?? HOME.L)[0] - (a.R ?? HOME.R)[0], (a.L ?? HOME.L)[1] - (a.R ?? HOME.R)[1]) < 0.45, w = held ? Math.sin(Math.PI * k) : 0; return [n(p[0], q[0]) + (bow?.[0] ?? 0) * w, n(p[1], q[1]) + (bow?.[1] ?? 0) * w, n(p[2], q[2]), ...(p[3] == null && q[3] == null ? [] : [n(p[3] ?? q[3], q[3] ?? p[3]), n(p[4] ?? q[4], q[4] ?? p[4])])]; }; return { L: h('L'), R: h('R'), yaw: n(a.yaw, b.yaw), x: n(a.x, b.x), down: n(a.down, b.down), lean: n(a.lean, b.lean) }; };
// an arm pointing more and more at the camera: on the picture it shortens to almost nothing and the hand comes nearer
function limb(k, [x, y, f = 0, fx, fy], tall) {
  const s = k === 'L' ? -1 : 1, a = arm(k, x, y, tall), sx = s * 0.175 * tall, sy = 0.5 * tall, ex = sx + Math.sin(a.a) * U * tall, ey = sy - Math.cos(a.a) * U * tall, q = Math.min(1, Math.max(0, f)), at = (p, to) => mix(p, to, q);
  return { a: a.a, b: 0, elbow: [at(ex, sx + (a.hand[0] - sx) * 0.3), at(ey, sy + (a.hand[1] - sy) * 0.3 - 0.05 * tall)], hand: [at(a.hand[0], sx + (a.hand[0] - sx) * 0.45), at(a.hand[1], sy + (a.hand[1] - sy) * 0.45)], ez: 0.02 + 0.24 * q, z: 0.06 + 0.45 * q, ...(fx == null ? {} : { point: [fx, fy] }) };
}
export const stance = ({ L = HOME.L, R = HOME.R, yaw = 0, x = 0, down = 0, lean = 0 }, tall = 1) => ({ arms: { L: limb('L', L, tall), R: limb('R', R, tall) }, yaw, x, down, lean });
// legs: [seconds to get there, key pose, bend of the hands' path]
function path(s, legs, hand = 'R') {
  let a = legs[0][1], t = 0, p = null;
  for (let i = 1; i < legs.length && !p; i++) { const [d, b, bow] = legs[i]; if (s < t + d) p = blend(a, b, jerk((s - t) / d), bow); t += d; a = b; }
  p ??= blend(a, a, 1); return stance(hand === 'L' ? flip(p) : p);
}
// ready, wind up, wait, strike, recover. amp shrinks the strike about its middle
function swing(windup, finish, { back = 0.45, hold = 0.1, dur = 0.22, bow, rest = 0.7, ready = HOME } = {}) {
  const f = (s, o = {}) => {
    const amp = o.amp ?? 1, d = o.dur ?? dur, mid = blend(windup, finish, 0.5), from = blend(mid, windup, amp), to = blend(mid, finish, amp);
    return path(s, [[0, ready], [back, from], [hold, from], [d, to, bow && [bow[0] * amp, bow[1] * amp]], [0.25, to], [rest, ready]], o.hand);
  };
  f.at = (o = {}) => back + hold + (o.dur ?? dur) / 2; f.from = windup; f.to = finish; return f;
}
export const forehand = swing({ R: [1.5, -0.45, 0, 0.7, 0.3], L: [-0.1, -0.35], yaw: 0.55, down: 0.05 }, { R: [-0.55, 0.45, 0, -0.6, 0.6], L: [-0.8, -0.2], yaw: -0.4 }, { bow: [0, -0.15] });
export const backhand = swing({ R: [-0.95, -0.55, 0, -0.9, 0.1], L: [-1.1, -0.6], yaw: -0.55, down: 0.05 }, { R: [0.95, 0.4, 0, 0.6, 0.6], L: [0.75, 0.35], yaw: 0.4 }); // two hands
export const backhandOne = swing({ R: [-0.85, -0.4, 0, -0.9, 0.2], L: [-0.95, -0.45], yaw: -0.55 }, { R: [1.45, 0.25, 0, 0.9, 0.3], L: [-0.8, -0.6], yaw: 0.3 });
export const slice = swing({ R: [-0.6, 0.45, 0, -0.5, 0.8], L: [-0.8, 0.2], yaw: -0.45 }, { R: [1.0, -0.65, 0, 0.9, -0.1], L: [-0.7, -0.4], yaw: 0.25 }, { dur: 0.26 });
export const volley = swing({ R: [0.85, 0.15, 0.2, 0.2, 1] }, { R: [0.35, -0.3, 0.5, 0.1, 1] }, { back: 0.25, dur: 0.16 });
export const dink = swing({ R: [0.75, -0.95, 0.2, 0.5, -0.8] }, { R: [0.15, -0.5, 0.45, 0.2, -0.3] }, { back: 0.3, dur: 0.3 });
export const smash = swing({ R: [0.75, 0.7, 0, 0.3, -0.6], L: [-0.25, 1.35], yaw: 0.45 }, { R: [-0.45, -0.95, 0, -0.5, -0.7], L: [-0.45, 0.65], yaw: -0.4, lean: -0.08 }, { back: 0.5, bow: [0.1, 0.65], dur: 0.24 });
// the other hand tosses the ball up, then the racket hand strikes it
const toss = { R: [0.85, 0.15, 0, 0.3, 0.9], L: [-0.4, 1.35], yaw: 0.45, down: 0.08 }, tucked = { ...toss, L: [-0.45, 0.35] }, after = { R: [-0.55, -0.95, 0, -0.6, -0.6], L: [-0.45, -0.1], yaw: -0.45, lean: -0.08 };
export const serve = (s, o = {}) => path(s, [[0, HOME], [0.35, { R: [0.5, -0.8], L: [-0.35, -0.9] }], [0.45, toss], [0.35, tucked], [o.dur ?? 0.24, after, [0.15, 1.3]], [0.25, after], [0.7, HOME]], o.hand);
serve.at = (o = {}) => 1.15 + (o.dur ?? 0.24) / 2; serve.toss = 0.45; // when the other hand starts up
export const batSwing = swing({ R: [0.85, 0.15, 0, 0.3, 1], L: [0.7, 0.05], yaw: 0.5 }, { R: [-0.85, -0.1, 0, -1, 0.2], L: [-1.0, -0.15], yaw: -0.6 }, { back: 0.5, dur: 0.2, bow: [0, -0.3], ready: { R: [0.75, 0.05, 0, 0.4, 0.9], L: [0.6, -0.05] } });
// begins the swing and stops it half way: not a swing
const cocked = { R: [0.85, 0.15, 0, 0.3, 1], L: [0.7, 0.05], yaw: 0.5 }, held = { R: [0.45, -0.1, 0, -0.3, 0.9], L: [0.3, -0.15], yaw: 0.2 };
export const checkedSwing = (s, o = {}) => path(s, [[0, cocked], [0.3, cocked], [0.2, held], [0.25, held], [0.4, cocked]], o.hand);
export const pitch = swing({ R: [1.05, 0.55], L: [-0.2, 0.0, 0.5], yaw: 0.8, down: 0.02 }, { R: [-0.45, -0.85, 0.2], L: [-0.4, -0.3, 0.3], yaw: -0.6, lean: -0.1, down: 0.1 }, { back: 0.6, dur: 0.24, bow: [0.25, 0.85] });
// đánh khăng: scoop the small stick out of its hole; toss it and hit; tap one end and hit it as it spins up
export const scoop = swing({ R: [0.1, -1.45, 0, 0, -1], L: [-0.1, -1.4], down: 0.22 }, { R: [0.15, 0.35, 0.2, 0.2, 1], L: [-0.05, 0.3], down: 0.02 }, { back: 0.55, dur: 0.24 });
const tossed = { R: [1.0, 0.2, 0, 0.4, 0.9], L: [-0.2, 0.55], yaw: 0.35 }, struck = { R: [-0.6, 0.1, 0, -1, 0.2], L: [-0.55, -0.6], yaw: -0.4 };
export const tossHit = (s, o = {}) => path(s, [[0, HOME], [0.35, { R: [0.8, -0.2], L: [-0.2, -0.75] }], [0.3, tossed], [0.1, tossed], [o.dur ?? 0.22, struck], [0.25, struck], [0.6, HOME]], o.hand);
tossHit.at = (o = {}) => 0.75 + (o.dur ?? 0.22) / 2;
const over = { R: [0.6, -0.55, 0.2, 0.3, 0.9], L: [-0.5, -0.9], down: 0.12 }, tapped = { R: [0.6, -1.1, 0.2, 0.2, -1], L: [-0.5, -0.9], down: 0.16 };
export const tapHit = (s, o = {}) => path(s, [[0, HOME], [0.4, over], [0.16, tapped], [0.16, over], [0.3, tossed], [o.dur ?? 0.22, struck], [0.25, struck], [0.6, HOME]], o.hand);
tapHit.tap = 0.4 + 0.08; tapHit.at = (o = {}) => 1.02 + (o.dur ?? 0.22) / 2;
// đấu kiếm: the four cuts, the thrust (the arm goes out towards the camera) and the guards (a blade held across the cut that is coming)
const CUTS = { down: [[0.45, 0.95, 0, 0.1, 1], [0.15, -1.05, 0.3, -0.2, -0.6]], up: [[0.3, -1.1, 0, -0.2, -1], [0.45, 0.85, 0.2, 0.2, 1]], left: [[1.35, 0.05, 0, 1, 0.3], [-0.65, -0.3, 0.2, -1, 0]], right: [[-0.6, 0.05, 0, -1, 0.3], [1.4, -0.3, 0.2, 1, 0]] };
export const cuts = Object.fromEntries(Object.entries(CUTS).map(([k, [a, b]]) => [k, swing({ R: a }, { R: b }, { back: 0.4, dur: 0.2, ready: { R: [0.45, -0.55, 0.2, 0, 1] } })]));
export const thrust = swing({ R: [0.6, -0.5, 0, 0, 1] }, { R: [0.45, 0.05, 1, 0, 1], yaw: -0.25, down: 0.08 }, { back: 0.3, dur: 0.2 });
// cut: which way the coming cut goes. The blade lies across it
export const guard = (s, cut = 'down', o = {}) => { const g = { down: [0.25, 0.3, 0.3, -1, 0.15], up: [0.25, -0.9, 0.3, -1, 0], left: [-0.35, -0.2, 0.3, 0, 1], right: [0.9, -0.2, 0.3, 0, 1] }[cut]; return path(s, [[0, { R: [0.45, -0.55, 0.2, 0, 1] }], [o.dur ?? 0.18, { R: g }]], o.hand); };
// bắt luân lưu: both hands to a ball at (x, y); a dive steps and leans after it
export const keeperReady = { L: [-0.95, -0.45, 0.2], R: [0.95, -0.45, 0.2], down: 0.1 };
export const reach = (s, x = 1, y = 0.3, { dur = 0.22 } = {}) => path(s, [[0, keeperReady], [dur, { L: [x - 0.25, y, 0.25], R: [x + 0.25, y, 0.25], x: x * 0.05, down: y < -0.6 ? 0.25 : 0.05 }]]);
export const dive = (s, dir = 1, { y = 0.2, dur = 0.4 } = {}) => path(s, [[0, keeperReady], [dur, { L: [dir * 1.25 - 0.15, y + 0.1, 0.2], R: [dir * 1.25 + 0.15, y, 0.2], x: dir * 0.45, lean: dir * 0.5, down: 0.12 }]]);
// ném còn: the hand circles beside the body, then lets go upwards and forwards
export const whirl = (s, { rate = 1.6, amp = 1, hand = 'R' } = {}) => { const a = s * rate * 6.2832, p = { R: [0.95 + 0.12 * amp * Math.sin(a), -0.4 + 0.45 * amp * Math.cos(a), 0.15 + 0.15 * Math.sin(a), Math.sin(a - 0.7), Math.cos(a - 0.7)], L: HOME.L }; return stance(hand === 'L' ? flip(p) : p); };
export const release = swing({ R: [1.15, -0.9, 0, 0.2, -1] }, { R: [0.3, 0.95, 0.35, -0.2, 1], lean: -0.04 }, { back: 0.35, dur: 0.22 });
