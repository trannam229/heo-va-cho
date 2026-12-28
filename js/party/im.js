// Im re!: shake while the buffalo sleeps to stuff your sack with presents, freeze when it opens an eye. Who moves gets caught.
import { vi } from '../lang.js';
import { Round, approach, clamp, dots, secs, stars } from './base.js';
// Speeds in shoulder widths a second (SW/s), drift in shoulder widths. Measured with simulated people in six rooms: standing still reads as 0.2 to 0.95 SW/s, wild shaking as 3.4 to 5,
// and somebody who stands still drifts 0.03 to 0.2 from the remembered pose.
export const RULE = {
  dead: 0.9, cap: 4, rate: 3.4, // below `dead` is camera noise, above `cap` flailing harder pays nothing; presents a second at full speed
  lid: 0.16, grace: 0.7, sweat: 0.21, limit: 0.3, // the eyelid takes this long, then this much time to stop; from `sweat` on the hero shows it is close, above `limit` it is caught
  lose: 0.25, bonus: 3, busy: 2, // part of the sack that rolls away; presents for a perfect freeze; presents stuffed in this nap and the one before, together, before somebody counts as playing
  spare: 2, pause: 0.6, extra: 7, // with any help (`aid` in base.js) the buffalo only winks at this many slips in a round and gives a moment to stand still again, once in a stare; who goes on moving is caught all the same. And while the helped one is a whole bonus behind, a perfect freeze with full help brings this many presents more, or a share of them if they shook less than the other one: standing still well is not enough. Nothing when ahead, so that two equals still have a race
  back: 1, // seconds with everybody in the picture before anybody is watched: who has just walked back in is still moving, and so is the one who waited for them
  warn: 0.6, first: 1.4, // shortest warning, and the very first one
  stare: [0.1, 0.5, 0.9, 1.3, 1.5, 1.2, 0.6, 0.4], // a freeze lasts 1.5 s and up to this much longer
  time: 54, dash: 3, // the round, and the mad last seconds when it cannot open any more
};

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: RULE.time }); Object.assign(this, { n: 0, fakes: 0, here: 0, p: [0, 1].map((i) => ({ spare: this.aid[i] ? RULE.spare : 0, pause: 0, sack: 0, load: 0, e: 0, got: 0, was: 0, all: 0, still: 0, caught: 0, lost: 0, drift: 0, peak: 0, fresh: false, judged: false })) });
    // The whole night is decided here: naps shrink from about 4 s to 2 s, warnings get shorter, the longest stares come in the middle and short ones at the end. The naps are stretched to fill the round exactly.
    const N = RULE.stare.length, r = this.rand; this.plan = RULE.stare.map((longer, n) => ({ nap: (2.1 - (1.2 * n) / (N - 1)) * (n ? 0.85 + r() * 0.3 : 1), warn: n ? Math.max(RULE.warn, 1.15 - n * 0.1) : RULE.first, watch: 1.5 + r() * longer }));
    const awake = this.plan.reduce((a, c) => a + c.warn + RULE.lid + RULE.grace + c.watch, 0), k = (RULE.time - RULE.dash - awake) / this.plan.reduce((a, c) => a + c.nap, 0);
    let t = 0; for (const c of this.plan) { c.at = t += c.nap * k; t += c.warn + RULE.lid + RULE.grace + c.watch; } this.nap(); // at: when it stirs, on the clock of the round, so that slow frames never eat the dash
  }
  get worth() { return this.left <= 10 ? 2 : 1; }
  get frozen() { return this.phase === 'open' || this.phase === 'watch'; }
  go(phase, len) { this.phase = phase; this.pt = 0; this.len = len; this.emit(phase, { n: this.n }); }
  nap() { // from the third on an ear may twitch for nothing
    const len = (this.plan[this.n]?.at ?? Infinity) - this.t; for (const p of this.p) { p.was = p.got; p.got = 0; }
    this.fake = this.n > 1 && len > 2.1 && len < 9 && this.rand() < 0.75 ? 0.7 + this.rand() * (len - 1.8) : Infinity; this.go('nap', len);
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return; this.pt += dt; this.here = inputs.every((q) => q.live) ? this.here + dt : 0; this.p.forEach((p, i) => { p.e = approach(p.e, inputs[i].live ? Math.min(RULE.cap, inputs[i].energy) : 0, 7, dt); if (!this.frozen) this.stuff(p, i, dt); });
    if (this.phase === 'watch') this.judge(inputs, dt); if (this.phase === 'nap' && this.pt > this.fake) { this.fake = Infinity; this.fakes++; this.emit('twitch'); }
    if (this.pt < this.len) return;
    if (this.phase === 'nap') this.go('warn', this.plan[this.n].warn);
    else if (this.phase === 'warn') this.go('open', RULE.lid + RULE.grace);
    else if (this.phase === 'open') { this.p.forEach((p, i) => { Object.assign(p, { judged: this.here >= RULE.back, fresh: false, peak: 0, drift: 0, pause: 0 }); inputs[i].mark?.(); }); this.go('watch', this.plan[this.n].watch); }
    else { const pay = [0, 1].map((i) => this.bonus(i)); this.p.forEach((p, i) => { if (p.judged && this.plays(p) && p.peak < RULE.sweat) { const n = pay[i]; p.sack += n; p.still++; this.emit('still', { who: i, n }); } p.judged = false; p.drift = 0; }); this.n++; this.nap(); }
  }
  bonus(i) { const p = this.p[i], q = this.p[1 - i], behind = q.sack - p.sack >= RULE.bonus; return (RULE.bonus + behind * Math.round(this.aid[i] * RULE.extra * Math.min(1, p.all / Math.max(1, q.all)))) * this.worth; }
  plays(p) { return p.got + p.was >= RULE.busy; }
  stuff(p, who, dt) { p.load += RULE.rate * dt * clamp((p.e - RULE.dead) / (RULE.cap - RULE.dead), 0, 1); if (p.load < 1) return; p.load--; p.got++; p.all++; p.sack += this.worth; this.emit('stuff', { who, n: this.worth, got: p.got }); }
  judge(inputs, dt) {
    if (!this.here) for (const p of this.p) { p.judged = false; p.drift = 0; } // somebody walked out: the host may stop the round here, and nobody stands like a statue until it goes on. No longer watched, and no bonus
    const moved = this.p.filter((p, i) => {
      if (!p.judged) return false; if (p.pause > 0) { if ((p.pause -= dt) <= 0) { Object.assign(p, { pause: -1, fresh: false, peak: this.len - this.pt < RULE.pause ? p.peak : 0 }); inputs[i].mark?.(); } return false; } // it looks again, at the new pose; too short a look is no perfect freeze
      const d = inputs[i].drift; if (!p.fresh && d > RULE.limit) return false; p.fresh = true; // a reading taken before mark() still talks about the previous pose
      p.drift = d; p.peak = Math.max(p.peak, d); return d > RULE.limit;
    }).map((p) => ({ p, who: this.p.indexOf(p), n: Math.round(p.sack * RULE.lose) })); // counted first: when both move together, both lose from what they had
    for (const { p, who, n } of moved) {
      p.drift = 0; if (this.n && n && p.spare && !p.pause) { p.spare--; p.pause = RULE.pause; this.emit('wink', { who, free: true }); continue; }
      p.judged = false; if (!this.n || !n) { this.emit('wink', { who }); continue; } // the first time is a rehearsal, and an empty sack has nothing to lose
      const other = this.p[1 - who], to = this.plays(other) ? 1 - who : null; p.sack -= n; p.lost += n; p.caught++; if (to !== null) other.sack += n; this.emit('caught', { who, n, to }); // nobody there to pick them up: the buffalo eats them
    }
  }
  hud() { const [a, b] = this.p; return { a: a.sack, b: b.sack, mid: secs(this.left), note: this.over ? vi`Hết giờ!` : this.frozen ? vi`Im re!` : this.phase === 'warn' ? vi`Suỵt…` : this.worth > 1 ? vi`Quà nhân đôi` : vi`Quẫy lấy quà`, bar: this.left / this.time }; }
  cue(i) { // telling people twice is enough; after that only those who miss it
    const p = this.p[i], stop = this.phase !== 'nap'; if (stop) return this.n < 2 || (this.frozen && (p.e > 1.5 || p.pause > 0)) ? { icon: 'still', word: vi`Đứng im!`, kind: 'stop' } : null;
    return (this.n === 0 && p.got < 6) || (this.pt > 1.6 && !p.got) ? { icon: 'shake', word: vi`Quẫy lên!`, kind: 'now' } : null;
  }
  result() {
    const [a, b] = this.p, v = a.sack ? Math.min(20000, Math.round((a.sack + a.load) * 100)) : 0, s = this.solo, vs = (k) => `${a[k]} : ${b[k]}`;
    return { value: v, big: s ? vi`${a.sack} quà` : vs('sack'), sub: vi`Nhặt quà Tết bên trâu ngủ`, winner: a.sack === b.sack ? null : +(b.sack > a.sack), stars: stars(s ? v : Math.max(a.sack, b.sack) * 100, 6000, 10500),
      rows: s ? [[vi`Điểm`, dots(v)], [vi`Quà trong bao`, a.sack], [vi`Bao của máy`, b.sack], [vi`Im như tượng`, a.still], [vi`Bị trâu bắt`, a.caught], [vi`Quà lăn mất`, a.lost]] : [[vi`Quà trong bao`, vs('sack')], [vi`Im như tượng`, vs('still')], [vi`Bị trâu bắt`, vs('caught')], [vi`Quà lăn mất`, vs('lost')]],
      stats: s ? [[a.sack, vi`món quà`], [a.still, vi`lần im re`], [dots(v), vi`điểm`]] : [[vs('sack'), vi`món quà`], [vs('caught'), vi`lần bị bắt`]] };
  }
}

