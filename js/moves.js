// Whole-body moves for the party games, read from one player's smoothed landmarks. No DOM: runs in Node for tests.
// Units are the player's own shoulder width (SW), measured from the middle of the shoulders: x to the screen's right, y UP.
// Every event carries `t`, the moment the camera saw it, never the moment we heard about it.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;

// Tuning knobs. Real rooms and real people differ: change them here.
export const MOVE = {
  low: -0.25, high: 0.3, spread: 0.8, // both hands from below `low` to above `high`, the second at most `spread` seconds after the first (the event carries the later hand's time, so a slow one only costs time)
  chopArm: 0.12, chopFall: 0.32, chopSpeed: 1.8, // hands raised this high (above the shoulders), then falling this far, this fast
  flapSpeed: 1.0, flapRange: 0.3, flapEach: 0.2, // slowest wing beat, the smallest elbow travel that still counts, and how much of it each of the two must have shown when both beat together
  climbBand: 0.45, climbFloor: 0.28, // how far one hand must be above the other
  haul: 0.42, haulTime: 0.7, both: 0.2, // hands dragged this far sideways within this time, and neither of them less than `both`
  over: 0.12, round: 0.5, roundSpeed: 1.3, // an arm swung over the shoulder: the hand has been this high (above the shoulders), then sinks this far, this fast
  arm: 1.9, // how much further a hand rises and sinks than its elbow
  alone: 1.5, // one hand that waves alone counts at most this much as running, in SW/s: a slow trot, so that somebody with a child or a phone on the other arm still gets on, but slower than with both
  lost: 1, // seconds without a trace of a hand, its elbow or the edge it left by, until nothing is said about it any more
};

// A value that swings up and falls back: fires once each time it drops through the lower line after passing the upper one.
class Beat {
  constructor(o) { this.o = o; this.reset(); }
  reset() { const { lo = -0.77, hi = -0.1 } = this.o; Object.assign(this, { lo, hi, was: null, t: 0, armed: null, last: -9 }); }
  get lines() { const r = Math.max(this.o.range, this.hi - this.lo); return [this.lo + r * 0.65, this.lo + r * 0.35]; }
  next(v, t) {
    const was = this.was, dt = t - this.t; this.was = v; this.t = t; if (was === null || dt <= 0 || dt > 0.4) return (this.armed = null);
    // the lines follow the player: big flappers and small flappers both land in the middle of their own range
    this.hi = Math.max(v, this.hi - 0.12 * dt); this.lo = Math.min(v, this.lo + 0.08 * dt); if (this.hi - this.lo < this.o.range) this.hi = this.lo + this.o.range;
    const [up, down] = this.lines; if (v > up) { this.armed = t; return null; }
    if (v > down || was <= down || this.armed === null) return null;
    const speed = (was - v) / dt, fresh = t - this.armed < 0.7, at = t - dt * clamp((down - v) / Math.max(1e-6, was - v), 0, 1); this.armed = null;
    if (!fresh || speed < this.o.speed || at - this.last < this.o.gap) return null; this.last = at; return { t: at, power: clamp((speed - this.o.speed) / 6, 0, 1) };
  }
}

// How far somebody has moved for sure: as far as the last three pictures all say, or two of them if the camera is so slow that three take half a second, in which a runner is back in the old pose
const agree = (d, dt) => (d.length < 3 ? 0 : [...d].sort((a, b) => a - b)[dt > 0.11 ? 1 : 0]);

