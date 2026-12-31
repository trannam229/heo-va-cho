// Bắt luân lưu: both keepers stand in their own goal and get the same sixteen shots. The hands of the player are the two gloves, in the plane of the goal,
// and a ball is judged by where they were when it crossed that plane — found again afterwards, because a camera tells about a moment a little after it.
import { vi } from '../lang.js';
import { fineOf } from '../moves.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
const { abs, hypot, max, min, sin, sign, sqrt, log, cos, PI } = Math;

export const RULE = {
  wide: 4.4, high: 2.3, dist: 9, // the goal inside its posts, and how far away the ball lies
  k: 0.6, y: 1.25, sink: 0.45, // metres of glove for one shoulder width of hand, the height of the shoulders, and how far a crouch brings them down
  glove: 0.2, ball: 0.13, tip: 0.17, pair: 0.6, aid: 0.35, // catch radius of one glove, the ball, how much further the fingertips reach, gloves no further apart than this hold a ball together, and what help adds to a glove
  late: 0.22, lag: 0.08, // a ball is judged this long after it crossed the plane: the camera's pictures of that moment are in by then. lag: how old the newest picture is
  dive: { on: 0.55, off: 0.35, reach: 1.15, rise: 0.28, hold: 1.05, end: 1.4 }, // the body this far aside (SW) is a dive; this many metres further; seconds to full stretch, until it gets up, and until it can dive again
  shots: 16, run: 1.0, feint: 0.35, double: 0.65, rest: 1.05, flight: [1.1, 0.5], // run-up seconds, how much longer a feinted one takes, the second ball of a pair, the pause after a shot, and the flight of the first and the last shot
  pts: [0, 1, 2, 3], honest: [0.97, 0.55], // goal, fingertips, one hand, both hands; how often the shooter's body tells the truth, easiest and hardest
};
const PLAN = ['s', 's', 's', 'f', 's', 'd', 's', 's', 'f', 's', 'd', 's', 'f', 'x']; // 's' straight, 'f' feint, 'd' two balls, 'x' the last one, worth double
export const REST = { L: [-0.5, -0.8], R: [0.5, -0.8] }; // where hands hang when nothing happens, SW

// How far a dive has carried the gloves after u seconds, 0..1
export const stretch = (u) => (u <= 0 ? 0 : u < RULE.dive.rise ? sin((PI / 2) * (u / RULE.dive.rise)) : u < RULE.dive.hold ? 1 : max(0, 1 - (u - RULE.dive.hold) / (RULE.dive.end - RULE.dive.hold)));
// One glove, in metres from the middle of the goal line. hx hy: the hand in SW; x: the body aside (SW); crouch 0..1; dive: -1..1
export const glove = (hx, hy, x, crouch, dive, out = [0, 0]) => { out[0] = clamp(RULE.k * (hx + clamp(x, -0.6, 0.6)) + RULE.dive.reach * dive, -RULE.wide / 2 - 0.4, RULE.wide / 2 + 0.4); out[1] = clamp(RULE.y + RULE.k * hy - RULE.sink * crouch + 0.12 * abs(dive), 0.12, RULE.high + 0.35); return out; };
// What two gloves make of a ball at (x, y): 3 held, 2 pushed away, 1 off the fingertips, 0 in
export function verdict(L, R, x, y, aid = 0) {
  const r = (RULE.glove + RULE.ball) * (1 + RULE.aid * aid), a = hypot(L[0] - x, L[1] - y), b = hypot(R[0] - x, R[1] - y);
  if (a < r && b < r && hypot(L[0] - R[0], L[1] - R[1]) < RULE.pair) return 3;
  return a < r || b < r ? 2 : min(a, b) < r + RULE.tip ? 1 : 0;
}