// A wild dance that only moves while `ph` moves: stop it, and the silly pose of that moment stays. For keys and for the computer, whose arms no camera sees.
const limbs = (ph) => {
  const { sin, cos } = Math, arm = (s, o) => { const a = s * (1.35 + 0.95 * sin(ph + o)); return { a, b: a + s * (0.5 + 0.9 * sin(ph * 1.31 + o * 2)) }; }, hand = (s, q) => ({ x: s * 0.5 + 0.77 * sin(q.a) + 0.71 * sin(q.b), y: -0.77 * cos(q.a) - 0.71 * cos(q.b) });
  const L = arm(-1, 0), R = arm(1, 2.1), h = { L: hand(-1, L), R: hand(1, R) }; return { arms: { L, R }, hand: h, hx: (h.L.x + h.R.x) / 2, hy: (h.L.y + h.R.y) / 2, elbow: { L: -0.77 * cos(L.a), R: -0.77 * cos(R.a) }, sway: 0.14 * sin(ph * 0.53), crouch: 0.2 + 0.2 * sin(ph * 0.7) };
};
const REST = -2.6, WHIRL = 4; // where the dance starts, arms low; radians per SW of movement

// Plays through the same inputs as a person: shakes, notices things late, is fooled by an ear, and now and then cannot keep still. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, ph: REST + rand(), e: 0, on: false, wait: 0.5 + rand() * 0.5, next: true, seen: 'nap', fakes: 0, fooled: 0, drift: 0, slip: Infinity, base: 0, beat: rand() * 6 }); }
  input(G, i, dt) {
    const r = this.rand, bad = 1 - this.skill; this.beat += dt;
    if (G.phase !== this.seen) { this.seen = G.phase; if (G.phase === 'warn') { this.next = false; this.wait = 0.24 + r() * 0.24 + (r() < bad * 0.5 ? r() * 1.1 : 0); } else if (G.phase === 'nap') { this.next = true; this.wait = 0.22 + r() * 0.3; } }
    if ((this.wait -= dt) <= 0) this.on = this.next; if (G.fakes !== this.fakes) { this.fakes = G.fakes; if (r() < bad * 0.9) this.fooled = 1 + r() * 0.5; } this.fooled -= dt;
    this.slip -= dt; const slipping = this.slip < 0 && this.slip > -0.3, go = this.on && !(this.fooled > 0 && this.fooled < 0.8), power = slipping ? 2.6 : go ? (1.9 + 1.6 * this.skill) * (1 + 0.14 * Math.sin(this.beat * 1.7) + 0.08 * Math.sin(this.beat * 0.6)) : 0;
    this.e = approach(this.e, power, power ? 9 : 11, dt); this.ph += this.e * WHIRL * dt; this.drift += Math.max(0, this.e - 0.35) * dt;
    return { ...limbs(this.ph), energy: this.e + 0.3, drift: this.drift + this.base * (0.7 + 0.3 * Math.sin(this.beat * 2)), mark: () => { this.drift = 0; this.base = 0.05 + r() * (0.08 + bad * 0.22); this.slip = r() < 0.04 + bad * 0.42 ? 0.2 + r() * 1.5 : Infinity; } };
  }
}
// Any key shakes: about 5 presses a second are full speed. While the eye is open one press makes the hero sweat, a second one gets it caught.
export function keys(K, dt, mem) {
  const hit = K.hits.length; mem.e = Math.min(4.6, (mem.e ?? 0) * Math.exp(-2.6 * dt) + hit * 1.9); mem.ph = (mem.ph ?? REST) + mem.e * WHIRL * dt; mem.drift = (mem.drift ?? 0) + hit * 0.25;
  return { ...limbs(mem.ph), energy: mem.e, drift: mem.drift, mark: () => { mem.drift = 0; } };
}
