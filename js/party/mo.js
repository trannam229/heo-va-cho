// Leo cột mỡ: two greased poles, one bundle of gifts. Pull hand over hand; slow down on the grease; hug the pole when snow comes down.
import { vi, comma } from '../lang.js';
import { Round, clamp, dots, mix, secs, stars } from './base.js';
// Heights are in steps, 50 to the top: a good pull lifts about two thirds of one. Tuned so that three pulls a second in the open, slower on the grease, reach the top in 32 to 40 s.
export const RULE = {
  steps: 50, lift: 0.67, full: 0.3, // what a pull on dry bamboo lifts, if it comes at least `full` seconds after the last one: tiny frantic pulls are worth no more per second
  pace: 0.42, bare: 0.24, soft: 0.04, // thick grease holds pulls at least `pace` apart, wiped grease nearly `bare`; up to `soft` too quick only squeaks
  grip: 0.63, slip: 1.4, stun: 0.3, grace: 0.45, // what a pull on grease lifts; a slip costs this many steps and that long without a hold, but for `grace` seconds after reaching a greased part quick pulls only squeak
  wipe: 0.5, smear: 0.8, // how much grease is left after a body has climbed over it, or slid down it
  near: 1.5, help: 0.03, most: 0.24, // more than `near` steps behind, a climber gains this much more for every further step, at most that much
  warn: 1.2, gift: 1.8, fall: 0.9, judge: 0.5, held: 0.2, back: 1, // snow: the warning (the very first is longer), how long it falls, when it is judged, how much of that must have been a hug; nobody is buried before everybody has been in the picture for `back` seconds
  small: 2, heap: 4, rest: 5, fresh: 1.5, // steps lost under a heap; a hug in time rests the arms: that many pulls after it lift this much more, so that stopping for the snow never costs more than ignoring it
  firm: { lift: 0.09, soft: 0.06, slide: 0.5 }, // a firmer grip, for whoever is given one (all of it at aid 1): a pull lifts this much more, may come this much more too quick and only squeak, and a slip costs this much less. A heap of snow stays as heavy as ever: a lighter one mostly helped arms that flail, and whoever never looks up
  tie: 0.085, late: 0.15, close: 220, // two hands on the gifts this close together share them, also with the computer: no camera sees the difference; how late a camera may tell us that the other hand was there first, or at the same time: at 12 pictures a second the next one comes 0.083 s later, give or take; what a second left is worth to someone beaten on the last ten steps
};
const BANDS = [[8, 12], [19, 24], [31, 34], [43, 49]]; // greased steps, from and to; the last one ends just under the gifts

