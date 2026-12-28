// Two people in one dugout canoe, down a winding river. Whoever swings an arm over the shoulder pulls the paddle on that side; the rest is what the water does with the boat.
// Seats: 0 = the bow (upper picture), 1 = the stern (lower picture). Frame: s metres down the river, x metres to the right, th the heading, positive to the right.
import { vi } from '../lang.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
const { sin, cos, abs, sign, min, max, hypot, atan2, atan, sqrt, ceil, round } = Math;
export const RULE = {
  path: 286, limit: 150, learn: 64, // metres to the finish, seconds at most; up to `learn` metres the boat leans and warns, but does not capsize
  long: 2.5, // half the length of the boat
  // A stroke pushes for `pull` seconds. The blade is `side` metres off the middle line, so it turns the boat AWAY from its side. It also drags its own end of the boat a little towards itself (`draw`): that helps the stern to turn and works against the bow. seat: metres from the middle.
  // The point the boat turns around moves forward with speed (`ahead`), so the longer lever is always at the stern. Real canoes: paddling.com and C. Burchill on the centre of lateral resistance
  push: 0.52, pull: 0.32, rest: 0.3, side: 0.55, draw: 0.045, seat: [1.75, 1.75], ahead: 0.1, inertia: 1.5,
  drag: [0.13, 0.14], slide: 3.2, turn: 1.45, // resistance of the water: forwards (linear, squared), sideways (a hull hardly slides), and against turning
  window: 0.24, unison: 0.42, // two strokes this close together are one: the boat gets this much more
  roll: { push: 1.75, back: 9, calm: 3.4, warn: 0.36, over: 0.55 }, flip: 2.8, // leaning over the side one paddles on, radians; how long it takes to get back into a capsized boat
  flow: [0.9, 2.3], // the river's own speed: usually, and in the rapids
  // From easy to hard, [at the first gate, at the last one]: metres from gate to gate, half the width of a gate, how far beside the middle it stands. The first gate is straight ahead. rocks: from which gate on there is one in every gap
  gates: 9, first: 36, gap: [32, 24], gate: [3, 1.7], aside: [1.2, 2.6], lights: 5, reach: 0.75, rocks: 4,
  pts: { gate: 550, streak: 120, light: 50, unison: 10, second: 15, dry: 500 },
};
const smooth = (v, a, b) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// The river: where its middle runs, how wide it is, how fast it flows
export class River {
  constructor(rand) { this.a = rand() * 6.28; this.b = rand() * 6.28; this.dir = rand() < 0.5 ? -1 : 1; const L = RULE.path; this.fast = [[L * 0.5, L * 0.58, 0.5], [L * 0.76, L * 0.86, 1]]; } // from, to, how wild: the first rapids are only half as fast
  bend(s) { return this.dir * smooth(s, 8, 45) * mix(0.3, 1, smooth(s, 40, 170)) * (1 - 0.8 * smooth(s, RULE.path - 14, RULE.path + 14)) * (5.6 * sin(s / 20 + this.a) + 1.5 * sin(s / 11 + this.b)); }
  mid(s) { return this.bend(s); }
  way(s) { return atan((this.mid(s + 0.5) - this.mid(s - 0.5))); } // the direction it runs in
  rapid(s) { return max(...this.fast.map(([a, b, k]) => k * smooth(s, a - 5, a + 3) * (1 - smooth(s, b - 3, b + 5)))); }
  half(s) { return mix(6.4, 5.4, this.rapid(s)) + 3 * smooth(s, RULE.path - 6, RULE.path + 10); }
  flow(s) { return mix(...RULE.flow, this.rapid(s)); }
}
function course(river, rand) {
  const { gates: N, first, gap, gate, aside } = RULE, gates = [], lights = [], rocks = []; let side = rand() < 0.5 ? -1 : 1;
  for (let i = 0, s = first; i < N; i++) { const k = i / (N - 1), off = i ? side * mix(...aside, k) * (0.55 + 0.45 * rand()) : 0; if (rand() < 0.75) side = -side; gates.push({ i, s, x: river.mid(s) + off, off, w: mix(...gate, k), gold: i === N - 1, got: null, t: 0 }); s += mix(...gap, i / (N - 2)); }
  for (let i = 0; i < N; i++) { const a = gates[i - 1] ?? { s: 4, x: 0, off: 0 }, b = gates[i], n = RULE.lights; for (let j = 1; j <= n; j++) { const k = j / (n + 1), s = mix(a.s, b.s, k); lights.push({ s, x: river.mid(s) + mix(a.off, b.off, k * k * (3 - 2 * k)), got: null, t: 0 }); } }
  // rocks never stand on the line between two gates, but on the far side of it, where a boat goes that turns too late or too much
  for (let i = RULE.rocks; i < N; i++) { const a = gates[i - 1], b = gates[i], k = 0.35 + rand() * 0.3, s = mix(a.s, b.s, k), line = mix(a.off, b.off, k), r = 0.65 + rand() * 0.35, d = line > 0.4 ? -1 : line < -0.4 ? 1 : rand() < 0.5 ? -1 : 1, off = line + d * (2.6 + r + rand() * 0.7); if (abs(off) < river.half(s) - 0.4) rocks.push({ s, x: river.mid(s) + off, r }); }
  return { gates, lights, rocks };
}

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); this.river = new River(this.rand); Object.assign(this, course(this.river, this.rand), { left: RULE.limit, s: 0, x: 0, th: 0, u: 0, w: 0, r: 0, phi: 0, om: 0, wet: 0, seat: [0, 1].map(() => ({ side: 1, t: 9, at: -9, power: 0.5, pair: true, n: 0, count: [0, 0] })), next: 0, passed: 0, streak: 0, best: 0, lit: 0, unison: 0, together: 0, most: 0, flips: 0, bumps: 0, bankAt: -9, warnAt: -9, score: 0, home: false, hurried: false, fast: false, told: 0, linger: 3.6 });
  }
  who(i) { return this.solo ? 1 - i : i; } // alone one sits at the stern, where the steering is done, and the computer sets the pace in front
  end(l) { return { s: this.s + cos(this.th) * l, x: this.x + sin(this.th) * l }; } // a point of the boat, l metres in front of its middle
  // what has to be done next: how far the bow has to turn to point through the gate after it, radians, positive to the right
  get need() {
    const g = this.gates.find((q) => q.s > this.s + 1.2) ?? { s: this.s + 9, x: this.river.mid(this.s + 9) }, far = max(3.5, g.s - this.s), after = this.gates[g.i + 1], k = after ? clamp(1 - (g.s - this.s) / 7, 0, 0.6) : 0, x = mix(g.x, after?.x ?? g.x, k), dist = mix(far, (after?.s ?? g.s) - this.s, k), flow = this.river.flow(this.s) * sin(this.river.way(this.s)), go = max(1.6, this.u + this.river.flow(this.s));
    return { gate: g, turn: clamp(atan2(x - this.x, dist) - (flow / go) * 0.6 - this.th - this.r * 0.55 - this.w * 0.05, -1.2, 1.2) };
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return; this.away = inputs.some((q) => q.live === false);
    const all = inputs.flatMap((inp, i) => inp.ev.filter((e) => e.k === 'circle').map((e) => ({ k: this.who(i), side: e.hand === 'L' ? -1 : 1, at: this.t - e.age, power: e.power ?? 0.5 }))).sort((a, b) => a.at - b.at); if (this.wet <= 0) for (const f of all) this.stroke(f);
    for (let left = dt; left > 1e-6; left -= 1 / 60) this.float(min(left, 1 / 60)); this.collect();
    this.left = max(0, RULE.limit - this.t); if (!this.hurried && this.left <= 10) { this.hurried = true; this.emit('hurry'); }
    if (this.s >= RULE.path) { this.home = true; const pts = round(this.left * RULE.pts.second) + (this.flips || this.bumps ? 0 : RULE.pts.dry); this.score += pts; this.emit('home', { pts }); this.finish(); } else if (this.left <= 0) this.finish();
  }
  stroke({ k, side, at, power }) {
    const p = this.seat[k], o = this.seat[1 - k]; if (at - p.at < RULE.rest) return; Object.assign(p, { side, at, power, t: 0, pair: false, n: p.n + 1 }); p.count[side > 0 ? 1 : 0]++; this.emit('stroke', { seat: k, side, power });
    if (!o.pair && abs(at - o.at) <= RULE.window) { p.pair = o.pair = true; this.together++; this.unison++; this.most = max(this.most, this.together); this.u += RULE.push * RULE.unison; this.score += RULE.pts.unison; this.emit('unison', { n: this.together, same: o.side === side }); } else if (at - o.at > RULE.window && !o.pair && o.n) this.together = 0;
  }
  float(dt) {
    const R = RULE, { roll } = R; let ax = 0, ay = 0, tau = 0, tip = 0; if (this.wet > 0) { this.wet -= dt; this.th = approach(this.th, this.river.way(this.s), 2, dt); this.phi = approach(this.phi, 0, 5, dt); this.om = 0; if (this.wet <= 0) this.emit('back'); }
    const shift = min(0.6, max(0, this.u) * R.ahead);
    this.seat.forEach((p, k) => { p.t += dt; if (p.t > R.pull || this.wet > 0) return; const f = (R.push * (0.85 + 0.3 * p.power)) / R.pull, d = f * R.draw * p.side, lever = k ? -(R.seat[1] + shift) : R.seat[0] - shift; ax += f; ay += d; tau += -p.side * f * R.side + d * lever; tip += p.side * f; });
    const turn = this.r * dt, u = this.u; this.u += (ax + this.r * this.w - R.drag[0] * u - R.drag[1] * u * abs(u)) * dt; this.w += (ay - this.r * u - R.slide * this.w) * dt; this.r += (tau / R.inertia - R.turn * this.r) * dt;
    this.th += turn; const way = this.river.way(this.s), off = this.th - way; this.r -= off * 0.35 * dt; if (abs(off) > 0.75) this.r -= sign(off) * (abs(off) - 0.75) * 12 * dt; // the current swings a boat round that lies across the river
    this.om += (tip * roll.push - roll.back * this.phi - roll.calm * this.om) * dt; this.phi += this.om * dt; if (this.s < R.learn) this.phi = clamp(this.phi, -roll.over, roll.over);
    const V = this.river.flow(this.s) * (this.wet > 0 ? 0.6 : 1), c = cos(this.th), n = sin(this.th); this.s = max(-1, this.s + (this.u * c - this.w * n + V * cos(way)) * dt); this.x += (this.u * n + this.w * c + V * sin(way)) * dt;
    this.banks(dt); this.stones(); if (this.wet <= 0 && abs(this.phi) > roll.over && !this.away) this.capsize();
    if (abs(this.phi) > roll.warn && this.wet <= 0 && this.t - this.warnAt > 2.5) { this.warnAt = this.t; this.emit('tilt', { side: sign(this.phi) }); }
  }
  capsize() { this.flips++; this.wet = RULE.flip; this.u *= 0.25; this.w = this.r = 0; this.together = 0; this.streak = 0; this.emit('flip', { side: sign(this.phi) }); }
  banks(dt) {
    for (const l of [RULE.long, -RULE.long]) {
      const e = this.end(l), off = e.x - this.river.mid(e.s), lim = this.river.half(e.s) - 0.55, deep = abs(off) - lim; if (deep <= 0) continue; const n = sign(off); this.x -= n * deep * 0.55; this.r -= n * sign(l) * min(0.5, deep * 3) * (l > 0 ? 14 : 5) * dt; const out = this.w * cos(this.th) + this.u * sin(this.th - this.river.way(this.s)); if (out * n > 0) this.w -= out * 0.5; this.u *= 1 - min(0.5, 1.1 * dt);
      if (out * n > 0.35 && this.t - this.bankAt > 1.4) { this.bankAt = this.t; this.emit('bank', { side: n, end: sign(l) }); }
    }
  }
  stones() {
    for (const q of this.rocks) {
      if (abs(q.s - this.s) > RULE.long + q.r + 0.5 || this.t < (q.free ?? 0)) continue; const c = cos(this.th), n = sin(this.th), l = clamp((q.s - this.s) * c + (q.x - this.x) * n, -RULE.long, RULE.long), e = this.end(l), dx = e.x - q.x, ds = e.s - q.s, d = hypot(dx, ds) || 0.01, deep = q.r + 0.42 - d; if (deep <= 0) continue;
      const nx = dx / d, ns = ds / d, side = sign(nx * c - ns * n) || 1; this.x += nx * deep; this.s += ns * deep; const hard = this.u > 0.8 || this.river.rapid(this.s) > 0.5; q.free = this.t + 2.5; // one knock, then the water carries the boat past: nobody stays pinned to a rock
      this.r += (side * l * 0.45) / RULE.inertia; this.w += side * 0.9; this.u *= 0.3; if (!this.away) this.bumps++; this.om += side * (hard ? 1.1 : 0.5); this.together = 0; this.emit('rock', { x: q.x, s: q.s, hard });
    }
  }
  collect() {
    const paddled = this.seat.some((p) => this.t - p.at < 5), dry = this.wet <= 0, P = RULE.pts; // a boat that nobody paddles wins nothing
    for (let g; (g = this.gates[this.next]) && this.s >= g.s; this.next++) { g.t = this.t; g.got = paddled && dry && abs(this.x - g.x) < g.w + 0.15; if (g.got) { this.passed++; this.streak++; this.best = max(this.best, this.streak); const pts = P.gate * (g.gold ? 2 : 1) + P.streak * (this.streak - 1); this.score += pts; this.emit('gate', { i: g.i, gold: g.gold, streak: this.streak, pts }); } else if (!this.away) { this.streak = 0; this.emit('miss', { i: g.i }); } }
    this.lights.forEach((q, i) => { if (q.got || abs(q.s - this.s) > RULE.long + 1 || !paddled || !dry) return; const c = cos(this.th), n = sin(this.th), l = clamp((q.s - this.s) * c + (q.x - this.x) * n, -RULE.long, RULE.long), e = this.end(l); if (hypot(e.x - q.x, e.s - q.s) < RULE.reach) { q.got = true; q.t = this.t; this.lit++; this.score += P.light; this.emit('light', { i, n: this.lit }); } });
    const fast = this.river.rapid(this.s + 5) > 0.3; if (fast && !this.fast) this.emit('rapid'); this.fast = fast;
    const news = [this.gates[0]?.s + 3, this.rocks[0]?.s - 16][this.told]; if (this.s >= news) this.emit('lesson', { n: this.told++ }); // each new thing is announced once, just before it is needed: steering, then rocks
  }
  hud() { return { mid: vi`${this.passed} cổng`, note: this.together > 3 ? vi`${this.together} nhịp đều` : vi`còn ${ceil(this.left)} giây`, bar: clamp(this.s / RULE.path, 0, 1) }; }
  cue(i) {
    if (this.over) return null; const k = this.who(i), p = this.seat[k], turn = this.need.turn; if (this.wet > 0) return { icon: 'still', word: vi`Leo lên thuyền…`, kind: 'stop' };
    if (abs(this.phi) > RULE.roll.warn) return { icon: this.phi > 0 ? 'oar-l' : 'oar-r', word: vi`Nghiêng quá! Đổi bên!`, kind: 'stop' };
    if (p.n < 3) return { icon: 'oar-r', word: vi`Quay tay qua vai!`, kind: 'now' };
    if (this.t - (this.hint?.t ?? -9) > 0.7) this.hint = { t: this.t, d: abs(turn) > 0.24 ? sign(turn) : 0 }; return this.hint.d ? (this.hint.d > 0 ? { icon: 'oar-l', word: vi`Chèo bên trái`, kind: 'now' } : { icon: 'oar-r', word: vi`Chèo bên phải`, kind: 'now' }) : null; // stays for a moment, or it would flicker
  }
  result() {
    const s = round(this.score), N = RULE.gates; return { value: s, big: vi`${this.passed} cổng`, sub: vi`Chèo thuyền độc mộc trên sông`, winner: null, stars: stars(s, 6000, 10500), rows: [[vi`Điểm`, dots(s)], [vi`Cổng tre`, vi`${this.passed} trên ${N}`], [vi`Đèn hoa đăng`, this.lit], [vi`Nhịp chèo đều`, this.unison], [vi`Va đá, lật thuyền`, vi`${this.bumps} lần, ${this.flips} lần`], this.home ? [vi`Thời gian`, vi`${round(this.t)} giây`] : [vi`Quãng đường`, vi`${round(max(0, this.s))} mét`]], stats: [[`${this.passed}/${N}`, vi`cổng tre`], [this.lit, vi`đèn hoa đăng`], [dots(s), vi`điểm`]] };
  }
}

