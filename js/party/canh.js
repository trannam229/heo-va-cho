// Vỗ cánh đôi: one giant paper bird, two wings, one wing for each player. Beat together and it climbs; beat alone and it rolls over to the other side and turns.
import { vi } from '../lang.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
export const RULE = {
  window: 0.25, late: 0.1, // seconds between two wing beats that still count as one; how much later than the first one's camera picture the second one's may come in
  path: 1384, speed: 26, turbo: 36, burst: 1.9, four: 4, // metres to the village; metres a second; after `four` beats together in a row the bird shoots ahead for `burst` seconds
  start: 6, top: 13, sink: 2.2, air: 1.6, beat: 3.9, lone: 0.48, low: 0.15, climb: 5.2, // metres above the tree tops; how fast a bird that nobody flaps goes down, how soon it gets there; the lift of a beat, and the share of it one wing has alone, or alone on the way to a lower ring. One beat together a second holds the height
  calm: 0.4, draft: 0.5, // how much of that sinking is left before anybody's first flap; and for two people below the next ring, where warm air helps
  bank: 25, tip: 20, level: 2.4, side: 5.3, edge: 7, // degrees: the most, and for one lone flap; how fast it levels again; metres a second sideways at full bank
  rings: 15, first: 84, gap: 90, golden: 3, lane: [4.2, 5.2], floor: 2.9, radius: [3.6, 2.6], alone: 0.6, // how far out the side lanes are; for one person, the step between three heights, and the share of the radius (the helper steers)
  extra: 0.25, wide: 0.6, near: 1.2, pull: 0.7, homing: 0.8, lean: 35, // the hole is `extra` larger than it looks, and `wide` more in a turbo or a roll; close to a ring the bird is drawn towards it, in a turbo from far away, but only in a direction it is already moving: it helps those who try; degrees a second the helper turns the bird by leaning
  lamps: 5, reach: 2, // little lanterns between two rings
  roll: 4, within: 1.6, spin: 0.95, // lone flaps of one wing, in this many seconds, make a barrel roll
  bounce: 4.8, mercy: 3.5, // thrown up again from the tree tops, and no second duckling lost for a while
  heart: 0.8, // metres: right through the middle
  pts: { ring: 200, streak: 60, heart: 200, lamp: 25, turbo: 40, roll: 200, home: 100 },
};
const SWAY = 1.1, { exp, abs, sign, min, max, hypot, sin, cos, PI } = Math;

// The way down: rings of light, first straight ahead and low, then from lane to lane, the last three golden. And a string of small lanterns that shows the best line from one to the next.
// Three lanes: from the middle always out to a side, from a side back to the middle or straight on. So nobody has to cross over in one go, and whoever never looks and only keeps the middle misses most rings
const lane = (w, rand, to = w.at ? (!w.stay && rand() < 0.5 ? w.at : 0) : w.dir) => { w.stay = to === w.at; if (to) w.dir = rand() < 0.7 ? -to : to; return (w.at = to); };
function course(rand, solo = false) {
  const { rings: N, first, gap, radius, golden } = RULE, rings = [], lamps = [], [X, Y] = [0, 1].map(() => ({ at: 0, dir: rand() < 0.5 ? -1 : 1 })); let h = RULE.start;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1), last = i - (N - golden); let x = i === 2 ? X.dir * 1.2 : 0; if (i < 3) h = [5.6, 6.6, 8][i]; else { x = lane(X, rand, last === 0 ? X.at || X.dir : last === 1 ? 0 : undefined) * mix(...RULE.lane, k) + (rand() - 0.5) * 0.8; const up = (rand() < 0.5 ? -1 : 1) * (1.6 + rand() * 1.8); h = solo ? 7 + lane(Y, rand) * RULE.floor + (rand() - 0.5) * 0.6 : clamp(h + (h + up > 10 || h + up < 4 ? -up : up), 4, 10); }
    rings.push({ n: i, s: first + i * gap, x, h, r: mix(...radius, k) * (solo ? RULE.alone : 1), gold: i >= N - golden, sway: i > 7 && i < N - golden ? 1.1 : 0, got: null });
  }
  for (let i = 0; i < N; i++) { const a = rings[i - 1] ?? { s: 0, x: 0, h: RULE.start }, b = rings[i], n = i ? RULE.lamps : 3; for (let j = 1; j <= n; j++) { const k = j / (n + 1), e = (1 - cos(PI * k)) / 2; lamps.push({ s: mix(a.s, b.s, k), x: mix(a.x, b.x, e), h: mix(a.h, b.h, e) + sin(PI * k) * 0.7 * (i % 2 ? 1 : -1), got: null }); } }
  return { rings, lamps };
}