export class Moves {
  constructor() { const o = { range: MOVE.flapRange, speed: MOVE.flapSpeed, gap: 0.2 }; this.beats = { L: new Beat(o), R: new Beat(o), B: new Beat(o) }; this.reset(); }
  reset() {
    const hand = () => ({ x: 0, y: -1.4, seen: false, on: -9, at: -9, up: 0 });
    this.hand = { L: hand(), R: hand() }; this.elbow = { L: -0.77, R: -0.77 }; this.ev = []; this.t = null; this.pace = 0;
    this.hy = null; this.hold = null; this.hx = 0; this.up = false; this.hug = false; this.energy = 0; this.speed = 0; this.swing = { L: null, R: null }; this.drift = 0; this.ref = null; this.sway = 0; this.sign = null; this.fingers = null; this.looks = [];
    this.chopping = { armed: null, was: null, peak: 0, line: MOVE.chopArm, last: -9 }; this.raising = { low: false, L: null, R: null, one: 0 }; this.climb = { side: 0, band: MOVE.climbBand, last: -9, top: 0, trail: [] }; this.over = { L: { armed: null, was: null, peak: 0, line: MOVE.over, last: -9 }, R: { armed: null, was: null, peak: 0, line: MOVE.over, last: -9 } }; this.load = null; this.still = 0; this.pts = null; this.devs = []; this.legs = null; this.legsAt = -9; this.stray = 0; this.feet = null; this.feetRef = null; this.feetDevs = []; this.rest = []; this.known = []; this.flaps = [];
    Object.values(this.beats).forEach((b) => b.reset());
  }
  take() { const e = this.ev; this.ev = []; return e; }
  // Remember this pose: `drift` then says how far the furthest visible joint of the arms has moved away from it, in SW, and `stray` the same for the knees and feet.
  mark() { this.ref = this.feetRef = null; this.drift = this.stray = 0; this.devs = []; this.feetDevs = []; this.marking = true; }

  // One look at the fingers of the raised hand, about five a second. One look in twenty or so is off by a finger, so a number counts once two of the last three looks agree
  tally(n, t) { this.looks = [...this.looks.filter((q) => t - q.t < 0.9), { n, t }].slice(-3); if (this.looks.filter((q) => q.n === n).length > 1) this.fingers = { n, t }; else if (this.fingers && this.looks.some((q) => q.n === this.fingers.n)) this.fingers.t = t; }
  // p: smoothed landmarks {x, y (down), v}; w: shoulder width
  feed(p, w, t) {
    const sx = (p[11].x + p[12].x) / 2, sy = (p[11].y + p[12].y) / 2, dt = this.t === null ? 0 : t - this.t, gap = this.t === null || dt > 0.6; if (gap) { this.climb.trail = []; this.load = null; this.chopping.was = this.over.L.was = this.over.R.was = null; this.raising.low = false; }
    this.t = t; this.pace = dt; const at = (i) => ({ x: (p[i].x - sx) / w, y: (sy - p[i].y) / w }), under = (sy - 1) / w - 0.1, was = this.was; this.was = { L: { ...this.hand.L }, R: { ...this.hand.R } };
    for (const [k, s, e, h] of [['L', 11, 13, 15], ['R', 12, 14, 16]]) {
      const H = this.hand[k], E = at(e), y = E.y - at(s).y, arm = p[e].v > 0.35, edge = p[h].y > 1 ? 1 : p[h].y < 0 ? -1 : 0; H.arm = arm || p[e].y > 1; if (arm) this.elbow[k] = y; else if (H.arm) this.elbow[k] = Math.min(this.elbow[k], under);
      H.seen = p[h].v > 0.25; if (H.seen) Object.assign(H, at(h), { on: t, up: null }); if (arm) { H.up ??= H.y - y * MOVE.arm; if (!H.seen) H.y = H.up + y * MOVE.arm; } // out of sight, a hand rises and sinks with its elbow, from its last place on. Guessing a new place would make it jump, and a jump looks like a pull or a slam
      if (!H.seen && edge) { H.y = edge > 0 ? Math.min(H.y, under, MOVE.low - 0.1) : Math.max(H.y, sy / w); if (t - H.on < 1) H.x = at(h).x; } // the edge it left by is certain: hands in the lap are down, also when the elbows are out of the picture with them. Where along the edge is the model's guess, good enough to finish a pull with
      if (H.seen || arm || edge) H.at = t;
    }
    const known = (this.known = ['L', 'R'].filter((k) => t - this.hand[k].at < MOVE.lost)), mean = (c) => known.reduce((a, k) => a + this.hand[k][c], 0) / known.length;
    this.hy = known.length ? mean('y') : null; if (this.hy !== null) this.hold = this.hold === null || gap ? this.hy : mix(this.hold, this.hy, 1 - Math.exp(-dt / 0.09));
    this.hx = known.length ? mean('x') : 0;
    if (dt > 0 && !gap) { this.kick(p, w, t, dt); this.motion(p, w, t, dt, was); this.chop(t, dt); this.circle(t, dt); this.raise(t); this.wings(t); this.pull(t, dt); this.drag(t, dt); } else this.pts = this.feet = null;
  }

