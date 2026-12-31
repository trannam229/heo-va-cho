// Turns raw pose landmarks into game controls. No DOM, no camera: runs in Node for tests.
// Coordinates are mirrored (selfie view) and x is scaled by the aspect ratio, so 1 unit = image height.

import { Moves } from './moves.js';
import { Reach } from './stroke.js';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const USED = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

const TWIN = Array.from({ length: 33 }, (_, i) => (i === 0 ? 0 : i < 7 ? (i < 4 ? i + 3 : i - 3) : i % 2 ? i + 1 : i - 1)); // the same point on the other side of the body

export class OneEuro {
  constructor(min = 1.6, beta = 10) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  next(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const a = (fc) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    this.dx = mix(this.dx, (v - this.x) / dt, a(1.5));
    return (this.x = mix(this.x, v, a(this.min + this.beta * Math.abs(this.dx))));
  }
}

// Calibration knobs, in shoulder widths. Real bodies and cameras differ: tune here.
export const TUNE = {
  steerShift: 0.85, steerRoll: 1.5, deadzone: 0.07,
  duckOn: 0.4, duckOff: 0.24, duckFull: 0.8,
  jumpRise: 0.26, jumpSpeed: 1.5, jumpGap: 0.6,
  stride: 1.2, // how far to the side of the shoulders a knee or a foot can be
  settle: 0.8, // seconds to learn a player's stance again after they come back into view
};

// Racket swings from one hand, in shoulder widths relative to the shoulders, so walking around is not a swing.
// A camera sees a smash as the hand dropping from above, a lift as it rising, a drive as it crossing sideways.
export const SWING = { on: 5, sure: 6.5, travel: 0.8, rest: 0.22, elbow: 1.8 }; // speed that starts one, speed and distance that prove it, pause after it, how much further a hand moves than its elbow
class Swing {
  constructor(hand) { this.hand = hand; this.sign = hand === 'L' ? -1 : 1; this.reset(); }
  reset() { this.was = null; this.from = null; this.peak = 0; this.fired = null; }
  next(p, w, t) {
    const [s, e, h] = this.hand === 'L' ? [11, 13, 15] : [12, 14, 16], own = p[h].v > 0.25, i = own ? h : e, k = (own ? 1 : SWING.elbow) / w;
    if (!own && p[e].v < 0.4) return this.reset(), null; // a fast hand blurs or leaves the picture: its elbow tells the same story
    const now = { t, own, x: (p[i].x - p[s].x) * k, y: (p[i].y - p[s].y) * k }, was = this.was; this.was = now;
    if (!was || was.own !== own || t <= was.t || t - was.t > 0.3) { this.from = null; return null; }
    const dx = now.x - was.x, dy = now.y - was.y, v = Math.hypot(dx, dy) / (t - was.t);
    if (v < SWING.on) { this.from = null; return null; }
    if (!this.from || dx * (was.x - this.from.x) + dy * (was.y - this.from.y) < 0) { this.from = was; this.peak = 0; } // turned back: a new stroke
    this.peak = Math.max(this.peak, v); const X = now.x - this.from.x, Y = now.y - this.from.y, d = Math.hypot(X, Y); if (d < SWING.travel || this.peak < SWING.sure) return null;
    const f = this.fired; if (f && t - f.t < 0.6 && (t - f.t < SWING.rest || f.from === this.from) && X * f.X + Y * f.Y > 0) return null; // still the same stroke
    this.fired = { t, X, Y, from: this.from };
    return { t, hand: this.hand, kind: Y > 0.5 * d ? 'down' : Y < -0.5 * d ? 'up' : 'side', aim: clamp((X / d) * 1.5 + this.sign * 0.3, -1, 1), power: clamp((this.peak - SWING.on) / 10, 0, 1) }; // arms cut across the body, so straight ahead leans a little to the other side
  }
}

export class Body {
  constructor() { this.strokes = [new Swing('L'), new Swing('R')]; this.moves = new Moves(); this.reach = new Reach(); this.fine = false; this.reset(); } // fine: a sports game is on, hands are also tracked raw (stroke.js)

  reset() {
    this.present = false; this.lastSeen = -1e9; this.lm = null; this.f = null; this.base = null;
    this.steer = 0; this.crouch = 0; this.duck = false; this.pose = null; this.handsUp = false;
    this.jumpQueued = false; this.lastJump = -1e9; this.prevY = null; this.vy = 0; this.x = 0; this.motion = 0; this.settleTo = 0; this.tight = false; this.low = false; this.size = 0;
    this.arms = { L: { a: -0.4, b: 0 }, R: { a: 0.4, b: 0 } }; this.swing = null; this.strokes.forEach((s) => s.reset()); this.moves.reset(); this.reach.reset();
  }