export class Game extends Round {
  constructor(o) { super({ ...o, time: Infinity }); Object.assign(this, course(this.rand, this.solo), { left: RULE.path / RULE.speed, s: 0, v: RULE.speed, h: RULE.start, vh: 0, x: 0, vx: 0, tilt: 0, bank: 0, next: 0, lamp: 0, wing: [null, null], both: false, sync: 0, boost: 0, spin: null, run: { who: null, at: [] }, safe: 0, ducks: 0, lost: 0, score: 0, passed: 0, hearts: 0, streak: 0, best: 0, lit: 0, beats: 0, turbos: 0, rolls: 0, hurried: false, steered: [0, 0], hint: { side: 0, t: 0 }, linger: 3.8 }); }
  at(r) { return r.x + r.sway * sin(this.t * SWAY + r.n); } // some rings drift from side to side
  // what the next ring asks for: how far it is off the line the bird is already taking, in metres and seconds. side: which way to turn
  get need() { const r = this.rings[this.next]; if (!r) return { ring: null, x: -this.x, h: 4 - this.h, eta: 2, side: 0 }; const coast = this.vx / 4 + ((this.tilt / RULE.bank) * RULE.side) / RULE.level, x = this.at(r) - this.x - coast; return { ring: r, x, h: r.h - this.h, eta: max(0.05, (r.s - this.s) / this.v), side: abs(x) > 1.3 ? sign(x) : 0 }; }
  update(dt, inputs) {
    if (!this.tick(dt)) return; const away = inputs.some((q) => q.live === false);
    const all = inputs.flatMap((inp, i) => inp.ev.filter((e) => e.k === 'flap' && e.arm === 'B').map((e) => ({ who: e.wing ?? i, by: i, own: e.wing !== undefined, at: this.t - e.age, age: e.age, power: e.power ?? 0.5 }))).sort((a, b) => a.at - b.at);
    if (this.solo && all.some((f) => f.own)) this.both = true; for (const f of all) if (!(this.solo && this.both && f.by === 1)) this.flap(f); // one person on the keys has both wings: the helper only holds on
    for (const f of this.wing) if (f && !f.pair && !f.sure && this.t > f.at + RULE.window + f.age + RULE.late) this.alone(f);
    if (this.solo && !this.both) this.tilt = clamp(this.tilt + (inputs[1].lean ?? 0) * RULE.lean * dt, -RULE.bank, RULE.bank); this.fly(dt, away); this.meet(away); this.left = max(0, (RULE.path - this.s) / RULE.speed); if (!this.hurried && this.left <= 10) { this.hurried = true; this.emit('hurry'); }
    const N = this.need; if (!this.solo && this.beats > 1 && this.t > 8 && N.side && N.eta < 3 && this.h > 1.5 && this.steered[N.side > 0 ? 0 : 1] < 2) this.hint = { side: N.side, t: this.t + 0.6 }; // stays a moment, or it would flicker
    if (this.s >= RULE.path) { const pts = this.ducks * RULE.pts.home; this.score += pts; this.emit('home', { n: this.ducks, pts }); this.finish(); }
  }
  flap(f) {
    const o = this.wing[1 - f.who], mine = this.wing[f.who], dir = f.who ? -1 : 1, lift = RULE.beat * clamp((RULE.top - this.h) / 3, 0, 1); if (mine && !mine.pair && !mine.sure) this.alone(mine); this.wing[f.who] = f; this.emit('beat', { who: f.who, power: f.power });
    if (o && !o.pair && abs(f.at - o.at) <= RULE.window) { // one beat: take back what the first wing did alone, and give the bird the rest of the lift
      o.pair = f.pair = true; this.tilt = clamp(this.tilt - o.tip * exp(-RULE.level * (this.t - o.seen)), -RULE.bank, RULE.bank); this.vh = min(RULE.climb, max(this.vh, -1) + lift * (1 - o.part)); this.run = { who: null, at: [] }; this.beats++; if (this.boost <= 0) this.sync++; this.emit('sync', { n: this.sync, off: abs(f.at - o.at) });
      if (this.sync >= RULE.four) { this.sync = 0; this.boost = RULE.burst; this.turbos++; this.score += RULE.pts.turbo; this.emit('turbo', { n: this.turbos, pts: RULE.pts.turbo }); } return;
    }
    const N = this.need; f.seen = this.t; f.steers = N.side === dir || (N.ring && (this.at(N.ring) - this.x) * dir > 1.3); f.part = N.h < -0.5 ? RULE.low : RULE.lone; const was = this.tilt; this.tilt = clamp(was + dir * RULE.tip * 0.5, -RULE.bank, RULE.bank); f.tip = this.tilt - was; this.vh = min(RULE.climb, this.vh + lift * f.part); // answer at once with half the turn; the other half when it is certain that nobody joins in
    const R = this.run; if (R.who !== f.who) this.run = { who: f.who, at: [f.at] }; else { R.at = [...R.at, f.at].slice(-RULE.roll); if (R.at.length === RULE.roll && f.at - R.at[0] <= RULE.within && !this.spin) this.barrel(dir); }
  }
  alone(f) { f.sure = true; const dir = f.who ? -1 : 1; this.tilt = clamp(this.tilt + dir * RULE.tip * 0.5, -RULE.bank, RULE.bank); if (f.steers) this.steered[f.who]++; else this.sync = 0; this.emit('lone', { who: f.who, steers: f.steers }); } // a turn towards the ring, even one beat too many, never breaks the row
  barrel(dir) { this.spin = { dir, t: 0 }; this.run = { who: null, at: [] }; const first = !this.rolls++; if (first) this.score += RULE.pts.roll; this.emit('barrel', { dir, first, pts: first ? RULE.pts.roll : 0 }); }
  fly(dt, away) {
    const { bank, side, top, edge, sink, speed, turbo } = RULE, r = this.rings[this.next]; this.boost = max(0, this.boost - dt); this.safe = max(0, this.safe - dt); if (this.spin && (this.spin.t += dt / RULE.spin) >= 1) this.spin = null;
    this.v = approach(this.v, this.boost > 0 ? turbo : speed, this.boost > 0 ? 6 : 2.5, dt); this.s += this.v * dt;
    this.tilt *= exp(-RULE.level * dt); this.bank = approach(this.bank, this.tilt, 11, dt); this.vx = approach(this.vx, (this.bank / bank) * side, 4, dt); this.x = clamp(this.x + this.vx * dt, -edge, edge);
    const down = sink * (this.boost > 0 && !(r && r.h < this.h - 0.5) ? 0.3 : 1) * (this.h < 1.6 ? 0.65 : 1) * (!this.wing[0] && !this.wing[1] ? RULE.calm : !this.solo && r && r.h > this.h + 1 ? RULE.draft : 1); this.vh = approach(this.vh, away && this.h < 4 ? 1.2 : -down, RULE.air, dt); this.h = min(top, this.h + this.vh * dt); // a turbo holds the height, unless the next ring is lower; warm air over the trees; whoever steps out of the picture is carried
    if (r) { const x = this.at(r) - this.x, h = r.h - this.h, d = hypot(x, h), eta = (r.s - this.s) / this.v; if (d > 0.3 && this.beats && (this.boost > 0 || (eta < 0.9 && d < r.r + RULE.near))) { const k = ((this.boost > 0 ? RULE.homing : RULE.pull) * dt) / d; if (this.vx * x > 0) this.x += x * k; if (this.vh * h > 0) this.h += h * k; } }
    if (this.h <= 0) { this.h = 0; this.vh = RULE.bounce; const lost = !away && this.ducks > 0 && this.safe <= 0 && !this.spin; if (lost) { this.ducks--; this.lost++; this.safe = RULE.mercy; } this.emit('skim', { lost }); }
  }
  meet(away) { // rings and lanterns the bird has just reached. They count only for a bird that somebody has flown in the last seconds
    const flown = this.wing.some((f) => f && this.t - f.at < 4);
    for (let r; (r = this.rings[this.next]) && this.s >= r.s; this.next++) {
      const x = this.at(r), d = hypot(x - this.x, r.h - this.h); r.got = flown && d <= r.r + RULE.extra + (this.boost > 0 || this.spin ? RULE.wide : 0); r.t = this.t;
      if (r.got) { this.passed++; this.streak++; this.best = max(this.best, this.streak); this.ducks += r.gold ? 2 : 1; const heart = d < RULE.heart, pts = RULE.pts.ring + RULE.pts.streak * min(10, this.streak - 1) + (heart ? RULE.pts.heart : 0); this.hearts += heart; this.score += pts; this.emit('ring', { i: r.n, x, h: r.h, heart, gold: r.gold, streak: this.streak, ducks: this.ducks, pts }); } else if (!away) { this.streak = 0; this.emit('miss', { i: r.n }); }
      if (this.rings[this.next + 1]?.gold && !r.gold) this.emit('gold');
    }
    for (let l; (l = this.lamps[this.lamp]) && this.s >= l.s; this.lamp++) { l.got = flown && hypot(l.x - this.x, l.h - this.h) <= RULE.reach; l.t = this.t; if (l.got) { this.lit++; this.score += RULE.pts.lamp; this.emit('lamp', { i: this.lamp, n: this.lit }); } }
  }
  hud() { return { mid: vi`${this.ducks} vịt con`, note: this.streak > 2 ? vi`${this.streak} vòng liền` : vi`còn ${Math.ceil(this.left)} giây`, bar: clamp(this.s / RULE.path, 0, 1) }; }
  // Only what still has to be learned: beat together, until two beats have worked, however long that takes; then who beats and who rests in a turn, until that wing has done it twice
  cue(i) {
    if (this.over || this.boost > 0) return null; const { side, t } = this.hint;
    if (this.t < t) return (side > 0) === (i === 0) ? { icon: 'flap', word: vi`Vỗ một mình!`, kind: 'now' } : { icon: 'still', word: vi`Nghỉ cánh!`, kind: 'stop' };
    return this.beats < 2 ? { icon: 'flap', word: this.t > 9 && !this.wing[i] ? vi`Vỗ mạnh cả hai tay!` : this.solo ? vi`Vỗ cánh!` : vi`Cùng vỗ!`, kind: 'now' } : null; // small flaps, or one arm only, are never heard: tell the one of the two whose wing has not moved yet
  }
  result() {
    const s = Math.round(this.score), N = RULE.rings; return { value: s, big: vi`${this.ducks} vịt con`, sub: vi`Vỗ cánh đôi, từ ruộng bậc thang về bản`, winner: null, stars: stars(s, 4500, 8000), rows: [[vi`Điểm`, dots(s)], [vi`Vòng đèn`, vi`${this.passed} trên ${N}`], [vi`Đèn lồng nhỏ`, this.lit], [vi`Nhịp vỗ đều cánh`, this.beats], [vi`Bay trúng giữa vòng`, this.hearts], [vi`Vịt rơi dọc đường`, this.lost]], stats: [[this.ducks, vi`vịt con`], [`${this.passed}/${N}`, vi`vòng đèn`], [dots(s), vi`điểm`]] };
  }
}