const hidden = (q) => q.hand.L.seen === false && q.hand.R.seen === false;

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: 45 }); this.linger = 3.8; this.here = 0;
    this.c = [0, 1].map(() => ({ h: 0, at: -9, gap: 1, stun: 0, pulls: 0, slips: 0, saves: 0, hits: 0, touched: 0, fast: false, top: null, mark: 0, hug: 0, lost: 0, since: null, rest: 0 }));
    this.bands = BANDS.map(([a, b], i) => { const d = i === 0 || i === 3 ? 0 : Math.round(this.rand() * 4 - 2); return [a + d, b + d]; });
    this.grease = Array.from({ length: RULE.steps }, (_, s) => +this.bands.some(([a, b]) => s >= a && s < b)); // one coat for both poles: whoever climbs over it wipes it for the other
    this.snow = { state: 'away', t: 7.6 + this.rand(), n: 0, judged: false }; this.ahead = null;
  }
  at(i) { return this.grease[Math.min(RULE.steps - 1, Math.floor(this.c[i].h))]; }
  // how long to wait between two pulls where this climber is now; 0 on dry bamboo
  limit(i) { const g = this.at(i); return g > 0.05 ? mix(RULE.bare, RULE.pace, g) : 0; }
  update(dt, inputs) {
    if (!this.tick(dt)) return; for (const c of this.c) c.stun = Math.max(0, c.stun - dt); this.here = inputs.every((q) => q.live) ? this.here + dt : 0; this.weather(dt, inputs);
    inputs.flatMap((inp, who) => inp.ev.filter((e) => e.k === 'climb').map((e) => ({ who, at: this.t - e.age, hand: e.hand }))).sort((a, b) => a.at - b.at).forEach((p) => this.pull(p));
    const d = this.c[0].h - this.c[1].h, first = d > 1 ? 0 : d < -1 ? 1 : this.ahead; if (first !== this.ahead) { if (this.ahead !== null) this.emit('lead', { who: first }); this.ahead = first; }
    if (this.c.some((c) => c.top !== null) && this.t - (this.end ??= this.t) >= RULE.late) this.finish(); // wait a blink: the other hand may have been there first, or at the same time
  }
  pull({ who, at, hand }) {
    const c = this.c[who], gap = Math.max(0, at - c.at), pace = Math.max(gap, (gap + c.gap) / 2), g = this.at(who), short = this.limit(who) - pace; // the better of this gap and the last two, so that one uneven arm or one late picture is no slip
    c.at = at; c.gap = Math.min(gap, 0.6); if (c.stun > 0 || c.top !== null || at - (this.c[1 - who].top ?? Infinity) > RULE.tie) return; c.fast = short > 0; // on top already, or the gifts are gone: nobody ends on the last step and is told that they lost
    if (g > 0.05) { c.since ??= at; if (!c.touched++) this.emit('grease', { who }); } else c.since = null;
    if (short > 0) { if (short < RULE.soft + RULE.firm.soft * this.aid[who] || at - c.since < RULE.grace || c.touched < 5) return this.emit('skid', { who, hand }); c.slips++; return this.slide(who, RULE.slip * (1 - RULE.firm.slide * this.aid[who]), 'slip', RULE.stun); } // the first pulls on grease only squeak
    const gapUp = this.c[1 - who].h - c.h, was = Math.floor(c.h), fresh = c.rest > 0; c.pulls++; if (fresh) c.rest--; c.h = Math.min(RULE.steps, c.h + Math.min(1, gap / RULE.full) * (fresh ? RULE.fresh : 1) * (1 + RULE.firm.lift * this.aid[who]) * (g > 0.05 ? RULE.grip : RULE.lift) * (1 + clamp((gapUp - RULE.near) * RULE.help, 0, RULE.most)));
    for (let s = was; s < Math.floor(c.h); s++) this.grease[s] *= RULE.wipe; this.emit('pull', { who, hand, grease: g > 0.05, fresh });
    if (c.h >= RULE.steps) { c.top = at; return this.emit('top', { who }); } const m = Math.floor(c.h / 10); if (m > c.mark) { c.mark = m; this.emit('mark', { who, n: m }); }
  }
  slide(who, n, k, stun, more) { const c = this.c[who], from = c.h; c.h = Math.max(0, c.h - n); c.stun = stun; for (let s = Math.floor(c.h); s < from && s < RULE.steps; s++) this.grease[s] *= RULE.smear; this.emit(k, { who, n: from - c.h, ...more }); }
  weather(dt, inputs) {
    const w = this.snow; if (w.state === 'fall') { inputs.forEach((q, i) => { const c = this.c[i]; if (hidden(q)) c.lost += dt; else if (q.hug && this.t - c.at > 0.3) c.hug += dt; }); if (!w.judged && RULE.fall - w.t >= RULE.judge) { w.judged = true; const d = this.c[0].h - this.c[1].h; inputs.forEach((q, i) => this.bury(i, q, i ? -d : d)); } }
    if ((w.t -= dt) > 0) return;
    if (w.state === 'away') { if (this.left < 4 || Math.max(...this.c.map((c) => c.h)) > RULE.steps - 3) return (w.t = 1); w.n++; w.judged = false; w.state = 'warn'; w.t = w.n === 1 ? RULE.gift : RULE.warn; this.emit('warn', { n: w.n }); }
    else if (w.state === 'warn') { w.state = 'fall'; w.t = RULE.fall; this.c.forEach((c) => (c.hug = c.lost = 0)); this.emit('fall', { n: w.n }); }
    else { w.state = 'away'; w.t = 6.2 + this.rand() * 2; }
  }
  bury(who, q, lead) { // the heap reaches a climber, `lead` steps above the other one
    const c = this.c[who]; if (c.top !== null) return;
    if (c.hug >= RULE.held - 1e-6) { if (c.h >= 1) { c.saves++; c.rest = RULE.rest; } return this.emit('safe', { who }); }
    if (hidden(q) || this.here < RULE.back || c.hug + c.lost >= RULE.held - 1e-6 || c.h < 1) return this.emit('dust', { who }); // nobody pays for what the camera cannot see, or for standing on the ground. When somebody walks out the host may stop the round in the middle of the warning: then neither of the two has their arms round the pole when it goes on
    c.hits++; c.rest = 0; this.slide(who, this.snow.n === 1 ? RULE.small : RULE.heap + (lead > 1) + (lead > 6), 'dump', 0.7, { small: this.snow.n === 1 }); // the one on top takes the biggest heap
  }
  get high() { return this.c.map((c) => Math.floor(c.h + 1e-6)); }
  hud() { const [a, b] = this.high; return { a, b, mid: secs(this.left), note: vi`đỉnh cột: nấc ${RULE.steps}`, bar: Math.max(a, b) / RULE.steps }; }
  cue(i) {
    const c = this.c[i], w = this.snow; if (c.top !== null) return null; if (w.state === 'warn' || (w.state === 'fall' && !w.judged)) return c.h < 1 ? null : { icon: 'hold', word: c.hits > c.saves ? vi`Tay trước ngực!` : vi`Ôm chặt!`, kind: 'stop' }; // whoever froze with one hand up, or let the arms hang, thought that this was a hug
    if (c.fast && c.slips < 6 && this.t - c.at < 0.9 && this.limit(i) > 0) return { icon: 'one', word: vi`Chậm thôi!`, kind: 'stop' }; if (this.t > 1 && c.pulls < 2) return { icon: 'one', word: vi`Đổi tay kéo!`, kind: 'now' }; return null;
  }
  result() {
    const [a, b] = this.high, [x, y] = this.c, both = (k) => `${x[k]} : ${y[k]}`, s = Math.round(a * 90 + x.saves * 150 + (x.top === null ? clamp((x.h - 40) / 10, 0, 1) * this.left * RULE.close : 1000 + this.left * 450)), T = [x.top ?? Infinity, y.top ?? Infinity];
    const winner = Math.abs(T[0] - T[1]) <= RULE.tie ? null : T[0] !== T[1] ? +(T[1] < T[0]) : a === b ? null : +(b > a), sub = vi`Leo cột mỡ, hội xuân Sa Pa`, left = vi`${this.left.toFixed(1).replace('.', comma)} giây`;
    if (this.solo) return { value: s, big: x.top === null ? vi`${a} nấc` : vi`Tới đỉnh!`, sub, winner, stars: stars(s, 4200, 8000), rows: [[vi`Điểm`, dots(s)], [vi`Leo cao`, vi`${a} trên ${RULE.steps} nấc`], [vi`Máy leo cao`, vi`${b} nấc`], [vi`Tuột vì mỡ`, x.slips], [vi`Ôm cột kịp`, x.saves], [vi`Còn lại`, left]], stats: [[a, vi`nấc`], [x.saves, vi`lần ôm cột`], [dots(s), vi`điểm`]] };
    return { value: s, big: `${a} : ${b}`, sub, winner, stars: stars(Math.max(a, b), 30, RULE.steps), rows: [[vi`Leo cao`, `${a} : ${b}`], [vi`Tuột vì mỡ`, both('slips')], [vi`Bị tuyết vùi`, both('hits')], [vi`Ôm cột kịp`, both('saves')], [vi`Còn lại`, left]], stats: [[`${a}:${b}`, vi`nấc`], [both('slips').replaceAll(' ', ''), vi`lần tuột`], [both('saves').replaceAll(' ', ''), vi`lần ôm cột`]] };
  }
}