  // How fast the knees and feet go, like `energy` for the arms. null when the camera does not see them, as with a laptop on a table.
  kick(p, w, t, dt) {
    const now = new Map([25, 26, 27, 28].filter((i) => p[i].v > 0.5).map((i) => [i, { x: p[i].x, y: p[i].y }])), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / w; let sum = 0, n = 0;
    if (this.feet) for (const [i, q] of now) { const o = this.feet.get(i), v = o ? far(q, o) / dt : 99; if (v < 16) { sum += v; n++; } } this.feet = now;
    if (n) { this.legs = mix(this.legs ?? 0, sum / n, 0.45); this.legsAt = t; } else if (t - this.legsAt > 0.5) this.legs = null;
    if (this.marking) this.feetRef = now; else if (this.feetRef) { let d = 0; for (const [i, q] of now) { const o = this.feetRef.get(i); if (o) d = Math.max(d, far(q, o)); else this.feetRef.set(i, q); } this.feetDevs = [...this.feetDevs, d].slice(-3); this.stray = agree(this.feetDevs, dt); }
  }
  motion(p, w, t, dt, was) {
    const ids = [11, 12, 13, 14, 15, 16], now = new Map(ids.filter((i) => p[i].v > 0.45).map((i) => [i, { x: p[i].x, y: p[i].y }])), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / w; let sum = 0, n = 0; // measured in SW only after subtracting: `w` follows the player slowly, and a place in the picture divided by it would creep, most of all on the right
    if (this.pts) for (const [i, q] of now) { const o = this.pts.get(i); if (!o) continue; const v = far(q, o) / dt; if (v > 16) continue; sum += v * (i > 14 ? 1.5 : 1); n += i > 14 ? 1.5 : 1; } // nothing human moves that fast: the model jumped
    if (n) this.energy = mix(this.energy, sum / n, 0.45); this.pts = now;
    const v = (k) => (was && this.hand[k].seen ? Math.hypot(this.hand[k].x - was[k].x, this.hand[k].y - was[k].y) / dt : 0); this.speed = mix(this.speed, Math.max(v('L'), v('R')), 0.5);
    for (const [k, e] of [['L', 13], ['R', 14]]) { const h = this.hand[k], q = was?.[k]; if (h.seen !== q?.seen || (!h.seen && t - h.on < 0.5)) continue; const u = Math.min(16, Math.hypot(h.seen ? h.x - q.x : 0, h.y - q.y) / dt); this.swing[k] = h.seen || p[e].v > 0.35 ? mix(this.swing[k] ?? u, u, 0.45) : null; } // how fast each hand goes, seen from the shoulders. One that comes and goes at the edge of the picture keeps its speed for half a second, one that stays away is judged by its elbow. null: nobody can say
    this.sway = mix(this.sway, clamp((p[12].y - p[11].y) / w, -1, 1), 0.3);
    if (this.marking) { this.ref = now; this.marking = false; } // several frames in a row must agree before anyone is said to have moved
    if (this.ref) { let d = 0; for (const [i, q] of now) { const o = this.ref.get(i); if (o) d = Math.max(d, far(q, o)); else this.ref.set(i, q); } this.devs.push(d); if (this.devs.length > 3) this.devs.shift(); this.drift = agree(this.devs, dt); }
    const { L, R } = this.hand, vis = ['L', 'R'].filter((k) => this.hand[k].seen), level = vis.length < 2 || Math.abs(L.y - R.y) < 0.4, mid = vis.length > 0 && vis.every((k) => { const h = this.hand[k]; return h.y < 0.2 && h.y > -1.25 && Math.abs(h.x) < 0.95; }); // folded arms hide one hand behind the other: whichever is seen speaks for both
    const w0 = this.rest.filter((q) => t - q.t < 0.26), calm = vis.every((k) => w0.every((q) => Math.hypot(q[k].x - this.hand[k].x, q[k].y - this.hand[k].y) < 0.32)); this.rest = [...w0, { t, L: { x: L.x, y: L.y }, R: { x: R.x, y: R.y } }]; // compared with where they were, because the speed of a still hand is all camera noise
    this.still = mid && level && calm ? this.still + dt : 0; this.hug = this.still > 0.15;
  }
  // both hands up, then slammed down together. The average of the two says how far and how fast, but one hand alone can move an average: scratching the top of the head is no slam
  chop(t, dt) {
    const c = this.chopping, v = this.hy, was = c.was; c.was = v; if (v === null) { if (c.armed !== null && t - c.armed > 1) c.armed = null; return; } if (was === null) return;
    if (v > c.line) { if (this.known.length > 1 && Math.min(this.hand.L.y, this.hand.R.y) > 0) { c.armed = t; c.peak = Math.max(c.peak, v); } return; } if (c.armed === null) return;
    const down = c.line - MOVE.chopFall; if (v > down || Math.max(this.hand.L.y, this.hand.R.y) > c.line) { if (t - c.armed > 0.8) { c.armed = null; c.peak = 0; } return; }
    const speed = (was - v) / dt, at = t - dt * clamp((down - v) / Math.max(1e-6, was - v), 0, 1), swift = (c.line - down) / Math.max(0.02, at - c.armed), ok = Math.max(speed, swift) > MOVE.chopSpeed && at - c.last > 0.2;
    if (ok) { c.last = at; c.line = clamp(mix(c.line, c.peak * 0.55, 0.35), 0.12, 0.34); this.ev.push({ k: 'chop', t: at, power: clamp((Math.max(speed, swift) - MOVE.chopSpeed) / 7, 0, 1) }); } c.armed = null; c.peak = 0; // tired arms lift less: the line comes down to meet them
  }
  // one arm swung over the shoulder and down, as in front crawl or with a paddle. Each arm for itself: `hand` says which one has just pulled
  circle(t, dt) {
    for (const k of ['L', 'R']) {
      const c = this.over[k], v = this.hand[k].y, was = c.was; c.was = v; if (was === null) continue;
      if (v > c.line) { c.armed = t; c.peak = Math.max(c.peak, v); continue; } const down = c.line - MOVE.round; if (c.armed === null || v > down) { if (c.armed !== null && t - c.armed > 0.9) c.armed = null; continue; }
      const at = t - dt * clamp((down - v) / Math.max(1e-6, was - v), 0, 1), speed = Math.max((was - v) / dt, MOVE.round / Math.max(0.02, at - c.armed)); if (speed > MOVE.roundSpeed && at - c.last > 0.2) { c.last = at; c.line = clamp(mix(c.line, c.peak * 0.4, 0.35), -0.05, 0.3); this.ev.push({ k: 'circle', hand: k, t: at, power: clamp((speed - MOVE.roundSpeed) / 7, 0, 1) }); } c.armed = null; c.peak = 0; // tired arms go less high: the line comes down to meet them
    }
  }
  raise(t) {
    const r = this.raising, { L, R } = this.hand, hi = MOVE.high, lo = MOVE.low; if (L.y < lo && R.y < lo) { r.low = true; r.L = r.R = null; r.one = 0; this.up = false; }
    for (const k of ['L', 'R']) { const h = this.hand[k]; if (h.y > hi) r[k] ??= this.cross(k, hi, t); else if (h.y < hi - 0.15) r[k] = null; }
    const both = r.L !== null && r.R !== null; if (both && r.low) { const at = Math.max(r.L, r.R); r.low = false; if (Math.abs(r.L - r.R) < MOVE.spread) this.ev.push({ k: 'raise', t: at }); } this.up = both;
    const one = (r.L !== null) !== (r.R !== null); r.one = one ? r.one + 1 : 0; if (r.one === 4 && r.low) this.ev.push({ k: 'one', t, hand: r.L !== null ? 'L' : 'R' });
  }
  cross(k, line, t) { const a = this.was?.[k].y ?? line, b = this.hand[k].y, d = b - a, dt = Math.min(0.1, t - (this.lastT ?? t)); return d > 1e-4 && a < line ? t - dt * clamp((b - line) / d, 0, 1) : t; }
  wings(t) {
    const { L, R } = this.elbow; this.flaps = [...this.flaps.filter((q) => t - q.t < 0.65), { t, L, R }]; const both = ['L', 'R'].every((k) => { const q = this.flaps.map((x) => x[k]); return !this.hand[k].arm || Math.max(...q) - Math.min(...q) > MOVE.flapEach; }); // one arm alone moves the average too; an elbow nobody can see is not asked
    for (const [arm, v] of [['L', L], ['R', R], ['B', (L + R) / 2]]) { const e = this.beats[arm].next(v, t); if (e && (arm !== 'B' || both)) this.ev.push({ k: 'flap', arm, ...e }); } this.lastT = t;
  }
  // hand over hand: the difference between the hands changes sign, so bobbing up and down cancels out
  pull(t) {
    const c = this.climb, d = this.hand.L.y - this.hand.R.y; c.trail.push({ t, l: this.hand.L.y, r: this.hand.R.y }); while (c.trail.length && t - c.trail[0].t > 0.65) c.trail.shift(); c.top = Math.max(c.top, Math.abs(d));
    const s = d > c.band ? 1 : d < -c.band ? -1 : 0; if (!s || s === c.side) return; const span = (k) => { const q = c.trail.map((x) => x[k]); return Math.max(...q) - Math.min(...q); }, first = !c.side, moved = span('l') > 0.25 && span('r') > 0.25; if (!first && !moved) return; // waving one hand past the other is not climbing
    c.side = s; if (!first) c.band = clamp(mix(c.band, c.top * 0.5, 0.3), MOVE.climbFloor, 0.6); c.top = 0; if (!first && t - c.last > 0.12) { c.last = t; this.ev.push({ k: 'climb', t, hand: s > 0 ? 'R' : 'L' }); } // the hand now low has just pulled
  }
  // both hands together in front, then dragged out to one side
  drag(t) {
    const { L, R } = this.hand, x = this.hx, near = Math.abs(L.x - R.x) < 1.25; if (this.hy === null || [L, R].some((h) => h.seen && h.y > 0.45)) { this.load = null; return; }
    if (Math.abs(x) < 0.26 && near) { this.load = { x, t, L: L.x, R: R.x }; return; } const q = this.load; if (!q) return; if (t - q.t > MOVE.haulTime) { this.load = null; return; }
    const d = x - q.x, s = Math.sign(d); if (Math.abs(d) > MOVE.haul && this.known.every((k) => (this.hand[k].x - q[k]) * s > MOVE.both)) { this.ev.push({ k: 'haul', t, dir: s, power: clamp((Math.abs(d) / Math.max(0.04, t - q.t) - 1) / 6, 0, 1) }); this.load = null; }
  }
}