// A shot from the spot to (x, y) on the goal line, T seconds in the air, with drag, curl (m/s² to the side) and knuckle (a wobble that changes its mind). Kept as samples 1/120 s apart
const H = 1 / 120, DRAG = 0.008, P0 = [0, RULE.ball, -RULE.dist];
export function shot(x, y, T, { curl = 0, knuckle = 0, phase = 0 } = {}) {
  const want = [x, y, 0], v = [(x - P0[0]) / T, (y - P0[1]) / T + (9.81 * T) / 2, RULE.dist / T], n = Math.ceil((T + 0.7) / H), path = new Float32Array(n * 3);
  const fly = () => {
    let px = P0[0], py = P0[1], pz = P0[2], [vx, vy, vz] = v;
    for (let i = 0; i < n; i++) {
      path[i * 3] = px; path[i * 3 + 1] = py; path[i * 3 + 2] = pz; const u = i * H, s = DRAG * sqrt(vx * vx + vy * vy + vz * vz), side = curl + (knuckle ? knuckle * sin((u / T) * 3 * PI + phase) * min(1, u / (T * 0.3)) : 0);
      vx += (side - s * vx) * H; vy += (-9.81 - s * vy) * H; vz -= s * vz * H; px += vx * H; py += vy * H; pz += vz * H;
      if (py < RULE.ball && vy < 0) { py = RULE.ball; vy *= -0.45; vx *= 0.9; vz *= 0.9; }
      if (pz > 0.85 && vz > 0) { vz *= -0.12; vx *= 0.3; vy *= 0.3; pz = 0.85; } // the net
    }
  };
  const at = (u, o = [0, 0, 0]) => { const i = clamp(u / H, 0, n - 1.001), j = i | 0, k = i - j; for (let c = 0; c < 3; c++) o[c] = mix(path[j * 3 + c], path[j * 3 + 3 + c], k); return o; };
  const p = [0, 0, 0]; for (let pass = 0; pass < 7; pass++) { fly(); at(T, p); v[0] += (want[0] - p[0]) / T; v[1] += (want[1] - p[1]) / T; v[2] += (want[2] - p[2]) / T; }
  fly(); return { x, y, T, curl, knuckle, at };
}

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); this.linger = 3; this.level = null; this.balls = []; this.q = 0; this.n = 0; this.next = 1.2; this.cur = null;
    this.p = Array.from({ length: this.seats }, () => ({ pts: 0, held: 0, pushed: 0, tipped: 0, in: 0, dives: 0, glove: { L: [-0.3, 0.77], R: [0.3, 0.77] }, x: 0, crouch: 0, live: true, dive: { dir: 0, t0: -9 }, armed: true, past: [] }));
    // the sixteen shots are drawn now, the same for both
    this.plan = []; let n = 0;
    for (const k of PLAN) { const two = k === 'd', first = this.draw(n++, k); this.plan.push(two ? [first, this.draw(n++, k, first.x)] : [first]); }
  }
  draw(n, kind, other) {
    const R = this.rand, f = n / (RULE.shots - 1), s = other === undefined ? (R() < 0.5 ? -1 : 1) : -sign(other || 1), wide = mix(1.45, 2.05, f);
    // the second ball of a pair stays within reach: there is no time to get up and dive again
    let x = s * (R() < 0.14 ? R() * 0.45 : mix(0.55, other === undefined ? wide : 1.1, R())), y = R() < 0.3 ? mix(0.16, 0.6, R()) : mix(0.6, mix(1.7, 2.12, f), R());
    // nobody shoots at hands that are only hanging there
    for (const h of ['L', 'R']) { const [gx, gy] = glove(...REST[h], 0, 0, 0), need = RULE.glove + RULE.ball + RULE.tip + 0.14, d = hypot(x - gx, y - gy); if (d < need) { y = gy + need * (R() < 0.7 ? 1 : -1); if (y < RULE.ball) y = gy + need; } }
    const roll = R(), curl = n > 4 && roll < 0.22 ? s * (R() < 0.5 ? 1 : -1) * mix(2.5, 5, R()) : 0, knuckle = !curl && n > 7 && roll < 0.4 ? mix(3, 5.5, R()) : 0;
    const T = mix(RULE.flight[0], RULE.flight[1], f) * (kind === 'd' ? 1.1 : 1);
    return { n, kind, x, y, T, curl, knuckle, phase: R() * 6.3, mult: kind === 'x' ? 2 : 1 };
  }
  // the next ball, or pair: the run-up begins
  runUp() {
    const set = this.plan[this.q++], honest = this.rand() < mix(RULE.honest[0], RULE.honest[1], clamp(((this.level ?? 0.5) - 0.15) / 1.05, 0, 1)); let tk = this.t + RULE.run;
    set.forEach((s, i) => {
      if (s.kind === 'f') tk += RULE.feint; if (i) tk += RULE.double;
      const side = sign(s.x) || 1, b = { ...s, path: shot(s.x, s.y, s.T, s), t0: i ? tk - RULE.double : this.t, tk, at: tk + s.T, side: honest ? side : -side, second: i > 0, res: this.p.map(() => null), kicked: false };
      this.balls.push(b);
    });
    this.cur = this.balls[this.balls.length - set.length]; this.emit('runup', { n: set[0].n, kind: set[0].kind });
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return;
    this.p.forEach((c, i) => this.keep(c, i, inputs[i]));
    for (const b of this.balls) {
      if (!b.kicked && this.t >= b.tk) { b.kicked = true; this.n = b.n + 1; this.emit('kick', { n: b.n, ball: b, power: (RULE.flight[0] - b.T) / (RULE.flight[0] - RULE.flight[1]) }); }
      // the gloves look as if they had it: heard and seen at once. What it was worth is told when the late pictures are in
      if (!b.met && this.t >= b.at) { b.met = this.p.map((c, i) => c.live && verdict(c.glove.L, c.glove.R, b.x, b.y, this.aid[i]) > 1); b.met.forEach((on, i) => on && this.emit('touch', { who: i, x: b.x, y: b.y })); }
      if (!b.done && this.t >= b.at + RULE.late) { b.done = true; this.p.forEach((c, i) => this.judge(b, c, i, inputs[i])); }
    }
    if (this.q < this.plan.length) { if (this.balls.every((b) => b.done && this.t > b.at + RULE.rest) && this.t >= this.next) this.runUp(); }
    else if (this.balls.every((b) => b.done && this.t > b.at + 1.4)) this.finish();
    while (this.balls.length && this.t > this.balls[0].at + 2.5) this.balls.shift();
  }
  // where this keeper's gloves are now, and what has to be remembered of it
  keep(c, i, q) {
    const lag = q.lag ?? RULE.lag, x = q.fine.x, D = RULE.dive; c.live = q.live !== false; c.x = c.live ? x : 0; c.crouch = c.live ? q.crouch ?? 0 : 0;
    if (abs(c.x) < D.off) c.armed = true;
    if (c.armed && abs(c.x) > D.on && this.t - c.dive.t0 > D.end) { c.armed = false; c.dive = { dir: sign(c.x), t0: this.t - lag }; c.dives++; this.emit('dive', { who: i, dir: c.dive.dir }); }
    const d = c.dive.dir * stretch(this.t - c.dive.t0);
    for (const h of ['L', 'R']) { const q2 = c.live ? q.fine.at(h, 0) : { x: REST[h][0], y: REST[h][1] }; glove(q2.x, q2.y, c.x, c.crouch, d, c.glove[h]); }
    c.past.push({ t: this.t, x: c.x, crouch: c.crouch, live: c.live, L: [...c.glove.L], R: [...c.glove.R] }); while (c.past[0].t < this.t - 0.8) c.past.shift();
  }
  // the gloves of this keeper at moment t of the past
  seen(c, q, t) {
    const lag = q.lag ?? RULE.lag, at = (when) => { let k = c.past.length - 1; while (k > 0 && c.past[k - 1].t >= when - 1e-6) k--; return c.past[k]; };
    if (!lag) return at(t); // keys and the computer: they were where they were drawn
    const s = at(t + lag), d = c.dive.dir * stretch(t - c.dive.t0), out = { live: s.live, L: [0, 0], R: [0, 0] };
    for (const h of ['L', 'R']) { const p = s.live ? q.fine.at(h, t - this.t) : { x: REST[h][0], y: REST[h][1] }; glove(p.x, p.y, s.x, s.crouch, d, out[h]); }
    return out;
  }
  judge(b, c, i, q) {
    const s = this.seen(c, q, b.at), how = s.live ? verdict(s.L, s.R, b.x, b.y, this.aid[i]) : 0, pts = RULE.pts[how] * b.mult; b.res[i] = { how, L: [...s.L], R: [...s.R], dive: c.dive.dir * stretch(b.at - c.dive.t0) }; c.pts += pts;
    c[['in', 'tipped', 'pushed', 'held'][how]]++; this.emit(how ? 'save' : 'goal', { who: i, how, pts, x: b.x, y: b.y, ball: b, near: min(hypot(s.L[0] - b.x, s.L[1] - b.y), hypot(s.R[0] - b.x, s.R[1] - b.y)) });
  }
  hud() { const [a, b] = this.p.map((c) => c.pts), last = this.q >= this.plan.length; return { a, b, mid: `${this.n}/${RULE.shots}`, note: last ? vi`Quả cuối nhân đôi` : vi`Quả sút` }; }
  cue(i) {
    const c = this.p[i], b = this.balls.find((x) => x.kicked && !x.done && this.t < x.at); if (this.q > 4 && !(c.in > 3 && !c.dives)) return null;
    if (c.in > 3 && !c.dives && this.q <= 9) return { icon: 'dive', word: vi`Góc xa thì bay người!`, kind: b ? 'now' : '' };
    if (this.q > 2) return null;
    return b ? { icon: 'wide', word: vi`Đưa hai tay đón bóng!`, kind: 'now' } : { icon: 'still', word: vi`Nhìn hông người sút`, kind: '' };
  }
  result() {
    const P = this.p, [a, b] = P, value = a.pts * 260 + a.held * 150, saves = (c) => c.held + c.pushed + c.tipped, both = (f) => `${f(a)} : ${f(b)}`, winner = a.pts === b.pts ? null : +(b.pts > a.pts), sub = vi`Bắt luân lưu, hội xuân Sa Pa`, big = `${a.pts} : ${b.pts}`;
    if (this.solo) return { value: saves(a) ? value : 0, big, sub, winner, stars: stars(value, 5000, 8500), rows: [[vi`Bắt dính`, a.held], [vi`Đẩy bóng ra`, a.pushed], [vi`Sượt cột`, a.tipped], [vi`Thủng lưới`, a.in], [vi`Bay người`, a.dives], [vi`Điểm`, dots(saves(a) ? value : 0)]], stats: [[a.held, vi`quả bắt dính`], [a.dives, vi`lần bay người`], [dots(saves(a) ? value : 0), vi`điểm`]] };
    return { value: saves(a) ? value : 0, big, sub, winner, stars: stars(max(a.pts, b.pts) * 280, 5000, 8500), rows: [[vi`Bắt dính`, both((c) => c.held)], [vi`Đẩy bóng ra`, both((c) => c.pushed)], [vi`Sượt cột`, both((c) => c.tipped)], [vi`Thủng lưới`, both((c) => c.in)], [vi`Bay người`, both((c) => c.dives)]], stats: [[big.replaceAll(' ', ''), vi`điểm`], [both((c) => c.held).replaceAll(' ', ''), vi`bắt dính`]] };
  }
}