const swing = (v) => ({ L: { x: -0.2, y: -0.2 + v * 0.55 }, R: { x: 0.2, y: -0.2 - v * 0.55 } }), squeeze = () => ({ L: { x: -0.25, y: -0.45 }, R: { x: 0.25, y: -0.5 } });
// Plays through the same inputs as a person: sees the grease and the snow late, forgets to slow down or to hug now and then. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, v: 0, side: 1, wait: 0.5 + rand() * 0.4, thick: 0, seen: 0, warned: 0, done: 0, forget: false }); this.open = mix(0.54, 0.318, skill) + Math.max(0, 0.55 - skill) * 0.2; } // slower still at the low levels: that is where people play for the first time
  input(G, i, dt) {
    const w = G.snow, k = this.skill, R = this.rand, c = G.c[i], ev = []; let hug = false;
    if (w.state === 'away') { this.warned = 0; this.forget = R() > 0.5 + k * 0.5; } else { this.warned += dt; if (w.judged) this.done += dt; else this.done = 0; hug = !this.forget && this.warned > mix(0.75, 0.35, k) && this.done < mix(0.4, 0.2, k); }
    const lim = G.limit(i); if (lim !== this.thick) { this.seen += dt; if (this.seen > mix(0.5, 0.2, k)) { this.thick = lim; this.seen = 0; this.careless = R() > 0.4 + k * 0.6 ? 2 + Math.floor(R() * 5) : 0; } } else this.seen = 0; // new ground underfoot, noticed a little late
    if (hug) { this.wait = 0.25 + R() * 0.15; this.v += (0 - this.v) * (1 - Math.exp(-14 * dt)); return { hug: this.warned > mix(1.05, 0.65, k), hand: squeeze(), hy: -0.47, energy: 0.2, ev }; }
    if (G.t > 0 && (this.wait -= dt) <= 0) {
      this.side = -this.side; ev.push({ k: 'climb', hand: this.side > 0 ? 'R' : 'L', age: 0 }); const slow = this.thick && this.thick + mix(0.13, 0.045, k), calm = slow > this.open && !(this.careless-- > 0), lead = G.solo && i ? clamp(0.08 + (c.h - G.c[1 - i].h) * 0.06, 0, 0.4) : 0; // everybody waits longer on grease than it needs, a slow computer too (or level 0.5 would be harder to beat than 0.6); alone with a person it climbs a little slower, and waits when it is ahead
      this.wait = (calm ? slow : this.open) * (1 + lead) * (1 + (R() - 0.5) * mix(0.36, 0.1, k));
    }
    this.v += (this.side - this.v) * (1 - Math.exp(-11 * dt)); return { hand: swing(this.v), hy: -0.2, energy: 1.2, ev };
  }
}
export function keys(K, dt, mem) {
  const ev = []; mem.side ??= 0; if (!K.d) for (const k of K.hits) { const s = k === 'l' ? -1 : k === 'r' ? 1 : 0; if (s && s !== mem.side) { mem.side = s; ev.push({ k: 'climb', hand: s > 0 ? 'R' : 'L', age: 0 }); } } // the same key twice is the same hand twice: it has nothing to pull
  mem.v = (mem.v ?? 0) + (mem.side - (mem.v ?? 0)) * (1 - Math.exp(-16 * dt)); return { hug: !!K.d, hand: K.d ? squeeze() : swing(mem.v), hy: K.d ? -0.47 : -0.2, energy: 0.8, ev };
}