  takeSwing() { const s = this.swing; this.swing = null; return s; }
  takeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }

  // raw: 33 landmarks already mirrored and aspect-scaled. t in seconds.
  feed(raw, t, calibrating) {
    const fresh = !this.f || t - this.lastSeen > 1;
    if (fresh) { this.f = {}; this.prevY = null; this.vy = 0; this.motion = 0; this.jumpQueued = false; this.base = null; this.settleTo = t + TUNE.settle; this.swing = null; this.strokes.forEach((s) => s.reset()); this.moves.reset(); this.reach.reset(); } // back from out of view: maybe standing somewhere else
    calibrating ||= t < this.settleTo;
    const dt = fresh ? 1 / 30 : clamp(t - this.lastSeen, 1 / 120, 0.2);
    this.lastSeen = t; this.present = true;
    const was = fresh ? null : this.lm, p = (this.lm = {});
    if (raw[11].x > raw[12].x) raw = raw.map((_, i) => raw[TWIN[i]]); // players face the screen. In a blurred picture, or when they look aside, the model may take them for somebody seen from behind and call everything left right
    if (was && this.base) { // the model sometimes calls the left hand right for a while: when both hands trade places in one frame, trade them back
      const far = (a, b) => Math.hypot(raw[a].x - was[b].x, raw[a].y - was[b].y) / this.base.w; if ([15, 16].every((i) => raw[i].visibility > 0.4 && was[i].v > 0.4) && far(15, 15) > 0.7 && far(16, 16) > 0.7 && far(15, 16) < 0.35 && far(16, 15) < 0.35) { raw = raw.slice(); [raw[15], raw[16]] = [raw[16], raw[15]]; if (raw[19] && raw[20]) [raw[19], raw[20]] = [raw[20], raw[19]]; }
    }
    if (this.fine) { this.reach.feed(raw, t, this.base?.w ?? Math.max(0.03, Math.hypot(raw[12].x - raw[11].x, raw[12].y - raw[11].y)), this.base?.x ?? (raw[11].x + raw[12].x) / 2); this.moves.ev.push(...this.reach.take()); } // raw, so that nothing lags: the smoothing below is for steering and poses
    const mid = (raw[11].x + raw[12].x) / 2, wide = TUNE.stride * (this.base?.w ?? Math.hypot(raw[11].x - raw[12].x, raw[11].y - raw[12].y));
    for (const i of USED) {
      const f = (this.f[i] ??= [new OneEuro(), new OneEuro()]), own = i < 25 || Math.abs(raw[i].x - mid) < wide; // side by side, the model sometimes takes a neighbour's leg for one that is covered
      p[i] = { x: f[0].next(raw[i].x, dt), y: f[1].next(raw[i].y, dt), v: own ? raw[i].visibility ?? 1 : 0 }; if (!own) delete this.f[i]; // and gliding back from there would look like a kick
    }
    const [L, R] = [p[11], p[12]];
    const sx = (L.x + R.x) / 2, sy = (L.y + R.y) / 2;
    const w = Math.max(0.03, Math.hypot(R.x - L.x, R.y - L.y));
    this.x = sx;
    // how much the player is moving, in shoulder widths per second (for the freeze game)
    const seen = [0, 11, 12, 13, 14, 15, 16].filter((i) => p[i].v > 0.4); // hands outside the picture are guesses, and guesses wobble
    if (was && seen.length) this.motion = mix(this.motion, seen.reduce((m, i) => m + Math.hypot(p[i].x - was[i].x, p[i].y - was[i].y), 0) / seen.length / dt / w, 0.4);
    const B = (this.base ??= { x: sx, y: sy, w, roll: (R.y - L.y) / w });
    this.low = 1 - B.y < 0.5 * B.w; // so close that the picture ends above the belly: elbows and hands are under it
    // Shoulder tilt against the usual shoulder width, so turning sideways does not read as leaning, and against the
    // player's own resting tilt, because hardly anyone stands level.
    const tilt = (R.y - L.y) / Math.max(w, B.w);
    const hits = this.strokes.map((s) => s.next(p, B.w, t)).filter(Boolean).sort((a, b) => b.power - a.power); if (hits[0] && t > this.settleTo) this.swing = hits[0]; // the harder hand holds the racket

    this.moves.feed(p, B.w, t);

    // arms, as angles in the body plane: 0 = hanging down, +90deg = pointing to screen right
    for (const [k, s, e, h] of [['L', 11, 13, 15], ['R', 12, 14, 16]]) {
      const a = Math.atan2(p[e].x - p[s].x, p[e].y - p[s].y);
      const b = Math.atan2(p[h].x - p[e].x, p[h].y - p[e].y);
      this.arms[k] = { a, b };
    }
    // a hand outside the picture is judged by its elbow instead
    const above = (h, k) => (p[h].v > 0.25 ? p[h].y < p[0].y - 0.15 * B.w : p[h - 2].v > 0.4 && Math.abs(this.arms[k].a) > 2.3);
    const upL = above(15, 'L'), upR = above(16, 'R');
    const side = (h, s, k) => (p[h].v > 0.25 ? Math.abs(p[h].y - sy) < 0.65 * B.w && (p[h].x - sx) * s > 1.15 * B.w : p[h - 2].v > 0.4 && Math.abs(this.arms[k].a * s - Math.PI / 2) < 0.4);
    const wasUp = this.handsUp;
    this.handsUp = upL && upR;

    // vertical: + = lower than standing
    const drop = (sy - B.y) / B.w;
    const vy = this.prevY === null ? 0 : (sy - this.prevY) / dt / B.w;
    this.prevY = sy; this.vy = mix(this.vy, vy, 0.6);
    this.duck = drop > (this.duck ? TUNE.duckOff : TUNE.duckOn);
    this.crouch = clamp((drop - 0.12) / (TUNE.duckFull - 0.12), 0, 1);

    const hop = drop < -TUNE.jumpRise && this.vy < -TUNE.jumpSpeed;
    const reach = this.handsUp && !wasUp;            // raising both hands also jumps: works while seated
    if (!calibrating && (hop || reach) && t - this.lastJump > TUNE.jumpGap) { this.jumpQueued = true; this.lastJump = t; }

    // one raised arm lifts its shoulder: trust the tilt less, the more the arms differ
    // (measured from the shoulder line, so leaning with both arms spread still steers)
    const line = Math.atan2(R.y - L.y, Math.max(0.01, R.x - L.x)), reachUp = (k) => clamp((Math.abs(this.arms[k].a + line) - 0.9) / 0.9, 0, 1), odd = Math.abs(reachUp('L') - reachUp('R'));
    let s = TUNE.steerShift * (sx - B.x) / B.w + TUNE.steerRoll * (tilt - B.roll) * (1 - 0.8 * odd);
    s = Math.sign(s) * Math.max(0, Math.abs(s) - TUNE.deadzone);
    this.steer = t < this.settleTo ? 0 : clamp(s, -1, 1);

    this.pose = this.handsUp ? 'up' : side(15, -1, 'L') && side(16, 1, 'R') ? 'wide' : upL !== upR ? 'one' : this.duck ? 'tuck' : null;

    // Baseline: fast while calibrating, then a slow drift that forgives people shuffling around.
    const calm = !this.handsUp && Math.abs(this.vy) < 0.8;
    const k = (r) => 1 - Math.exp(-r * dt);
    if (calibrating) { if (calm) { const q = k(3); B.x = mix(B.x, sx, q); B.y = mix(B.y, sy, q); B.w = mix(B.w, w, q); if (!odd) B.roll = mix(B.roll, tilt, q); } }
    else if (calm) { B.x = mix(B.x, sx, k(Math.abs(this.steer) < 0.25 ? 0.03 : 0.006)); // standing aside on purpose must not become the new middle
      if (!odd && Math.abs(this.steer) < 0.25) B.roll = mix(B.roll, tilt, k(0.02)); B.y = mix(B.y, sy, k(this.duck ? 0.04 : 0.25)); if (!this.duck) B.w = mix(B.w, w, k(0.1)); }
  }
}