// Plays through the same inputs as a person: keeps a rhythm, looks where the next gate is, and picks the side. In front of a person who is alone it falls in with every stroke they make. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, go: null, side: 1, seen: 0, aim: 0, aimAt: -9, beat: 0 }); }
  noise() { const r = this.rand; return r() + r() + r() - 1.5; } // about -1..1, mostly small
  input(G, i, dt) {
    const k = G.who(i), slack = 1 - this.skill, mate = G.seat[1 - k], every = mix(0.66, 1.05, slack); if (G.over || G.t === 0) { this.go = null; this.seen = 0; this.beat = 0; return { ev: [] }; } if (G.wet > 0) return { ev: [] };
    if (G.t - this.aimAt > 0.35 + slack * 0.5) { this.aimAt = G.t; this.aim = this.noise() * slack * 0.7; }
    if (G.solo && k === 0) { if (mate.n > this.seen) { this.seen = mate.n; this.go = mate.at + 0.09 + abs(this.noise()) * 0.05; } } else if (this.go === null) { const n = Math.floor(G.t / every) + 1; if (n > this.beat) { this.beat = n; this.go = n * every + this.noise() * (0.05 + 0.16 * slack); } }
    if (this.go === null || G.t < this.go) return { ev: [] }; const age = clamp(G.t - this.go, 0, 0.3); this.go = null;
    const e = G.need.turn + this.aim, hard = abs(e) > (k ? 0.07 : 0.2); let side = hard ? -sign(e) : k || G.solo ? -mate.side : abs(e) > 0.03 ? -sign(e) : this.side; if (G.solo && !k && mate.side === sign(e)) side = -mate.side; // it never turns the boat against the person who steers, and never does the turning for them
    this.side = side; return { ev: [{ k: 'circle', hand: side < 0 ? 'L' : 'R', age, power: 0.35 + this.rand() * 0.4 }], energy: 2 };
  }
}
// ← and → pull on that side
export function keys(K) { return { ev: ['l', 'r'].filter((k) => K.hits.includes(k)).map((k) => ({ k: 'circle', hand: k.toUpperCase(), age: 0, power: 0.6 })) }; }
