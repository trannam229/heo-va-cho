// Khiêng trứng: two people, one plank, one giant egg. Your hands are your end of the plank. Roll the egg to the chicks, lift it over the branches, slip it under the lanterns.
import { vi } from '../lang.js';
import { Round, approach, clamp, dots, mix, secs, stars } from './base.js';
const { abs, sign, sin, tan, max, min, PI } = Math;
// Along the plank the egg is at p: -1 the left end, 0 the middle, 1 the right end. An end is at h: -1 down, 0 level, 1 up. Hand heights are in shoulder widths, distances on the path in metres.
export const RULE = {
  tilt: (14 * PI) / 180, grip: 1.36, half: 1.95, base: 0.95, R: 11, speed: 1.2, // steepest plank; where the hands hold it, half its length and its height; the path is the rim of a wheel this big, turning this fast
  reach: 0.55, slack: 0.03, calm: 6, lull: 0.08, high: 0.35, low: -1.1, // hands this far above their middle put the end all the way up; trembling this small moves nothing; the middle follows the player this slowly, only while the egg rolls slower than `lull` (else it would fight whoever is steering), and stays between these heights
  rest: -1.2, tired: 4, blind: 0.5, under: 2.2, // hands hanging below `rest` for `tired` seconds, or out of the picture for `blind`: that end goes level by itself. A hand that sank out of the bottom of the picture is still low: somebody sitting close to a laptop does that all the time
  push: [0.54, 0.41], drag: [0.7, 0.25], grab: [0.04, 0.02], dip: [0.2, 0.03], ripe: 40, // slope, air, friction, and the hollow in the middle, from the start to second `ripe`: always at least 2.5 s from the middle to the end
  edge: 0.7, hold: 0.12, light: 0.1, heavy: 1.35, away: 1.5, safe: 2, // how long the egg wobbles on the end, how long the slope must point back to save it, how steeply for an egg that crept there, and for one that came rushing, how long the goose has it, how long the hollow is deep after that
  touch: 0.17, stay: 8, chick: 240, more: 80, gold: 260, pass: 400, first: 100, drop: 300, // how near the egg must come to a chick and how long that one waits; points for a chick, for every one before it without a fall (up to 8), for one in a straw hat, for passing an obstacle; what the first fall costs, and every other
  up: 0.35, down: -0.3, brush: [0.6, 0.25], // how high or low the plank must be over a branch or under lanterns, and how long it may brush them: longer the first time
  chickrun: 0.13, hatch: 10, // how hard the circus chick pushes, in the last seconds, when all points count double
};
const RISE = RULE.grip * tan(RULE.tilt);
export const PATH = [['branch', 15.5, 0.2], ['garland', 23.5, -0.2], ['branch', 30.5, RULE.up], ['garland', 37, RULE.down]]; // what comes along, when it is under the middle, and how high the plank must be there: the first two ask for less
export const BRIDGE = [17.5, 27.5]; // seconds: the rope bridge sways

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: 50 }); this.linger = 4.2;
    this.ends = [0, 1].map(() => ({ mid: null, y: null, h: 0, fresh: 1.4, low: 9, blind: 9, idle: true }));
    this.egg = { state: 'air', p: 0, v: 0, t: 1.35, safe: 3, back: 0 }; this.chick = null; this.next = 0.9; this.side = this.rand() < 0.5 ? -1 : 1;
    Object.assign(this, { score: 0, chicks: 0, streak: 0, best: 0, falls: 0, saves: 0, cleared: 0, seen: 0, runner: null });
    this.path = PATH.map(([k, at, need], n) => ({ k, at, need, n, x: 99, warned: false, brush: 0, met: false, hit: false, done: false }));
  }
  get h() { return this.ends.map((e) => e.h); }
  // -1..1: how steep the plank is, positive when the egg rolls to the right
  get slope() { return clamp((this.ends[0].h - this.ends[1].h) / 2, -1, 1); }
  // how high the plank is at x metres from the middle, in the same units as an end
  at(x) { const [a, b] = this.h; return (a + b) / 2 + (((b - a) / 2) * x) / RULE.grip; }
  // how far the plank at x is from getting past o: 0 or less is fine. Everything stands on the rim of a wheel, so a branch at the side is a little lower
  miss(o, x) { return o.k === 'branch' ? o.need - (x * x) / (2 * RULE.R) / RISE - this.at(x) : this.at(x) - o.need; }
  // held as it is now, the plank gets past o: over a branch even at the spot where the rim comes closest, under lanterns with the egg where it is
  fits(o) { return this.miss(o, o.k === 'branch' ? clamp(this.slope * RULE.R * tan(RULE.tilt), -RULE.half, RULE.half) : this.egg.p * RULE.half) <= 0; }
  // what comes next on the path, close enough to matter
  get ahead() { return this.path.find((o) => o.warned && !o.done && !o.hit) ?? null; }

  // Turns one player's hands into an end of the plank; alone, the two hands are the two ends. The scene calls this in the countdown too, so the plank is alive before the start.
  feel(i, inp, dt) {
    if (this.solo && i) return; const { L, R } = inp.hand, ok = (q) => inp.live && q.seen !== false, [a, b] = this.ends;
    const own = this.solo ? [[a, L.y, ok(L)], [b, R.y, ok(R)]] : [[this.ends[i], ok(L) === ok(R) ? inp.hy : (L.y + R.y) / 2, inp.hy !== null && (ok(L) || ok(R))]]; // one hand out of the picture must not make the average jump
    const gone = own.map(([E, y, seen]) => this.look(E, y, seen, inp.live, dt)).includes(true); for (const [E, , seen] of own) this.move(E, seen, gone || E.low > RULE.tired, inp.mid, dt); // nobody carries a plank with one hand
  }
  // sees a hand, or misses it; true when it has been hanging or out of the picture for so long that nobody is carrying at all
  look(E, y, seen, live, dt) {
    if (seen) {
      E.blind = 0; E.low = y < RULE.rest ? E.low + dt : y > RULE.rest + 0.1 ? 0 : E.low;
      E.y = E.y === null ? y : clamp(E.y, y - RULE.slack, y + RULE.slack); // a slack rope between hand and plank: the camera's trembling never reaches the egg
    } else if ((E.blind += dt) > 1 && !live) Object.assign(E, { mid: null, fresh: 1.2 }); // whoever walks out comes back with a new comfortable middle; hands that only sank out of sight have still the old one
    return E.low > RULE.tired * 2 || E.blind > (live && E.mid !== null && E.y < E.mid - 0.2 ? RULE.under : RULE.blind);
  }
  move(E, seen, idle, mid, dt) {
    E.idle = idle; if (seen && !idle) {
      const to = mid ?? clamp(E.y, RULE.low, RULE.high), quick = E.fresh > 0; E.fresh = max(0, E.fresh - (this.t ? dt : 0));
      if (E.mid === null || mid !== undefined) E.mid = to; if (mid !== undefined) E.fresh = 0; else if (quick) E.mid = approach(E.mid, to, 2.6, dt); else if (abs(this.egg.v) < RULE.lull && !this.ahead) E.mid = approach(E.mid, to, 1 / RULE.calm, dt);
    }
    const want = idle || E.mid === null ? 0 : clamp((E.y - E.mid) / RULE.reach, -1, 1) * (this.t ? 1 - min(1, E.fresh) : 1); E.h += clamp((want - E.h) * (1 - Math.exp(-(idle ? 2.5 : 11) * dt)), -3.2 * dt, 3.2 * dt);
  }

  update(dt, inputs) {
    if (!this.tick(dt)) return; inputs.forEach((q, i) => this.feel(i, q, dt)); if (!this.runner && this.left <= RULE.hatch && this.egg.state === 'on') { this.runner = { dir: this.rand() < 0.5 ? -1 : 1, t: 1.6 }; this.emit('hatch'); }
    this.walk(dt); this.roll(dt); this.meet(dt);
  }
  finish() { if (this.egg.state === 'fall') Object.assign(this.egg, { state: 'on', p: 0, v: 0 }); super.finish(); } // what hatches, hatches on the plank
  // how far the round has ripened: the hollow gets shallower and the wood smoother
  soft(q) { return mix(q[0], q[1], clamp(this.t / RULE.ripe, 0, 1)); }
  roll(dt) {
    const g = this.egg; g.safe = max(0, g.safe - dt);
    if (g.state === 'air' || g.state === 'fall') { if ((g.t -= dt) > 0) return; this.emit(g.state === 'air' ? 'land' : 'back'); Object.assign(g, { state: 'on', p: 0, v: 0, safe: RULE.safe }); return; }
    if (g.state === 'edge') {
      g.back = this.slope * g.side < -g.need ? g.back + dt : 0; g.t -= dt; if (g.back >= RULE.hold) { Object.assign(g, { state: 'on', p: g.side * 0.985, v: -g.side * 0.16 }); this.saves++; return this.emit('save', { side: g.side }); }
      if (g.t > 0) return; const pts = this.ends.some((e) => e.idle) ? 0 : min(this.score, this.falls ? RULE.drop : RULE.first); this.score -= pts; this.falls++; this.streak = 0; Object.assign(g, { state: 'fall', t: RULE.away }); return this.emit('fall', { side: g.side, pts });
    }
    let a = this.soft(RULE.push) * clamp(this.slope + this.sway, -1, 1) - (g.safe ? 0.3 : this.soft(RULE.dip)) * (abs(g.p) < 0.3 ? sin((g.p / 0.3) * PI) : 0);
    if (this.runner) { const r = this.runner; if ((r.t -= dt) <= 0 ? g.p * r.dir > -0.3 : g.p * r.dir > 0.3) { r.dir = -r.dir; r.t = 0.8 + this.rand() * 0.9; this.emit('turn'); } a += r.dir * RULE.chickrun; } // the little acrobat turns round when it sees the end coming, and never runs towards an end that is near
    g.v += (a - this.soft(RULE.drag) * g.v) * dt; g.v = sign(g.v) * max(0, abs(g.v) - this.soft(RULE.grab) * dt); g.p += g.v * dt;
    if (abs(g.p) >= 1) { g.side = sign(g.p); Object.assign(g, { state: 'edge', p: g.side, need: RULE.light + abs(g.v) * RULE.heavy, v: 0, t: RULE.edge, back: 0 }); this.emit('edge', { side: g.side }); }
  }
  get sway() { const [a, b] = BRIDGE, t = this.t; return t < a || t > b ? 0 : 0.1 * min(1, t - a, b - t) * sin(((t - a) * PI * 2) / 3.4); }

  // branches that stick up and lanterns that hang down: the plank is judged where they are, when they are there
  walk(dt) {
    const g = this.egg, on = g.state === 'on' || g.state === 'edge';
    for (const o of this.path) {
      if (o.done) continue; o.x = (o.at - this.t) * RULE.speed; if (!o.warned && o.x < 4.4) { o.warned = true; this.emit('warn', { n: o.n, what: o.k }); }
      const up = o.k === 'branch', X = g.p * RULE.half, here = up ? abs(o.x) < RULE.half : on && abs(o.x - X) < 0.34; o.met = (up || on) && (o.met || (here && o.x > (up ? 0 : X))); // lanterns only mind the egg, and it must go under them from the front
      if (here && !o.hit && this.miss(o, up ? o.x : X) > 0) { if (!o.brush) this.emit('brush', { n: o.n, what: o.k }); o.brush += dt; if (o.brush > RULE.brush[+(o.n > 0)]) { o.hit = true; g.v += on ? (up && o.x < 0 ? 0.24 : -0.24) * (o.n ? 1 : 0.5) : 0; this.emit('bump', { n: o.n, what: o.k, x: o.x }); } }
      if (o.x < (!up && o.met ? X - 0.34 : -RULE.half)) { o.done = true; if (!o.hit && o.met) { const pts = RULE.pass * this.worth; this.cleared++; this.score += pts; this.emit('clear', { n: o.n, what: o.k, pts }); } }
    }
  }

  // one chick at a time sails down onto the plank and waits for the egg
  meet(dt) {
    const g = this.egg, c = this.chick;
    if (!c) { if ((this.next -= dt) > 0 || g.state !== 'on' || this.left < 2.5) return; const n = this.seen++, gold = n % 4 === 3, d = n ? (gold ? 0.8 : 0.46 + this.rand() * 0.22) : 0.45; if (n && this.rand() < 0.75) this.side = -this.side; if (abs(g.p - this.side * d) < 0.5) this.side = -sign(g.p || this.side); this.chick = { p: this.side * d, gold, t: 0, n, down: false }; return this.emit('chick', { p: this.chick.p, gold }); }
    c.t += dt; if (c.t < 0.7) return; if (!c.down) { c.down = true; this.emit('perch', { p: c.p }); }
    if (g.state === 'on' && abs(g.p - c.p) < RULE.touch) {
      this.chicks++; this.streak++; this.best = max(this.best, this.streak); const pts = (RULE.chick + min(this.streak - 1, 8) * RULE.more + (c.gold ? RULE.gold : 0)) * this.worth; this.score += pts; this.chick = null; this.next = 0.25; return this.emit('hop', { p: c.p, gold: c.gold, n: this.chicks, streak: this.streak, pts });
    }
    if (c.t > RULE.stay + 0.7 && abs(g.p - c.p) > 0.3) { this.chick = null; this.next = 0.6; this.emit('leave', { p: c.p }); }
  }
  get worth() { return this.runner ? 2 : 1; }

  hud() { return { mid: vi`${this.chicks} gà con`, note: this.runner ? vi`Điểm gấp đôi, ${secs(this.left)} giây` : this.streak > 2 ? vi`${this.streak} chú liền nhau` : secs(this.left) + vi` giây`, bar: this.t / this.time }; }
  cue(i) {
    const E = this.ends, o = this.ahead, c = this.chick, mine = this.solo ? E : [E[i]]; if (this.solo && i) return null;
    if (o && o.x > -1.2 && (o.k === 'branch' || o.x > this.egg.p * RULE.half - 0.4)) { const up = o.k === 'branch', k = clamp(1 - (o.x - 1) / 3, 0, 1); return this.fits(o) || mine.every((e) => (up ? e.h > o.need : e.h < o.need)) ? null : { icon: up ? 'up' : 'low', word: up ? vi`Nâng cao!` : vi`Hạ thấp!`, kind: 'now', k }; }
    if (mine.some((e) => e.idle)) return { icon: 'hold', word: vi`Đưa tay ra khiêng!`, kind: '' };
    if ((this.t > 14 && this.chicks) || !c || this.chicks > 1 || this.egg.state !== 'on') return null; const to = sign(c.p - this.egg.p); if (this.slope * to > 0.25) return null;
    return this.solo ? { icon: 'low', word: to < 0 ? vi`Hạ tay trái!` : vi`Hạ tay phải!`, kind: '' } : (i ? 1 : -1) === to ? { icon: 'low', word: vi`Hạ đầu ván!`, kind: '' } : { icon: 'up', word: vi`Nâng đầu ván!`, kind: '' };
  }
  result() {
    const s = Math.round(this.score); return { value: s, big: vi`${this.chicks} gà con`, sub: vi`Khiêng trứng qua cầu treo, Sa Pa`, winner: null, stars: stars(s, 4000, 8500), rows: [[vi`Điểm`, dots(s)], [vi`Gà con lên trứng`, this.chicks], [vi`Nhiều nhất một lượt`, this.best], [vi`Qua cành cây, đèn lồng`, vi`${this.cleared} trên ${this.path.length}`], [vi`Cứu phút chót`, this.saves], [vi`Trứng rơi`, this.falls]], stats: [[this.chicks, vi`chú gà con`], [this.falls, vi`lần rơi`], [dots(s), vi`điểm`]] };
  }
}

