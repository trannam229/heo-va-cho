// The racket engine tennis and pickleball share: a ball with drag, Magnus and bounce, where and when to meet it, judging a swing, and feet that take the hero there.
// A sport is a table of numbers (see tennis.js and pick.js). No DOM, no three.js: runs in Node.
// Court frame, metres: x across, z along, the net at z = 0. Player 0 stands at z > 0 and looks towards -z, player 1 the other way round.
// s = +1 for player 0, -1 for player 1: a hero's own right is x * s, its own forward is -z * s.
import { vi } from '../lang.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
import { fineOf } from '../moves.js';
import { form, mix as blend } from './form.js';

const { abs, min, max, hypot, sqrt, exp, sign, PI, sin, cos, log } = Math;
export const side = (i) => (i ? -1 : 1), handSign = (h) => (h === 'L' ? -1 : 1);
const STEP = 1 / 120, SAMPLES = 540;
export const EARLY = 0.35, LATE = 0.25, WAIT = 0.38; // a swing counts from this long before the ball is at its best to this long after; a ball let through is kept alive until WAIT, because the camera tells late
const LEAN = 0.04; // the camera sees the hand at its fastest a little before the racket would be at the ball
export const BOUNDS = { perfect: 0.06, good: 0.15 };

/* ---------- the ball ---------- */
// One flight from p with velocity v (both [x, y, z]) and spin (1: heavy topspin, -1: heavy slice). air: { g, drag, lift, e, grip, net, r, wide } from the sport
export function flight(p, v, spin, air) {
  const at = new Float32Array(SAMPLES * 3), bounces = []; let [x, y, z] = p, [vx, vy, vz] = v, s = spin, net = null, cross = null, n = 0;
  for (; n < SAMPLES; n++) {
    at[n * 3] = x; at[n * 3 + 1] = y; at[n * 3 + 2] = z; if (bounces.length > 2) { n++; break; }
    const sp = sqrt(vx * vx + vy * vy + vz * vz), flat = hypot(vx, vz), k = air.drag * sp, was = z;
    vx -= k * vx * STEP; vz -= k * vz * STEP; vy -= (air.g + k * vy + s * air.lift * flat) * STEP; // topspin presses the ball down, slice holds it up
    x += vx * STEP; y += vy * STEP; z += vz * STEP;
    if (was !== 0 && was * z <= 0 && !cross) { cross = { t: (n + 1) * STEP, x, y }; if (y < air.net + air.r && abs(x) < air.wide + 0.5) { net = { t: (n + 1) * STEP, x, y }; z = sign(was) * 0.02; vz *= -0.08; vx *= 0.25; vy = min(vy, 0) * 0.4; s = 0; } }
    if (y < air.r && vy < 0) {
      bounces.push({ t: (n + 1) * STEP, x, z }); y = air.r; const top = max(0, s), cut = max(0, -s);
      vy *= -clamp(air.e + 0.07 * top - 0.12 * cut, 0.3, 0.9); const keep = air.grip * (1 + 0.22 * top - 0.12 * cut); vx *= keep; vz *= keep; s *= 0.4; // topspin kicks on, slice stays low and brakes
    }
  }
  return { at, n, bounces, net, cross, spin, p, v };
}
// where the ball of a flight is t seconds after it set off
export function where(f, t, o = { x: 0, y: 0, z: 0 }) {
  const u = clamp(t / STEP, 0, f.n - 1), i = min(f.n - 2, u | 0), k = u - i, a = f.at, j = i * 3;
  o.x = a[j] + (a[j + 3] - a[j]) * k; o.y = a[j + 1] + (a[j + 4] - a[j + 1]) * k; o.z = a[j + 2] + (a[j + 5] - a[j + 2]) * k; return o;
}
// The velocity that lands the ball at (tx, tz) after about tf seconds. why: 'net' makes it clip the net instead. A clean shot that would not clear the net is given more air
export function aimAt(p, tx, tz, tf, spin, air, why = null) {
  const [x0, y0, z0] = p; let f;
  for (let lift = 0; lift < 6; lift++, tf *= 1.16) {
    let vx = (tx - x0) / tf, vz = (tz - z0) / tf, vy = (air.r - y0) / tf + 0.5 * (air.g + spin * air.lift * hypot(vx, vz)) * tf;
    for (let i = 0; i < 6; i++) {
      f = flight(p, [vx, vy, vz], spin, air); const b = f.net ? null : f.bounces[0]; if (!b) { vy += 1.6; continue; }
      const ex = tx - b.x, ez = tz - b.z; if (abs(ex) < 0.12 && abs(ez) < 0.12) break; vx += (ex / b.t) * 1.15; vz += (ez / b.t) * 1.15;
    }
    if (why === 'net') { const c = f.cross; return flight(p, [vx, vy - (c ? (c.y - air.net * 0.55) / c.t : 0), vz], spin, air); }
    if (!f.net && f.cross && f.cross.y > air.net + air.clear) break;
  }
  return f;
}