const gauss = (r) => sqrt(-2 * log(r() + 1e-9)) * cos(6.283 * r()), toward = (v, to, by) => v + clamp(to - v, -by, by);
const hands = (m) => ({ L: { x: m.x - m.gap, y: m.y }, R: { x: m.x + m.gap, y: m.y } });
const made = (m) => { const H = hands(m); return { live: true, lag: 0, hx: m.x, hy: m.y, hand: H, fine: fineOf({ L: H.L, R: H.R, x: m.body }), crouch: m.crouch, ev: [] }; };

// The other keeper. It sees what a person sees: the run-up and the hips before the kick, the ball after it, and it needs a moment and then has to move its hands there. skill 0..1.2
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, x: 0, y: -0.8, gap: 0.5, body: 0, crouch: 0, plans: new Map() }); }
  input(G, i, dt) {
    if (i === 1 && G.solo) G.level = this.skill; // the shooter is more honest to somebody who chose an easy computer
    const k = clamp(this.skill / 1.2, 0, 1), R = this.rand, b = G.balls.find((q) => !q.done && G.t < q.at + 0.05 && G.t > q.tk - 0.35);
    let tx = 0, ty = -0.55, gap = 0.55, body = 0, crouch = 0.1;
    if (b) {
      let p = this.plans.get(b.n); if (!p) this.plans.set(b.n, (p = { react: mix(0.46, 0.1, k) + R() * mix(0.16, 0.03, k), ex: gauss(R) * mix(0.55, 0.07, k), ey: gauss(R) * mix(0.4, 0.06, k), fooled: R() < mix(0.4, 0, k) }));
      const seen = G.t - b.tk; let X = null, Y = 1.1;
      if (seen > p.react) { X = b.x + p.ex - b.curl * b.T * b.T * 0.2 * (1 - k); Y = b.y + p.ey; }
      else if (p.fooled && seen > -0.2) X = b.side * 1.5; // went early on the shooter's word
      if (X !== null) {
        const far = abs(X) > 1.2, d = far ? sign(X) : 0; body = far ? d * 0.9 : clamp(X / RULE.k * 0.3, -0.4, 0.4); gap = 0.2; crouch = Y < 0.6 ? 0.9 : 0;
        tx = (X - d * RULE.dive.reach) / RULE.k - clamp(body, -0.6, 0.6); ty = clamp((Y - RULE.y + RULE.sink * crouch - (far ? 0.12 : 0)) / RULE.k, -1.8, 1.9);
      }
    }
    const v = mix(3.5, 11, k) * dt; this.x = toward(this.x, clamp(tx, -1.9, 1.9), v); this.y = toward(this.y, ty, v); this.gap = toward(this.gap, gap, v); this.body = toward(this.body, body, mix(3, 7, k) * dt); this.crouch = approach(this.crouch, crouch, 12, dt);
    return made(this);
  }
}

// ← → move the hands to that side; held a quarter of a second or more, the keeper dives there. ↑ high, ↓ low
export function keys(K, dt, mem) {
  const side = !!K.r - !!K.l, tall = !!K.u - !!K.d; mem.side = side === mem.was ? (mem.side ?? 0) + dt : 0; mem.was = side;
  const go = (name, to, rate) => (mem[name] = approach(mem[name] ?? to, to, rate, dt));
  return made({ x: go('x', side * 1.65, 24), y: go('y', tall > 0 ? 1.45 : tall < 0 ? -1.55 : side ? -0.1 : -0.8, 24), gap: go('gap', side || tall ? 0.22 : 0.5, 20), body: go('body', side && mem.side > 0.25 ? side * 0.95 : 0, 18), crouch: go('crouch', tall < 0 ? 0.9 : 0, 18) });
}