export class PoseTracker {
  constructor() { this.body = new Body(); this.mate = new Body(); this.third = new Body(); this.count = 1; this.calibrating = true; this.fine = false; } // up to three players, from the left of the picture to the right
  get bodies() { return [this.body, this.mate, this.third].slice(0, this.count); }
  get duo() { return this.count > 1; }
  set duo(on) { this.count = on ? 2 : 1; }

  // Follows one person: the closest to the camera at first, then whoever stays nearest to where they were.
  update(people, aspect, t) {
    const list = people
      .filter((p) => (p[11].visibility ?? 1) > 0.5 && (p[12].visibility ?? 1) > 0.5)
      .map((p) => {
        const m = p.map((q) => ({ x: (1 - q.x) * aspect, y: q.y, visibility: q.x < 0 || q.x > 1 || q.y < 0 || q.y > 1 ? 0 : q.visibility })); // the model is confident even about hands it cannot see
        const w = Math.hypot(m[11].x - m[12].x, m[11].y - m[12].y); return { m, x: (m[11].x + m[12].x) / 2, y: (m[11].y + m[12].y) / 2, size: Math.max(w, 1.8 * ((m[11].y + m[12].y) / 2 - m[0].y)) }; // from the shoulders up to the nose stays the same when somebody turns sideways
      });
    const b = this.body, big = Math.max(0, ...list.map((p) => p.size)), sure = this.sure(b, t); if (this.duo) return this.share(list.filter((p) => p.size > big * 0.35), aspect, t); // a small child beside a parent who leans in
    const [me] = list.filter((p) => (sure ? this.far(p, b, t) < 1 : p.size > big * 0.6)).sort((p, q) => (sure ? this.far(p, b, t) - this.far(q, b, t) : b.present ? Math.abs(p.x - b.x) - Math.abs(q.x - b.x) : q.size - p.size));
    if (me) { this.feed(b, me, t); b.tight = 4.6 * b.base.w > aspect; } // too close to spread both arms
    else this.expire(t);
  }
  feed(b, p, t) { const dt = t - b.lastSeen, on = dt > 0 && dt < 1; b.vx = on ? mix(b.vx, (p.x - b.px) / dt, 0.4) : 0; b.size = on ? mix(b.size, p.size, 0.4) : p.size; b.px = p.x; b.last = p.size; b.fine = this.fine; b.feed(p.m, t, this.calibrating); } // one bad picture (an arm across the face) must not change how big somebody is, or the next good ones look like somebody else. last: the size in the last picture, because the smoothed one lags behind somebody who comes closer
  // The model may lose a player for a few pictures (a hand before the face is enough) and list somebody on the sofa behind instead. So during a game nobody becomes a player who is not about where that player was, and about as big. After a second out of sight they may come back anywhere.
  known(b, t) { return !!b.base && t - b.lastSeen < 1; }
  sure(b, t) { return !this.calibrating && this.known(b, t); }
  far(p, b, t) { return Math.abs(p.x - b.x) / b.base.w / (1 + 2.5 * (t - b.lastSeen)) + 8 * Math.max(0, Math.min(Math.abs(Math.log(p.size / b.size)), Math.abs(Math.log(p.size / b.last))) - 0.2); } // 1 or more: somebody else
  // How unlikely it is that p is b, 0..0.98. Where b was heading counts, and who was out of sight may be anywhere near: so when two pass each other, the one in front stays the same player and the other one is found again on the far side
  odds(p, b, t) { const gone = t - b.lastSeen, r = 0.15 + 3 * gone, d = Math.hypot(p.x - b.px - b.vx * Math.min(gone, 0.2), p.y - b.prevY) / b.base.w; return clamp((0.5 * (d / r) ** 2 + Math.log(r) + 20 * Math.log(p.size / b.size) ** 2 + 1.5) / 8, 0, 0.98); }
  // Two or three players side by side: of all ways to share out the people in the picture, the one that leaves nobody out and then moves everybody least. Before a game starts, left is the first player.
  share(list, aspect, t) {
    const B = this.bodies, N = B.length, there = (b) => list.some((p) => this.far(p, b, t) < 1);
    list = list.sort((p, q) => q.size - p.size).filter((p, i, l) => !l.slice(0, i).some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.35 * p.size)); // two pairs of shoulders in one place: the model found one person twice
    if (this.calibrating) { const known = B.filter((b) => this.known(b, t)); if (!known.every(there)) list = list.filter((p) => known.some((b) => this.far(p, b, t) < 1)); list = list.slice(0, N); } const fresh = this.calibrating && list.length === N; // somebody new has to wait while a player is only just out of sight, or the others would all move over by one hero
    const at = B.map((b, i) => (!fresh && b.base ? b.x : aspect * (0.5 + (i - (N - 1) / 2) * (N > 2 ? 0.3 : 0.4)))), cost = (p, i) => { if (!p) return N + 0.1; const b = B[i], sure = this.sure(b, t); return sure && this.far(p, b, t) >= 1 ? 9 : (sure ? this.odds(p, b, t) : 0.99) + 0.01 * ((p.x - at[i]) / aspect) ** 2; }; // nobody: dearer than all who may be right
    let least = Infinity, best; const pick = (sum, took) => { if (sum >= least) return; if (took.length === N) { least = sum; best = took; return; } for (const p of [null, ...list]) if (!p || !took.includes(p)) pick(sum + cost(p, took.length), [...took, p]); }; pick(0, []);
    B.forEach((b, i) => { const p = best[i]; if (p) { this.feed(b, p, t); b.tight = false; } }); this.expire(t);
  }
  // Also called every frame, so a camera that stops sending pictures cannot leave the hero steering on its own.
  expire(t, after = 0.4) { for (const b of this.bodies) if (b.present && t - b.lastSeen > (b.duck ? Math.max(after, 1.2) : after)) { // ducking close to the camera can hide the shoulders
      b.present = false; b.steer = 0; b.crouch = 0; b.duck = false; b.pose = null; b.handsUp = false; } }
}