const REST = -0.2, DOWN = -0.78; // elbows: wings held out, and at the bottom of a beat
const elbows = (e) => { const y = e * 0.75 - 0.35; return { elbow: { L: e, R: e }, hy: y, hx: 0, hand: { L: { x: -0.35, y }, R: { x: 0.35, y } } }; };
// Plays through the same inputs as a person. As a pilot it beats its wing to the common rhythm and goes silent when the bird has to turn towards it; next to one person alone it is the second wing. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, e: REST, down: 0, go: null, ring: null, off: { x: 0, h: 0 }, seen: null, last: -9, point: 0, lean: 0, sleepy: 0 }); }
  get slack() { return 1 - this.skill; }
  noise() { const r = this.rand; return r() + r() + r() - 1.5; } // about -1..1, mostly small
  input(G, i, dt) {
    const ev = [], N = G.need, flap = (age = 0) => { ev.push({ k: 'flap', arm: 'B', age: clamp(age, 0, 0.4), power: 0.4 + this.rand() * 0.4 }); this.down = 0.17; this.last = G.t; }; this.point = max(0, this.point - dt); this.down = max(0, this.down - dt);
    if (G.over || G.t === 0) this.go = null; else if (G.solo && i === 1) this.follow(G, N, flap, dt); else this.lead(G, N, i, flap);
    if (G.both && i === 1) this.down = G.wing[1] && G.t - G.wing[1].at < 0.17 ? 0.1 : 0;
    const to = this.down > 0.04 ? DOWN : this.go !== null ? 0.02 : REST; this.e = approach(this.e, to, this.down > 0.04 ? 26 : 9, dt); return { ...elbows(this.e), energy: this.down ? 2.5 : 0.4, lean: this.lean, ev };
  }
  lead(G, N, i, flap) {
    const { rand, slack } = this; if (N.ring !== this.ring) { this.ring = N.ring; this.off = { x: this.noise() * slack * 3.4, h: this.noise() * slack * 3.4 }; if (rand() < slack * 0.35) this.sleepy = G.t + 0.6 + rand() * 0.9; }
    if (this.go !== null) { if (G.t >= this.go) { flap(G.t - this.go); this.go = null; } return; } if (G.t < this.sleepy) return;
    const x = N.x + this.off.x, up = N.h + this.off.h, side = G.solo || abs(x) < 1.2 ? 0 : sign(x), want = clamp(up / clamp(N.eta, 0.7, 2.2), -2.5, 3.2), wings = G.wing.map((f) => f?.at ?? -9), beat = max(...wings), paired = G.wing.some((f) => f?.pair && f.at === beat);
    const climb = clamp(RULE.beat / RULE.air / (want + RULE.sink), 0.5, 3), turn = side && !(paired === false && up > 1.2) && G.h > 1.5; if (turn && side > 0 !== (i === 0)) return; // the wing on the side we turn to is held still
    const T = beat < 0 ? 0.7 : beat + (turn ? 0.5 : climb); if (G.t > T - 0.2) this.go = max(G.t, T) + this.noise() * (0.03 + 0.12 * slack) + 0.02;
  }
  follow(G, N, flap, dt) {
    const f = G.wing[0], fresh = f && f !== this.seen, glide = N.h < -0.8; this.lean = approach(this.lean, G.both || !f || !glide ? 0 : clamp(N.x / 2, -1, 1), 6, dt); if (G.both || !f) return; if (fresh) { this.seen = f; const right = N.side > 0 && G.h > 1.8 && N.h < 3.5 && !glide; if (right) this.point = 0.7; else this.go = f.at + 0.08 + this.noise() * 0.03; } // to turn right it lets the player flap alone, and points at the ring; when the next ring is lower it leans over instead
    if (this.go !== null) { if (G.t >= this.go) { flap(G.t - this.go); this.go = null; } } else if (N.side < 0 && !glide && G.t - f.at < 1.8 && G.t - f.at > 0.36 && G.t - this.last > 0.45) { this.point = 0.7; flap(); } // to turn left it slips in a beat of its own between two of the player's
  }
}
// ↓ beats your wing. Alone, ← and → are the two wings and ↓ is both
export function keys(K, dt, mem, G) {
  const on = (k) => K.hits.includes(k), solo = !!G?.solo, ev = [], beat = (wing) => ev.push({ k: 'flap', arm: 'B', age: 0, power: 0.6, ...(solo ? { wing } : {}) }), left = on('d') || (solo && on('l')); if (left) beat(0); if (solo && (on('d') || on('r'))) beat(1);
  mem.down = max(0, (mem.down ?? 0) - dt); if (left) mem.down = 0.18; mem.e = approach(mem.e ?? REST, mem.down > 0.05 ? DOWN : 0, mem.down > 0.05 ? 30 : 9, dt); return { ...elbows(mem.e), ev };
}