/* ---------- the body that swings ---------- */
const unit = (x, y, z) => { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// Pickleball serves underhand, which form.js has no shape for: from behind the hip, up and through, the face below the wrist
function underhand(k, o) {
  const h = o.hand === 'L' ? 'L' : 'R', off = h === 'L' ? 'R' : 'L', m = h === 'L' ? -1 : 1, p = form('ready', 0, o);
  const keys = [[[0.44, 0.92, -0.34], [0.15, -0.8, -0.58]], [[0.46, 0.8, 0.4], [0.3, -0.85, 0.43]], [[0.14, 1.46, 0.6], [-0.3, 0.55, 0.78]]], i = k < 0.5 ? 0 : 1, u = clamp(k * 2 - i, 0, 1), e = i ? 1 - (1 - u) ** 2 : u * u;
  const [a, b] = [keys[i], keys[i + 1]], hand = a[0].map((v, j) => mix(v, b[0][j], e)), tool = unit(...a[1].map((v, j) => mix(v, b[1][j], e)));
  p.hands = { ...p.hands, [h]: [hand[0] * m, hand[1], hand[2]], [off]: [-m * mix(0.16, 0.42, k), mix(0.98, 1.05, k), mix(0.52, 0.2, k)] };
  p.tool = { [h]: [tool[0] * m, tool[1], tool[2], 0], [off]: null };
  p.twist = m * mix(-0.4, 0.3, k); p.hips = m * mix(-0.3, 0.35, k); p.sink = 0.2 - 0.1 * k; p.bow = 0.22 - 0.14 * k; p.shift = [0, mix(-0.07, 0.1, k)];
  p.feet = h === 'R' ? { L: [-0.2, 0.26, 0, -0.1, 0], R: [0.28, -0.16, 0, -0.6, 0.6 * k] } : { L: [-0.28, -0.16, 0, 0.6, 0.6 * k], R: [0.2, 0.26, 0, 0.1, 0] }; return p;
}
// the shape of a stroke at moment k (see form.js), by the engine's own name for it
export function shape(name, k, o) {
  if (name === 'under') return underhand(k, o);
  if (name === 'slicefore') return form('slice', k, { ...o, fore: true });
  return form(name, k, o);
}
export { blend };
// where the sweet spot of the racket is at contact, in the hero's own frame. long: from the hand to the middle of the face
export function sweet(name, hand, long, height) {
  const p = shape(name, 0.5, { hand, height }), h = p.hands[hand], t = unit(...p.tool[hand].slice(0, 3)); return [h[0] + t[0] * long, h[1] + t[1] * long, h[2] + t[2] * long];
}

/* ---------- where and when to meet the ball ---------- */
const P = { x: 0, y: 0, z: 0 };
// The best moment of flight f for the hero at (px, pz) on side s. o: { volley: may take it in the air, offset: (name) => sweet spot, back: true for a backhand, hand, stance: forced side or null, t0: seconds of the flight already gone }
export function meet(sport, f, s, px, pz, o) {
  const bounce = f.bounces[0], second = f.bounces[1]; let best = null, far = null;
  const n = min(f.n - 1, ((second?.t ?? f.n * STEP) / STEP) | 0);
  for (let i = Math.ceil(((o.t0 ?? 0) + 0.18) / STEP); i < n; i += 3) {
    const t = i * STEP, j = i * 3, x = f.at[j], y = f.at[j + 1], z = f.at[j + 2], deep = z * s; if (deep < 0.3 || y < 0.18) continue;
    const bounced = bounce && t > bounce.t + 0.02, overhead = y > sport.over, falling = f.at[j + 1] <= f.at[j - 2]; if (overhead && (!falling || y > sport.over + 0.45)) continue;
    if (!bounced && !(o.volley && deep > sport.volleyFrom && deep < sport.volleyTo && y > sport.volleyLow && y < 2.6) && !(o.air && overhead && deep > 1.2)) continue;
    const kind = overhead ? 'smash' : null, sideNow = o.stance ?? ((x - px) * s * handSign(o.hand) > -0.35 ? 'fore' : 'back'), name = kind ?? (bounced ? (sideNow === 'fore' ? 'forehand' : 'backhand') : 'volley');
    const off = o.offset(name, sideNow), sx = x - s * off[0], sz = z + s * off[2]; if (!bounced && sz * s < sport.kitchen + 0.05 && sport.kitchen) continue; // no volley from the kitchen
    const sz2 = clamp(sz * s, 0.5, sport.half + 2.6) * s, dist = hypot(sx - px, sz2 - pz), avail = t - (o.t0 ?? 0) - sport.react, can = sport.speed * max(0, avail);
    // comfortable height first, then not too far from where one likes to stand; a ball in the air or a smash is welcome
    const score = (overhead ? 0.05 : abs(y - (bounced ? sport.like : 1.15))) + 0.07 * abs(deep - (o.depth ?? sport.depth)) + (bounced && falling ? 0 : bounced ? 0.12 : -0.1) + (dist > can ? 9 : 0) + (dist > can * 0.8 ? 0.15 : 0);
    const c = { t, x, y, z, stand: { x: sx, z: sz2 }, name, side: sideNow, volley: !bounced, overhead, stretch: clamp((dist - can) / 1.4, 0, 1) };
    if (!best || score < best.score) best = Object.assign(c, { score });
    if (dist > can && (!far || dist - can < far.over)) far = Object.assign({ ...c }, { over: dist - can });
  }
  if (best && best.score < 8) return best; if (far) return far; if (best) return best;
  // nothing was comfortable: reach for it just after it bounces
  const t = max((o.t0 ?? 0) + 0.25, (bounce?.t ?? 0.4) + 0.12), at = where(f, t, P), sideNow = o.stance ?? 'fore', off = o.offset(sideNow === 'fore' ? 'forehand' : 'backhand', sideNow);
  return { t, x: at.x, y: at.y, z: at.z, stand: { x: at.x - s * off[0], z: clamp((at.z + s * off[2]) * s, 0.5, sport.half + 2.6) * s }, name: sideNow === 'fore' ? 'forehand' : 'backhand', side: sideNow, volley: false, overhead: false, stretch: 0.8 };
}

/* ---------- what a swing means ---------- */
// Which stroke the camera saw: the forehand or the backhand, and whether it is surely the strike and not the wind-up before it
export function read(e) {
  const h = handSign(e.hand); if (e.two) return { side: 'back', sure: true };
  const d = e.dx * h, from = (e.from?.x ?? h) * h;
  if (abs(e.dx) < 0.45) return { side: e.side === 'back' ? 'back' : 'fore', sure: true };
  if (d < 0 && e.side === 'fore') return { side: 'fore', sure: from > 0.6 };
  if (d > 0 && e.side === 'back') return { side: 'back', sure: true };
  if (d > 0) return from < 0.1 ? { side: 'back', sure: true } : { side: null, sure: false };
  return { side: null, sure: false };
}

/* ---------- the match ---------- */
const near = (v, to, k) => v + clamp(to - v, -k, k);
export class Match extends Round {
  // sport: see tennis.js. Player 0 and 1 are on the two sides of the net
  constructor(o, sport) {
    super({ ...o, time: sport.cap }); this.sport = sport; this.linger = 1.6; this.rally = 0; this.longest = 0; this.n = 0; this.server = 0; this.ball = null; this.plan = null; this.toss = null;
    this.p = [0, 1].map((i) => ({ x: 0, z: side(i) * (sport.half + 0.7), vx: 0, vz: 0, to: { x: 0, z: side(i) * (sport.half + 0.7) }, hand: 'R', stance: null, points: 0, hits: 0, perfect: 0, good: 0, winners: 0, pts: 0, touched: false, swing: null, start: -9, recent: [], busy: -9, armed: false, split: -9, gait: 0 }));
    this.setUp(false);
  }
  get serverSide() { return side(this.server); }
  setUp(again) {
    const S = this.sport; this.phase = 'serve'; this.wait = 0; this.rally = 0; this.ball = null; this.plan = null; this.toss = null; this.cand = null; this.under = null;
    if (!again) { this.server = Math.floor(this.n / 2) % 2; this.fault = 0; this.p.forEach((p) => (p.touched = false)); }
    const s = side(this.server), box = this.n % 2 ? -1 : 1; this.box = box; // the server stands right of the middle first, then left
    const a = this.p[this.server], b = this.p[1 - this.server]; a.to = { x: s * box * S.wide * 0.3, z: s * (S.half + 0.35) }; b.to = { x: -s * box * S.wide * 0.45, z: -s * (S.half + S.returnAt) };
    for (const p of this.p) { p.swing = null; p.armed = false; p.tries = 0; }
    this.emit('serve', { who: this.server, again });
  }
  offset(i, name, sideNow) {
    const hand = this.p[i].hand, key = name + hand + (sideNow ?? ''); this.offs ??= {}; return (this.offs[key] ??= sweet(name, hand, this.sport.long));
  }
  ballAt(t, o) { const b = this.ball; return b ? where(b.f, t - b.t0, o) : null; }
  // how hard a swing of this speed is, 0..1: the low end is stretched so that a soft hand can be told from a softer one
  power(speed) { const [lo, hi, curve] = this.sport.power; return clamp((speed - lo) / (hi - lo), 0, 1) ** curve; }

  update(dt, inputs) {
    if (!this.tick(dt)) return;
    inputs.forEach((q, i) => this.watch(i, q, dt));
    if (this.phase === 'serve') this.serving(dt, inputs);
    else if (this.phase === 'rally') this.rallying(dt, inputs);
    else if ((this.wait -= dt) <= 0) { if (this.decided()) this.finish(); else this.setUp(this.phase === 'fault'); }
    if (this.ball && this.phase !== 'serve') this.flying();
    for (let i = 0; i < 2; i++) this.move(i, dt);
  }
  // what every player's hands say, whatever is going on: the hand they play with, the side they are winding up on
  watch(i, q, dt) {
    const p = this.p[i];
    for (const e of q.ev) {
      if (e.k === 'start') { p.start = this.t - e.age; p.startHand = e.hand; this.emit('start', { who: i, hand: e.hand }); }
      else if (e.k === 'stroke' && !e.key && e.speed > 10) { p.recent = p.recent.filter((t) => this.t - t < 1.3); p.recent.push(this.t - e.age); } // fast swings only: a wind-up is slower
    }
    p.wind = null; if (!q.fine || !q.arms) return;
    const T = (p.trail ??= { n: 0, v: new Float32Array(48 * 5) }), o = (T.n++ % 48) * 5, L = q.fine.at('L'); T.v[o] = this.t; T.v[o + 1] = L.x; T.v[o + 2] = L.y; const R = q.fine.at('R'); T.v[o + 3] = R.x; T.v[o + 4] = R.y; // only a real hand winds up: keys and computer players are placed by where the ball goes
    const h = handSign(p.hand), a = q.fine.at(p.hand); if (a.y < 1.1) { if (a.x * h < -0.35) p.wind = 'back'; else if (a.x * h > 0.8) p.wind = 'fore'; }
  }
  // did a hand really travel between two moments? which one
  moved(p, from, to) {
    const T = p.trail; if (!T) return null; let best = null;
    for (const [hand, k] of [['L', 1], ['R', 3]]) {
      let x0, y0, x = 0, y = 0, n = 0, far = 0;
      for (let j = max(0, T.n - 48); j < T.n; j++) {
        const o = (j % 48) * 5, t = T.v[o]; if (t < from || t > to) continue;
        const w = max(0.3, 2 / ++n); x += (T.v[o + k] - x) * (n === 1 ? 1 : w); y += (T.v[o + k + 1] - y) * (n === 1 ? 1 : w); // smoothed: the camera shakes
        if (n === 3) { x0 = x; y0 = y; } if (n < 4) continue; const d = hypot(x - x0, y - y0); if (d > far) far = d;
      }
      if (far > this.sport.block && (!best || far > best.far)) best = { hand, far };
    }
    return best;
  }
  move(i, dt) {
    const p = this.p[i], S = this.sport, dx = p.to.x - p.x, dz = p.to.z - p.z, d = hypot(dx, dz), v = d > 0.02 ? min(S.speed * (this.phase === 'rally' ? 1 : 0.75), d * 7) : 0, k = S.accel * dt;
    p.vx = near(p.vx, d > 0.02 ? (dx / d) * v : 0, k); p.vz = near(p.vz, d > 0.02 ? (dz / d) * v : 0, k); p.x += p.vx * dt; p.z += p.vz * dt; const sp = hypot(p.vx, p.vz); p.gait = sp > 0.15 ? p.gait + (sp * dt) / (2 * clamp(sp * 0.16, 0.14, 0.55)) : p.gait;
  }

  /* the serve */
  serving(dt, inputs) {
    const i = this.server, p = this.p[i], q = inputs[i], S = this.sport; this.wait += dt; if (this.wait < 0.5) return;
    if (q.fine && q.arms) { const high = ['L', 'R'].filter((h) => q.fine.at(h).y > 0.75); if (!high.length) p.armed = true; else if (p.armed && !this.toss && S.toss && high.length === 1) this.tossUp(i, high[0] === 'L' ? 'R' : 'L', this.t); } // a hand raised to the sky tosses: the other one holds the racket
    for (const e of q.ev) {
      if (e.k !== 'stroke' || (e.key && this.t < p.busy)) continue; const at = this.t - e.age;
      if (S.toss) {
        if (!this.toss) { if (e.key || e.toss || (e.dy > 0.75 && e.from.y < -0.2)) { this.tossUp(i, e.key || e.toss ? p.hand : e.hand === 'L' ? 'R' : 'L', at); if (e.key) p.busy = this.t + 0.25; } continue; }
        const err = at - this.toss.t; if (err < -0.45 || err > 0.55 || (!e.key && e.dy > -0.3)) continue; // the racket going up behind the back is not the blow
        if (!e.key) p.hand = e.hand; return this.strike(i, e, err, true);
      }
      if (!e.key && e.dy < -0.35 && e.from.y > 0) { if (this.wait - (this.told ?? -9) > 1.5) { this.told = this.wait; this.emit('under', { who: i }); } continue; } // overhand: told, not punished
      if (e.key) return this.strike(i, e, 0, true);
      if (e.dy < -0.35 || e.from.y > 0.3 || e.speed < 4) continue;
      if (!this.under || e.speed > this.under.e.speed) this.under = { e, told: this.under?.told ?? this.t };
    }
    const u = this.under; if (u && this.t >= u.told + (u.e.speed > 11 ? 0 : 0.5)) { this.under = null; if (!u.e.two) p.hand = u.e.hand; return this.strike(i, u.e, 0, true); } // a slow one may only be the wind-up: the faster swing that follows wins
    if (this.toss && this.t > this.toss.t + 0.75) { const auto = this.toss.auto; this.toss = null; p.armed = false; if (auto || ++p.tries > 2) return this.faultServe(i, 'miss'); this.wait = 0.2; this.emit('retoss', { who: i }); }
    if (!this.toss && this.wait > 6) { if (S.toss) this.tossUp(i, p.hand, this.t, true); else this.faultServe(i, 'slow'); } // somebody who does nothing does not hold the game up
  }
  // the ball goes up from the other hand; the best moment to hit it is at the top
  tossUp(i, hand, at, auto = false) { this.p[i].hand = hand; this.toss = { from: at, t: at + this.sport.toss, auto }; this.wait = 0.5; this.emit('toss', { who: i }); }
  // where the ball is while it is in the server's hands or in the air from them
  held(i, o = { x: 0, y: 0, z: 0 }) {
    const p = this.p[i], s = side(i), m = handSign(p.hand), c = this.offset(i, this.sport.serve);
    if (!this.toss) { o.x = p.x - s * m * 0.5; o.y = 1.05; o.z = p.z - s * 0.45; return o; }
    const u = clamp((this.t - this.toss.from) / (this.toss.t - this.toss.from), 0, 1.9), k = min(1, u);
    o.x = p.x + s * mix(-m * 0.5, c[0], k); o.z = p.z - s * mix(0.45, c[2], k); o.y = u <= 1 ? mix(1.1, c[1], 1 - (1 - u) ** 2) : c[1] - (u - 1) ** 2 * 3.2; return o;
  }
  strike(i, e, err, serve) {
    const S = this.sport, p = this.p[i], s = side(i), c = this.offset(i, S.serve), at = serve && S.toss ? this.held(i, {}) : { x: p.x + s * c[0], y: c[1], z: p.z - s * c[2] };
    if (serve && S.toss) { at.y = c[1] - clamp(abs(err) - 0.15, 0, 0.4); }
    const power = e.power ?? this.power(e.speed), aid = this.aid[i] ?? 0, off = clamp((abs(err) * (1 - 0.35 * aid) - 0.13) / 0.22, 0, 1), risk = off * (0.5 + power);
    const fault = risk > 0.78 || (p.wild && risk > 0.4), why = fault ? (err < 0 ? 'net' : 'long') : null;
    const aim = clamp(e.aim ?? e.dx * 0.6 + (S.toss ? err * 2.5 * handSign(p.hand) : 0), -1, 1);
    // cross-court: into the box on the other side of the middle from where one stands
    const cross = -sign(p.x || s * this.box) || 1, tx = cross * S.wide * 0.48 + s * aim * S.wide * 0.4, depth = why === 'long' ? S.box + 1.6 : mix(S.serveDeep[0], S.serveDeep[1], power), tz = -s * depth;
    const f = aimAt([at.x, at.y, at.z], tx, tz, mix(S.serveTime[0], S.serveTime[1], power), S.serveSpin, S, why === 'net' ? 'net' : null);
    this.toss = null; this.phase = 'rally'; this.rally = 1; this.launch(i, f, this.t - (e.age ?? 0), { serve: true, power, spin: S.serveSpin, err, name: S.serve, at, speed: e.speed });
  }
  faultServe(i, why) {
    this.emit('fault', { who: i, why, second: this.fault + 1 < this.sport.serves });
    if (++this.fault < this.sport.serves) { this.phase = 'fault'; this.wait = 1; this.ball = why === 'net' || why === 'long' ? this.ball : null; this.toss = null; return; }
    this.point(1 - i, this.sport.serves > 1 ? 'double' : 'serve');
  }

  /* the rally */
  launch(i, f, t0, o) {
    const p = this.p[i], q = this.p[1 - i], S = this.sport, s = side(i), word = o.serve && !this.sport.toss ? null : abs(o.err) <= BOUNDS.perfect ? 'perfect' : abs(o.err) <= BOUNDS.good ? 'good' : o.err < 0 ? 'early' : 'late';
    this.ball = { f, t0: min(t0, this.t), by: i, serve: !!o.serve, seen: 0, net: false }; p.hits++; p.touched = true; if (word === 'perfect') p.perfect++; if (word === 'good') p.good++; p.pts += word === 'perfect' ? 240 : word === 'good' ? 140 : 60;
    p.swing = { name: o.name, at: this.ball.t0, x: o.at.x, y: o.at.y, z: o.at.z, power: o.power, serve: !!o.serve }; p.stance = null; this.cand = null; this.longest = max(this.longest, this.rally);
    this.emit('hit', { who: i, word, power: o.power, spin: o.spin, serve: !!o.serve, lob: !!o.lob, name: o.name, err: o.err, x: o.at.x, y: o.at.y, z: o.at.z, rally: this.rally, speed: hypot(...f.v), age: max(0, this.t - this.ball.t0) });
    q.split = this.t; this.answer(1 - i);
    // back towards the middle, ready for the answer
    const home = S.home(this, i); p.to = { x: home[0], z: s * home[1] };
  }
  // where the other one will take this ball, if it is going to be a good one
  answer(j) {
    const b = this.ball, S = this.sport, f = b.f, q = this.p[j], bounce = f.bounces[0]; this.plan = null; if (f.net) return;
    const out = !this.good(f, b.by, b.serve), air = !b.serve && this.rally >= S.mustBounce + 1, volley = air && abs(q.z) < S.volleyTo;
    if (out && !(volley && bounce)) return;
    const m = meet(S, f, side(j), q.x, q.z, { volley, air, depth: S.home(this, j)[1], hand: q.hand, t0: this.t - b.t0, stance: q.wind ?? null, offset: (name, sd) => this.offset(j, name, sd) });
    if (out && !m.volley) return;
    this.plan = { j, T: b.t0 + m.t, x: m.x, y: m.y, z: m.z, name: m.name, side: m.side, volley: m.volley, overhead: m.overhead, stretch: m.stretch, at: this.t, bounce: bounce ? b.t0 + bounce.t : null }; q.to = { ...m.stand }; q.stance = m.side;
  }
  good(f, by, serve) {
    const S = this.sport, b = f.bounces[0], s = side(by); if (!b || f.net) return false; const deep = -b.z * s, r = 0.06;
    if (deep < -r || deep > S.half + r || abs(b.x) > S.wide + r) return false;
    return !serve || (deep <= S.box + r && deep >= (S.kitchen ?? 0) - r);
  }
  rallying(dt, inputs) {
    const P = this.plan, b = this.ball; if (!P) return;
    const j = P.j, p = this.p[j], q = inputs[j], h = handSign(p.hand), aid = this.aid[j] ?? 0, early = EARLY + 0.1 * aid, late = LATE + 0.07 * aid;
    // the side one winds up on: the feet go round to the other side of the ball, until it is too late to
    if (p.wind && p.wind !== P.side && !P.overhead && !this.cand && P.T - this.t > 0.3) { const m = meet(this.sport, b.f, side(j), p.x, p.z, { volley: P.volley, air: P.volley, depth: this.sport.home(this, j)[1], hand: p.hand, t0: this.t - b.t0, stance: p.wind, offset: (name, sd) => this.offset(j, name, sd) }); if (abs(b.t0 + m.t - P.T) < 0.45) { Object.assign(P, { T: b.t0 + m.t, x: m.x, y: m.y, z: m.z, name: m.name, side: m.side, volley: m.volley, stretch: m.stretch }); p.to = { ...m.stand }; p.stance = m.side; } }
    for (const e of q.ev) {
      if (e.k !== 'stroke' || e.toss) continue; if (e.key && this.t < p.busy) continue;
      const at = this.t - e.age + (e.key ? 0 : LEAN), err = at - P.T; if (err < -early || err > late) { if (e.key) p.busy = this.t + 0.7; continue; } // out of the window: nothing at all (a key swung at air has to come back first)
      const got = e.key ? { side: P.side, sure: true } : read(e), sure = P.overhead ? e.key || e.dy < -0.2 : got.sure;
      if (!e.key && !P.overhead && !e.two && e.dy > 0.85 && e.from.y < -0.3 && !sure) continue;
      const score = (e.speed ?? 10) * exp(-((err / 0.22) ** 2)) * (sure ? 1 : 0.45) * (e.two || e.key || e.hand === p.hand ? 1 : 0.4);
      if (!this.cand || score > this.cand.score) this.cand = { e, err, at, sure, side: sure ? got.side : null, score, told: this.t };
      if (e.key) p.busy = this.t + 0.45;
    }
    // a soft hand makes no swing to speak of: a hand that travelled just then (not one at rest, shaking) still blocks the ball
    if (!this.cand && this.t >= P.T + 0.22 && !P.blocked) { P.blocked = true; const m = this.moved(p, P.T - 0.55, this.t); if (m) { const err = 0.09; this.cand = { e: { hand: m.hand, dx: -handSign(m.hand), dy: 0.1, speed: 4.5, aim: 0, soft: true }, // a block has no timing to speak of
         err, at: P.T + err, sure: true, side: null, score: 0, told: -9 }; } }
    const c = this.cand;
    if (c && this.t >= c.told + 0.03 && this.t >= (c.sure && c.e.speed > 11 ? P.T - 0.05 : P.T + 0.15)) return this.hit(j, c); // a slow one waits: the real swing may still be coming
    if (!c && this.t > P.T + WAIT + 0.07 * aid) { this.plan = null; if (!this.good(b.f, b.by, b.serve)) return; // let go on purpose: it is flying out, and flying() calls it
      this.emit('miss', { who: j }); this.point(1 - j, this.rally === 1 ? 'ace' : 'miss'); }
  }
  hit(j, c) {
    const P = this.plan, S = this.sport, p = this.p[j], q = this.p[1 - j], s = side(j), e = c.e, b = this.ball, aid = this.aid[j] ?? 0;
    if (c.side && e.hand && !e.two && !e.key) p.hand = e.hand;
    const sideNow = P.overhead ? 'fore' : c.side ?? P.side, h = handSign(p.hand), lat = sideNow === 'fore' ? h : -h;
    const when = clamp(c.at, P.T - 0.05, P.T + 0.05), pos = where(b.f, when - b.t0, {}), err = c.err * (1 - 0.3 * aid) * (P.volley && !e.key ? 0.4 : 1); // a volley is a block: its moment matters less
    const low = pos.y < S.net - S.lowUnder && abs(pos.z) < S.lowNear, smash = P.overhead;
    let power = e.power ?? this.power(e.speed); const spin = smash ? 0 : e.soft ? 0 : clamp((abs(e.dy) < 0.22 ? 0 : e.dy) * S.spinOf, -1, 1);
    // early goes across the body, late along one's own side; a swing that goes more up than across keeps the ball on its side
    const aim = clamp(e.aim !== undefined ? e.aim * 0.85 + (err / 0.3) * lat * 0.3 : (err / 0.17) * lat + ((e.dx ?? -lat) + lat) * 0.3, -1.15, 1.15);
    const off = clamp((abs(err) - 0.1) / 0.17, 0, 1), flail = !e.key && p.recent.filter((t) => t > c.at - 1.4 && t < c.at - 0.35).length >= 3;
    let risk = off * (0.42 + power) + (flail ? 0.95 : 0) + P.stretch * 0.25;
    const driven = low && !smash ? max(0, power - S.softCap) * S.hardRisk : 0; risk += driven; // a low ball at the net cannot be driven
    risk *= 1 - 0.3 * aid;
    const fault = risk + (this.rand() - 0.5) * 0.24 > 0.8, why = fault ? (driven > off ? (this.rand() < 0.6 ? 'net' : 'long') : err < 0 || power < 0.3 ? 'net' : 'long') : null;
    if (P.stretch > 0.45) power = min(power, 0.55);
    let depth = S.depthOf(power, spin, abs(pos.z), smash) - off * 0.6, tx = s * aim * S.wide * 0.82;
    if (why === 'long') { if (abs(aim) > 0.6) tx = sign(tx || 1) * (S.wide + 0.9); else depth = S.half + 1.3; }
    else { depth = clamp(depth, 0.8, S.half - 0.25); tx = clamp(tx + (this.rand() - 0.5) * off * 1.4, -S.wide + 0.2, S.wide - 0.2); }
    // lifted from below with a gentle hand: a lob, high over whoever stands at the net, and a gift if it falls short
    const lob = !smash && !why && spin > 0.6 && power >= S.lob[0] && power <= S.lob[1]; if (lob) depth = clamp(S.half - 1.4 - off, 0.8, S.half - 0.4);
    const tf = lob ? S.lobTime : S.timeOf(power, spin, abs(pos.z), depth, smash), f = aimAt([pos.x, max(pos.y, 0.3), pos.z], tx, -s * depth, tf, spin, S, why === 'net' ? 'net' : null);
    if (P.volley === false && P.bounce && c.at < P.bounce && S.kitchen && abs(p.z) < S.kitchen + 0.5) this.emit('wait', { who: j });
    const name = smash ? 'smash' : lob ? (sideNow === 'back' ? 'backhand' : 'forehand') : P.volley ? 'volley' : (S.dink && power < 0.2 && pos.y < 1) ? 'dink' : sideNow === 'back' ? 'backhand' : spin < -0.25 ? 'slicefore' : 'forehand';
    this.rally++; this.plan = null; if (fault && driven > off) this.emit('hard', { who: j }); this.launch(j, f, when, { power, spin, lob, err, name, at: pos, speed: e.speed }); p.swing.two = !!e.two; p.swing.side = sideNow;
    if (smash && power > 0.6) q.shaken = this.t;
  }
  // the ball on its way: every bounce is judged when it happens
  flying() {
    const b = this.ball, f = b.f, age = this.t - b.t0;
    if (f.net && !b.net && age >= f.net.t) { b.net = true; this.emit('net', { x: f.net.x, y: f.net.y }); if (this.phase === 'rally') return b.serve ? this.faultServe(b.by, 'net') : this.point(1 - b.by, 'net'); }
    while (b.seen < f.bounces.length && age >= f.bounces[b.seen].t) {
      const o = f.bounces[b.seen++], first = b.seen === 1; this.emit('bounce', { x: o.x, z: o.z, first, hard: first ? hypot(f.v[0], f.v[2]) : 4 });
      if (this.phase !== 'rally' || !first) continue;
      if (!this.good(f, b.by, b.serve)) return b.serve ? this.faultServe(b.by, 'long') : this.point(1 - b.by, 'out');
    }
  }
  point(w, why) {
    const p = this.p[w]; p.points++; this.n++; this.phase = 'point'; this.wait = 1.7; this.plan = null; this.cand = null; this.toss = null;
    if (p.touched) { p.pts += 500 + min(20, this.rally) * 30; if (why === 'miss' || why === 'ace') p.winners++; }
    this.emit('point', { who: w, why, rally: this.rally, score: this.score() });
    for (let i = 0; i < 2; i++) { this.p[i].to = { x: this.p[i].x * 0.5, z: side(i) * (this.sport.half + 0.3) }; this.p[i].stance = null; }
    if (this.decided()) { p.pts += p.hits ? 1500 : 0; this.wait = this.linger; }
  }
  decided() { return this.p.some((p) => p.points >= this.sport.to); }

  /* what the page shows */
  hud() { const [a, b] = this.p.map((p) => this.sport.show(p.points)); return { a, b, mid: this.rally > 1 ? `${this.rally}` : '', note: this.rally > 1 && this.phase !== 'serve' ? vi`Đôi công` : this.fault ? vi`Giao lần hai` : vi`Giao bóng` }; }
  score() { return this.p.map((p) => this.sport.show(p.points)).join(' : '); }
  cue(i) {
    const S = this.sport, P = this.plan;
    if (this.phase === 'serve') {
      if (i !== this.server) return { icon: 'hold', word: vi`Sẵn sàng!`, kind: '' };
      if (!S.toss) return { icon: 'throw', word: vi`Giao dưới hông!`, kind: 'now' };
      return this.toss ? { icon: 'chop', word: vi`Đập bóng!`, kind: 'now' } : { icon: 'toss', word: vi`Tung bóng!`, kind: 'now' };
    }
    if (this.phase !== 'rally' || !P || P.j !== i) return null;
    const soon = P.T - this.t; if (soon > 1.1) return null;
    return { icon: P.overhead ? 'chop' : 'swing', word: P.overhead ? vi`Đập!` : soon < 0.22 ? vi`Vung!` : P.side === 'back' ? vi`Trái tay` : vi`Thuận tay`, kind: soon < 0.22 ? 'now' : '', k: clamp(1 - soon, 0, 1) };
  }
  result() {
    const [x, y] = this.p, winner = x.points === y.points ? null : +(y.points > x.points), big = `${x.points} : ${y.points}`, both = (k) => `${x[k]} : ${y[k]}`, v = (p) => min(20000, Math.round(p.pts)), sub = this.sport.sub();
    const best = stars(max(x.pts, y.pts), 4000, 7500);
    if (this.solo) return { value: v(x), big, sub, winner, stars: stars(x.pts, 4000, 7500), rows: [[vi`Điểm`, dots(v(x))], [vi`Đánh trúng`, x.hits], [vi`Đúng nhịp`, x.perfect], [vi`Cú ăn điểm`, x.winners], [vi`Pha dài nhất`, this.longest]], stats: [[big.replaceAll(' ', ''), vi`tỉ số`], [this.longest, vi`cú một pha`], [dots(v(x)), vi`điểm`]] };
    return { value: v(x), big, sub, winner, stars: best, rows: [[vi`Tỉ số`, big], [vi`Đánh trúng`, both('hits')], [vi`Đúng nhịp`, both('perfect')], [vi`Cú ăn điểm`, both('winners')], [vi`Pha dài nhất`, this.longest]], stats: [[big.replaceAll(' ', ''), vi`tỉ số`], [this.longest, vi`cú một pha`], [both('perfect').replaceAll(' ', ''), vi`đúng nhịp`]] };
  }
}

/* ---------- the computer ---------- */
// Plays through the same events as a person. skill 0.15 .. 1.2; above 1 it hardly ever errs
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { this.skill = skill; this.rand = rand; this.plan = null; this.serve = null; this.hand = 'R'; }
  gauss() { return sqrt(-2 * log(this.rand() + 1e-9)) * cos(6.283 * this.rand()); }
  stroke(G, i, o) { const h = handSign(G.p[i].hand); return { k: 'stroke', hand: G.p[i].hand, two: false, age: 0, from: { x: h, y: 0 }, dx: -h, dy: 0.3, speed: 12, side: 'fore', ...o }; }
  input(G, i, dt) {
    const k = this.skill, R = this.rand, ev = [], p = G.p[i], S = G.sport, sharp = clamp(k, 0, 1), top = k > 1;
    const sigma = top ? 0.012 : mix(0.17, 0.045, sharp), miss = top ? 0 : mix(0.3, 0.01, sharp);
    if (G.phase === 'serve' && G.server === i) {
      if (!this.serve || this.serve.n !== G.n || this.serve.fault !== G.fault) this.serve = { n: G.n, fault: G.fault, wait: 0.7 + R() * 0.8, at: null, tossed: false, err: this.gauss() * sigma * (G.fault ? 0.55 : 0.8), power: (G.fault ? 0.3 : mix(0.25, 0.85, sharp)) + R() * 0.15 };
      const V = this.serve; V.wait -= dt;
      if (S.toss) {
        if (!G.toss && !V.tossed && V.wait <= 0) { V.tossed = true; ev.push(this.stroke(G, i, { toss: true, dy: 1 })); }
        else if (G.toss && V.tossed && G.t >= G.toss.t + V.err) { V.tossed = false; V.wait = 0.8; ev.push(this.stroke(G, i, { dy: -0.9, dx: -handSign(p.hand) * 0.4, speed: 20, power: V.power, aim: (R() - 0.5) * 2 * mix(0.3, 1, sharp) })); }
      } else if (V.wait <= 0) { V.wait = 3; ev.push(this.stroke(G, i, { dy: 0.8, from: { x: handSign(p.hand), y: -1 }, power: V.power * 0.8, speed: 12, aim: (R() - 0.5) * 2 * mix(0.3, 0.9, sharp) })); }
    }
    const P = G.plan;
    if (G.phase === 'rally' && P && P.j === i) {
      if (!this.plan || this.plan.key !== P.at) {
        const hard = P.stretch * (top ? 0.03 : 0.22), err = this.gauss() * (sigma + hard), o = G.p[1 - i], s = side(i), pos = abs(P.z), low = P.y < S.net - S.lowUnder && pos < S.lowNear;
        // the open court, more boldly the better it is
        const aim = clamp((-sign(o.x * s || R() - 0.5)) * mix(0.15, 0.82, sharp) * (0.5 + R() * 0.6) + (R() - 0.5) * 0.3, -1, 1);
        this.plan = { key: P.at, err, skip: R() < miss + P.stretch * (top ? 0 : 0.3 * (1 - sharp)), aim, ...S.botShot(this, G, i, { P, low, pos, sharp, top }) };
        if (!P.overhead && !low && R() < 0.05 + P.stretch * 0.7 + (abs(o.z) < S.volleyTo ? 0.12 : 0)) Object.assign(this.plan, { dy: 0.95, power: (S.lob[0] + S.lob[1]) / 2 });
      }
      const Q = this.plan;
      if (!Q.done && !Q.skip && G.t >= P.T + Q.err) { Q.done = true; ev.push(this.stroke(G, i, { age: G.t - (P.T + Q.err), power: Q.power, dy: P.overhead ? -0.9 : Q.dy, aim: Q.aim, side: P.side === 'back' ? 'back' : 'fore', two: false, speed: 12 })); }
    }
    return { ev };
  }
}
// ← → aim, ↑ topspin or lob, ↓ slice. hold: seconds a key may be held for more power (0: the press is the swing)
export const keysFor = (hold, soft, hard) => function keys(K, dt, mem) {
  const ev = [], send = (k, held) => { const aim = k === 'l' ? -1 : k === 'r' ? 1 : K.l ? -1 : K.r ? 1 : 0; ev.push({ k: 'stroke', key: true, hand: 'R', two: false, age: 0, from: { x: 1, y: 0 }, dx: -1, side: 'fore', aim, dy: k === 'u' ? 0.8 : k === 'd' ? -0.7 : 0.3, power: hold ? mix(soft, hard, clamp((held - 0.09) / (hold - 0.09), 0, 1)) : K.d && k !== 'd' ? soft : hard, speed: 14 }); };
  if (!hold) for (const k of 'udlr') { if (K.hits.includes(k)) { send(k, 0); break; } }
  else { if (!mem.k) { const k = K.hits.find((x) => 'lrud'.includes(x)); if (k) Object.assign(mem, { k, t: 0 }); } if (mem.k) { mem.t += dt; if (!K[mem.k] || mem.t >= hold) { send(mem.k, mem.t); mem.k = null; } } }
  return { ev };
};