// The hands of a player in the sports games (`fine` in read() and idle()), made from plain numbers: for computer players, keys() and tests. A camera makes the same thing (stroke.js).
// Each hand: { x, y } in SW from the middle of the shoulders, y up; optionally vx, vy (SW/s), line: { x, y } the way the tool points, extend 0..1. coil -1..1: shoulders turned; x: body stepped aside, SW
export function fineOf({ L = { x: -0.5, y: -0.8 }, R = { x: 0.5, y: -0.8 }, coil = 0, x = 0 } = {}) {
  const H = { L, R };
  return { at: (h, ahead = 0) => ({ x: H[h].x + (H[h].vx ?? 0) * ahead, y: H[h].y + (H[h].vy ?? 0) * ahead }), line: (h) => H[h].line ?? { x: h === 'L' ? -0.35 : 0.35, y: 0.94 }, extend: (h) => H[h].extend ?? 0, coil, x };
}
// A `stroke` event from plain numbers, the same shape the camera sends (see stroke.js). age: seconds since it really happened
export const strokeOf = (o) => ({ k: 'stroke', hand: 'R', two: false, t: 0, age: 0, x: 0.5, y: 0, dx: -1, dy: 0, speed: 10, arc: 1.5, side: 'fore', from: { x: 1.2, y: 0 }, ...o });
const RESTING = fineOf();