// Carries an end the way a person does: sees everything a little late, aims for a speed, trembles, now and then forgets to look at the path. skill 0..1
const MID = -0.5;
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, seen: [], y: [0, 0], err: 0, to: 0, wait: 0, clock: 0, n: -1, forget: false }); }
  input(G, i, dt) {
    const k = this.skill, R = this.rand; this.clock += dt; const give = (l, r) => { const f = (v) => MID + v * RULE.reach; return { hy: (f(l) + f(r)) / 2, hand: { L: { x: -0.32, y: f(l) }, R: { x: 0.32, y: f(r) } }, energy: 0.3 }; };
    if (G.solo && i) { this.y[1] = approach(this.y[1], G.ends[1].h, 7, dt); return give(this.y[1], this.y[1]); } // alone, a helper simply goes along with the player's other hand
    this.seen.push({ t: this.clock, p: G.egg.p, v: G.egg.v, on: G.egg.state !== 'air' && G.egg.state !== 'fall', c: G.chick?.p ?? null, o: G.ahead }); while (this.seen[1]?.t <= this.clock - mix(0.42, 0.2, k)) this.seen.shift(); const s = this.seen[0];
    if ((this.wait -= dt) <= 0) { this.wait = 0.5 + R() * 0.9; this.err = (R() - 0.5) * mix(1.1, 0.12, k); } if (s.o && s.o.n !== this.n) { this.n = s.o.n; this.forget = R() > 0.45 + k * 0.6; }
    const goal = s.c ?? 0, far = goal - s.p, brave = mix(0.26, 0.44, k), v = clamp(far * mix(0.9, 1.15, k), -brave, brave), tilt = s.on ? clamp(v * 1.3 + (v - s.v) * 2.4 + this.err, -1, 1) : 0, lift = s.o && !this.forget && s.o.x > -1.9 && s.o.x < 3.4 ? (s.o.k === 'branch' ? 0.72 : -0.72) : 0;
    this.y = [-1, 1].map((e, n) => approach(this.y[n], clamp(lift - e * tilt * (lift ? 0.35 : 0.8), -1, 1), 9, dt)); if (G.solo) return give(...this.y); return give(this.y[i], this.y[i]);
  }
}
// Up and down move your end while you hold the key, and it comes back level when you let go. Alone they move the whole plank, and left and right tilt it.
export function keys(K, dt, mem, G) {
  const lift = K.u - K.d, tilt = G?.solo ? K.r - K.l : 0; mem.y ??= [0, 0]; mem.y = mem.y.map((y, n) => approach(y, clamp(lift + (n ? -tilt : tilt) * (lift ? 0.5 : 0.8), -1, 1), 7, dt)); const [l, r] = mem.y.map((y) => MID + y * RULE.reach);
  return { hy: (l + r) / 2, mid: MID, hand: { L: { x: -0.32, y: l }, R: { x: 0.32, y: r } }, energy: 0.2 };
}