// What a party game receives for each player, whatever drives it: a camera, keys, or a computer hero.
export const idle = () => ({ live: true, arms: null, hy: -0.8, hx: 0, hand: { L: { x: -0.4, y: -0.8 }, R: { x: 0.4, y: -0.8 } }, elbow: { L: -0.7, R: -0.7 }, up: false, hug: false, energy: 0, run: 0, drift: 0, stray: 0, sway: 0, crouch: 0, sign: null, count: null, fine: RESTING, ev: [] });
// now: seconds on the camera's clock; each event's `age` is how long ago it really happened. Moves left over from a pause are forgotten, and somebody who walks out stops moving at once: after two pictures without them, however slow the camera is
export function read(body, now, late = 0) {
  const m = body.moves, ev = m.take().filter((e) => now - e.t < 0.6).map((e) => ({ ...e, age: clamp(now - e.t + late, 0, 0.4) })), s = body.takeSwing(); body.takeJump(); if (s && now - s.t < 0.6) ev.push({ k: 'swing', ...s, kind: s.kind, age: clamp(now - s.t + late, 0, 0.4) });
  const on = body.present && now - (m.lastT ?? -9) < clamp(m.pace * 2.5, 0.35, 0.6), two = [m.swing.L, m.swing.R], arms = Math.min(1.6 * m.energy, two.includes(null) ? Infinity : Math.max(MOVE.alone, 1.15 * Math.min(...two))), slow = 1 + 3.4 * clamp(m.pace - 0.042, 0, 0.16), run = slow * (m.legs === null ? arms : Math.max(arms, m.legs, 0.6 * (arms + m.legs))); // slow: with few pictures a second a hand is caught at fewer places of its swing and seems to go less far, and three people cost the camera twice the time of one; measured from 24 to 5.5 a second. run: how hard somebody runs on the spot, arms and legs together. Either is enough, because many cameras do not see the legs; the factor makes the arms alone count like the feet at the same pace. Beyond a trot the quieter hand sets the limit, or waving one hand would be faster than running
  if (body.fine) body.reach.now = now + late;
  return { fine: body.fine ? body.reach.view : RESTING, live: body.present, arms: body.present ? body.arms : null, hy: m.hold, hx: m.hx, hand: m.hand, elbow: m.elbow, up: m.up, hug: m.hug, energy: on ? m.energy : 0, run: on ? run : 0, drift: m.drift, stray: m.stray, sway: m.sway, crouch: body.crouch, sign: m.sign && now - m.sign.t < 0.7 ? m.sign.s : null, count: m.fingers && now - m.fingers.t < 0.9 ? m.fingers.n : null, mark: () => m.mark(), ev };
}
