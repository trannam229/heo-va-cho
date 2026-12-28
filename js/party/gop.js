// Góp ngón: a customer orders seven, and two people hold up fingers until the two numbers together are exactly seven. No speed, no strength: look, count, agree.
import { vi, comma } from '../lang.js';
import { Round, approach, clamp, dots, secs, stars } from './base.js';
const { abs, ceil, floor, max, min, round } = Math;
export const RULE = {
  hold: 0.55, blink: 0.7, look: 0.3, // the sum must be right for `hold` seconds; a hand the camera loses for less than `blink` still counts; nothing is counted while the customer is still hopping in
  low: -1.05, // hands lower than this (in shoulder widths from the shoulders) hang: whatever the camera reads there is no number
  stay: 0.4, free: [2, 1], slow: [0.3, 1.15], // a wrong number that stands still for `stay` seconds is a try. So many are free, for two people and alone; after each one more she counts slower, up to the second value, and less is paid for quickness. Without this, running through all the numbers would beat counting
  special: 15.5, final: 14, // from this second on the special orders come; the last `final` seconds are the finale
  wait: { easy: [8, 8], big: [7, 5.5, 0.4], more: [6.5, 5.8, 0.2], last: [5.5, 4.6, 0.3] }, // how long a customer waits: at first, at least, and how much less with every order of that part. Reading a hand takes 0.3 to 0.8 s and a child counts for 1 to 2 s, so 4.6 s is the least that leaves room for one correction
  fresh: 1.2, care: 1, stolen: 4.5, // more time for a kind of order nobody has seen yet, and after a customer who left hungry; what is left at least once the marmot has struck
  tip: [2.5, 1.9], settle: 1.2, swap: 3, // without success the grandmother says who gives how many after so many seconds, sooner when the last customer has left hungry. She thinks again when both have been still for `settle` seconds and it is still wrong, and asks the other one when nothing has happened for `swap`
  steal: 0.55, many: 0.3, // how far she has counted when the marmot grabs, as a part of the whole; how long a tray must be too full before it tips
  rest: [1, 0.65], sigh: 1.25, back: 1, spare: 8, // seconds to enjoy a meal, usually and in the finale (the last meal of all is a long one again); for a customer who leaves; without judging after somebody was out of the picture; and how much the clock waits for them altogether
  points: { easy: 150, big: 240, glove: 300, twins: 300, thief: 450, all: 450, quick: 250 }, fast: 300, swift: [1.9, 5.1], own: 120, row: 25, most: 6, // for each kind of order; up to `fast` more, all of it before the first moment of `swift` and nothing after the second; for finding the numbers without the grandmother; for every customer served just before, up to `most`
};
// The sizes each kind of order may have
export const SIZE = { easy: [2, 4], big: [5, 9], glove: [4, 9], twins: [4, 8], thief: [4, 8], all: [10, 10], quick: [2, 6] };
const SPECIALS = ['glove', 'twins', 'thief', 'big', 'glove', 'thief', 'twins', 'big'];
export const FOODS = [vi`bắp ngô`, vi`quả quýt`, vi`ống cơm lam`, vi`trứng nướng`, vi`xiên hồ lô`], GUESTS = ['tuyet', 'nghe', 'rai', 'canh']; // what they order; who comes: a snowman, a buffalo calf, an otter, a penguin granny

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: 50 }); this.linger = 4.4; this.p = [0, 1].map(() => ({ n: null, old: 0, blind: 0, mute: 0, still: 0, known: false }));
    Object.assign(this, { n: 0, last: 0, kind: 'easy', want: 0, way: null, glove: null, phase: 'gone', at: 0, wait: 0, full: 1, hold: 0, ting: 0, spill: 0, tip: null, turn: this.rand() < 0.5 ? 0 : 1, wears: this.rand() < 0.5 ? 0 : 1, stolen: false, odd: false, score: 0, served: 0, lost: 0, streak: 0, best: 0, quickest: null, own: 0, helped: false, seen: new Set(), step: [0, 0], ten: false, closing: false, tries: 0, moved: false, fist: false, care: false, safe: 0, spare: RULE.spare, menu: floor(this.rand() * FOODS.length), gate: floor(this.rand() * GUESTS.length) });
    this.call();
  }

  /* ---------- hands ---------- */
  // One player's fingers as the camera reads them. The scene calls this in the countdown too, so that the paws copy the hands before the start
  feel(i, q, dt) {
    const c = this.p[i], [l, r] = [q.hand.L, q.hand.R].map((h) => (h.seen === false ? -9 : h.y)), y = max(l, r), n = !q.live || q.count === null ? null : y > -9 && y < RULE.low ? 0 : q.count; c.still += dt; c.mute = q.live && n === null && y > -0.5 ? c.mute + dt : 0;
    if (n === null) { c.blind += dt; if (c.blind > RULE.blink && c.n !== null) { c.n = null; c.still = 0; } return; }
    c.blind = 0; c.known = true; if (n !== c.old) { c.old = n; if (!(this.solo && i) && this.glove?.who !== i) this.moved = true; } if (n === c.n) return; const was = c.n; c.n = n; c.still = 0; if (this.t) this.emit('num', { who: i, n, was: was ?? 0 });
  }
  // what player i gives: the mitten's number, the fingers, or nothing. With two people a hand nobody can see is a zero; alone a zero has to be shown
  num(i) { return this.glove?.who === i ? this.glove.n : this.p[i].n ?? (this.solo ? null : 0); }
  get sum() { return (this.num(0) ?? 0) + (this.num(1) ?? 0); }
  get right() { const a = this.num(0), b = this.num(1); return a !== null && b !== null && a + b === this.want && (this.kind !== 'twins' || a === b); }
  get final() { return this.left <= RULE.final; }
  get slips() { return max(0, this.tries - RULE.free[+this.solo]); }
  get need() { return min(RULE.slow[1], RULE.hold + RULE.slow[0] * this.slips); } // how long the sum has to be right this time

  /* ---------- orders ---------- */
  // an order of this kind: not the same number as before, possible for two hands, and nobody meets it already by keeping still
  pick(kind) {
    const [lo, hi] = SIZE[kind], who = this.solo ? 1 : this.wears, held = [0, 1].map((i) => this.p[i].n ?? 0), by = new Map();
    for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) {
      const want = a + b, w = [a, b], g = kind === 'glove'; if (want < lo || want > hi || want === this.last || (kind === 'twins' && a !== b)) continue;
      if (g && (w[who] < 2 || w[who] > 4 || !w[1 - who] || w[1 - who] === held[1 - who])) continue;
      if (this.solo) { if (a === held[0] || !b || (!a && (kind !== 'big' || this.fist)) || (kind === 'thief' && a > 4) || (kind === 'quick' && a > 4)) continue; } else if (!g && held[0] + held[1] === want && (kind !== 'twins' || held[0] === held[1])) continue;
      by.set(want, [...(by.get(want) ?? []), w]);
    }
    const sizes = [...by.keys()]; if (!sizes.length) return this.pick(kind === 'all' ? 'quick' : 'big'); const want = sizes[floor(this.rand() * sizes.length)], ways = by.get(want); return { kind, want, way: ways[floor(this.rand() * ways.length)] };
  }
  // The last guest gets his full time, however little is left on the clock, and always wants ten: the round never ends in the middle of an order. After a guest who left hungry comes an easy one, which one hand can feed alone
  call() {
    const last = this.left < RULE.wait.last[1], part = this.n < 2 ? 'easy' : last || this.final ? 'last' : this.t < RULE.special ? 'big' : 'more', gift = this.care && part !== 'last', nth = part === 'big' ? this.n - 2 : part === 'easy' ? 0 : gift ? this.step[0] : this.step[+(part === 'last')]++, o = this.pick(part === 'last' ? (last || !this.ten ? 'all' : 'quick') : gift ? 'easy' : part === 'more' ? SPECIALS[nth % SPECIALS.length] : part);
    const [from, to, less = 0] = RULE.wait[part], first = !this.seen.has(o.kind) && part === 'more', who = this.solo ? 1 : this.wears; this.seen.add(o.kind); if (this.solo && !o.way[0]) this.fist = true; if (o.kind === 'all') this.ten = true; if (o.kind === 'glove') this.wears = 1 - this.wears;
    this.last = o.want; this.closing = last; this.full = last ? from : min(this.left, max(to, from - less * nth) + (first ? RULE.fresh : 0) + (this.care ? RULE.care : 0)); if (last) this.left = from;
    Object.assign(this, { ...o, glove: o.kind === 'glove' ? { who, n: o.way[who] } : null, phase: 'ask', at: 0, wait: this.full, hold: 0, ting: 0, spill: 0, tip: null, helped: false, stolen: false, odd: false, tries: 0, moved: false, food: (this.menu + this.n) % FOODS.length, guest: (this.gate + this.n) % GUESTS.length });
    this.n++; this.emit('order', { kind: o.kind, want: o.want, food: this.food, guest: this.guest, glove: this.glove, first, last, n: this.n }); if (part === 'last' && !nth) this.emit('final');
  }

  update(dt, inputs) {
    const crew = this.solo ? [inputs[0]] : inputs, gone = crew.some((q) => !q.live); if (gone && this.spare > 0 && this.t && abs(this.left - 10) > 0.1) { this.spare -= dt; this.left += dt; } // the clock waits for somebody who has left the picture
    if (!this.tick(dt)) return; inputs.forEach((q, i) => this.feel(i, q, dt)); this.safe = gone ? RULE.back : max(0, this.safe - dt); if (gone) { this.hold = this.ting = 0; if (!this.left) super.finish(); return; }
    this.at += dt; if (this.phase === 'ask') this.ask(dt); else if (this.at >= (this.phase === 'gone' ? RULE.sigh : RULE.rest[+(this.final && !this.closing)])) this.closing ? super.finish() : this.call();
  }
  finish() {} // the clock ends nothing by itself: the guest who is at the counter is served first, and then comes the last one
  ask(dt) {
    if (this.right && this.at > RULE.look) return this.count(dt); this.hold = this.ting = 0; if (!this.safe) this.wait -= dt; const calm = min(this.p[0].still, this.p[1].still), was = this.spill;
    if (this.wait <= 0) { this.phase = 'gone'; this.at = 0; this.lost++; this.streak = 0; this.care = true; this.tip = null; return this.emit('leave', { guest: this.guest }); }
    if (this.moved && calm >= RULE.stay && this.at > RULE.look) { this.moved = false; this.tries++; if (this.slips === 1) this.emit('slip'); }
    this.spill = this.sum > this.want && calm < this.at ? was + dt : 0; if (was < RULE.many && this.spill >= RULE.many) this.emit('many', { more: this.sum - this.want });
    if (this.kind === 'twins' && !this.odd && this.sum === this.want && calm > 0.5 && this.at > 1.5) { this.odd = true; this.emit('odd'); }
    this.advise();
  }
  // "tính, tính, ting": the grandmother counts what is on the tray
  count(dt) {
    const { need } = this; this.hold += dt; this.spill = 0; while (this.ting < 3 && this.hold > (this.ting * need) / 3) this.emit('ting', { n: this.ting++ });
    if (this.kind === 'thief' && !this.stolen && this.hold >= need * RULE.steal) { this.stolen = true; this.tries = 0; this.want++; this.last = this.want; this.hold = this.ting = 0; this.wait = max(this.wait, RULE.stolen); this.full = max(this.full, this.wait); this.think(); return this.emit('steal', { want: this.want, who: this.tip.who }); }
    if (this.hold < need) return; const took = this.at, [a, b] = RULE.swift, quick = clamp((b - took) / (b - a), 0, 1), pts = round((RULE.points[this.kind] + (RULE.fast * quick + (this.helped ? 0 : RULE.own)) * max(0, 1 - this.slips / 2) + RULE.row * min(this.streak, RULE.most)) / 10) * 10;
    this.served++; this.streak++; if (!this.helped) this.own++; this.best = max(this.best, this.streak); this.score += pts; this.care = false; this.quickest = min(this.quickest ?? 99, took); this.phase = 'done'; this.at = 0; this.hold = 0; this.tip = null; this.emit('serve', { pts, quick, kind: this.kind, want: this.want, streak: this.streak, n: this.served });
  }

  /* ---------- help ---------- */
  advise() {
    const q = this.tip, still = min(this.p[0].still, this.p[1].still); if (!q) { if (this.at >= RULE.tip[+this.care]) { this.helped = true; this.think(); } return; }
    const age = this.at - q.at, moved = [0, 1].some((i) => (this.num(i) ?? 0) !== q.from[i]); if ((this.solo && this.num(1) !== q.to[1]) || (moved && still > RULE.settle && age > RULE.settle) || age > RULE.swap) this.think();
  }
  // the smallest change that makes it right, by one person if that is possible; the two are asked in turn, but somebody who gives nothing yet comes first, unless that has just been tried in vain
  think() {
    const q = this.tip, shy = !this.solo && !(q && [0, 1].every((i) => (this.num(i) ?? 0) === q.from[i])), from = [this.num(0) ?? 0, this.num(1) ?? 0], fixed = [this.glove?.who === 0, this.solo || this.glove?.who === 1]; let best = null, low = 99;
    for (let a = 0; a <= 5; a++) { const b = this.want - a; if (b < 0 || b > 5 || (this.kind === 'twins' && a !== b)) continue; const d = [abs(a - from[0]), abs(b - from[1])]; if (d.some((v, i) => v && fixed[i])) continue; const cost = d.filter(Boolean).length * 10 + d[0] + d[1] + (d[1 - this.turn] ? 5 : 0) + (shy && !(a && b) ? 6 : 0); if (cost < low) { low = cost; best = [a, b]; } }
    best ??= this.way; const who = best[this.turn] !== from[this.turn] ? this.turn : 1 - this.turn; this.turn = 1 - who; this.tip = { to: best, from, who, at: this.at }; this.emit('tip', { who, n: best[who] });
  }
  cue(i) {
    if (this.over || (this.solo && i)) return null; const c = this.p[i], n = this.num(i), say = (icon, word, kind = '', k = 1) => ({ icon, word, kind, k });
    if (this.phase === 'ask' && this.glove?.who === i) return say('still', vi`Găng lo rồi!`); if (c.mute > 1.5) return say('one', vi`Xòe rõ ngón tay!`); if (!c.known) return say('one', vi`Giơ ngón tay!`, 'now'); if (this.phase !== 'ask') return null; if (this.hold > 0) return this.served < 2 || this.slips ? say('still', vi`Giữ yên!`, 'stop', this.hold / this.need) : null;
    const to = this.tip?.to[i]; if (to !== undefined) return n !== to ? say('one', to ? vi`Giơ ${to} ngón!` : vi`Giơ nắm tay!`, 'now') : say('still', vi`Giữ nguyên!`);
    if (this.kind === 'twins') return say('one', vi`Giơ bằng nhau!`); return (!this.served && !c.n) || (c.n === null && c.blind > 1.5) ? say('one', vi`Giơ ngón tay!`, 'now') : null;
  }

  hud() { return { mid: vi`${this.served} khách`, note: this.over ? (this.left ? vi`Dọn hàng thôi!` : vi`Hết giờ!`) : this.closing ? vi`Khách cuối · ${secs(this.left)} giây` : vi`${secs(this.left)} giây${this.streak > 1 ? vi` · ${this.streak} khách liền` : ''}`, bar: this.phase === 'ask' ? clamp(this.wait / this.full, 0, 1) : this.phase === 'done' ? 1 : 0 }; }
  result() {
    const s = min(20000, round(this.score)), sec = this.quickest === null ? '–' : vi`${this.quickest.toFixed(1).replace('.', comma)} giây`; return { value: s, big: vi`${this.served} khách`, sub: vi`Góp ngón, chợ đêm Sa Pa`, winner: null, stars: stars(s, 4000, 8500), rows: [[vi`Điểm`, dots(s)], [vi`Khách được ăn`, vi`${this.served} trên ${this.served + this.lost}`], [vi`Nhiều nhất liền một mạch`, this.best], [vi`Món làm nhanh nhất`, sec], [vi`Tự làm, không cần nhắc`, vi`${this.own} món`]], stats: [[this.served, vi`khách no bụng`], [this.best, vi`khách liền mạch`], [dots(s), vi`điểm`]] };
  }
}

// The hand of somebody without a camera: held up in front of the shoulder, and it dips a little while the fingers change
const arm = (n, dip, up = 1) => { const y = up ? 0.05 - dip * 0.45 : -0.85; return { count: n, hy: (y - 0.85) / 2, hx: 0, hand: { L: { x: -0.4, y: -0.85 }, R: { x: 0.4, y } }, elbow: { L: -0.7, R: y / 2 - 0.4 }, energy: 0.3 + dip * 2 }; };

// Plays through the same inputs as a person: sees the order, thinks, picks a share, looks at the other hand, does what the grandmother says. As the helper of somebody who plays alone it shows its number first. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, n: -1, now: null, to: null, due: 0, clock: 0, dip: 0, tip: null, first: false, mind: 9 }); }
  plan(to, sec) { this.to = to; this.due = this.clock + sec; }
  slow(quick, slack) { return quick + this.rand() * 0.35 + (1 - this.skill) * slack * (0.4 + this.rand()); } // seconds to see, think and be read by the camera
  input(G, i, dt) {
    this.clock += dt; this.dip = max(0, this.dip - dt * 4); if (!G.t) { this.now = floor(this.clock / 0.9 + i * 2) % 6; return arm(this.now, clamp(1 - (this.clock % 0.9) * 5, 0, 1)); } // warming up while everybody waits
    if (G.solo && i) this.help(G); else this.share(G, i); if (this.to !== null && this.clock >= this.due) { if (this.to !== this.now) this.dip = 1; this.now = this.to; this.to = null; } return arm(this.now ?? 0, this.dip);
  }
  // shows its part of the order, and now and then thinks better of it
  help(G) {
    if (G.n !== this.n) { this.n = G.n; this.plan(G.way[1], 0.45); this.mind = G.kind === 'big' && this.rand() < (1 - this.skill) * 0.45 ? 1 + this.rand() * 0.6 : 9; }
    if (G.phase !== 'ask' || G.at < this.mind) return; this.mind = 9; if (G.hold) return; const b = this.now, l = [b - 1, b + 1].filter((v) => v > 0 && v < 6 && G.want - v > 0 && G.want - v < 6 && G.want - v !== G.num(0)); if (l.length) this.plan(l[floor(this.rand() * l.length)], 0);
  }
  share(G, i) {
    const R = this.rand, k = this.skill, w = G.want, mate = G.num(1 - i) ?? 0, part = (v) => clamp(v, 0, 5), near = (v) => (R() < (1 - k) * 0.22 ? part(v + (R() < 0.5 ? -1 : 1)) : part(v)); // a slow head also counts wrong
    if (G.n !== this.n) { this.n = G.n; this.tip = null; this.first = false; this.to = null; }
    if (G.phase !== 'ask' || G.right || G.glove?.who === i || (G.solo && G.at < 0.5)) return; if (G.tip && G.tip !== this.tip) { this.tip = G.tip; if (G.num(i) !== G.tip.to[i]) return this.plan(G.tip.to[i], this.slow(1, 0.9)); this.to = null; return; }
    if (this.to !== null || G.tip) return; const half = i ? floor(w / 2) : ceil(w / 2), any = max(0, w - 5) + floor(R() * (min(5, w) - max(0, w - 5) + 1));
    if (!this.first) { this.first = true; return this.plan(G.solo || G.glove ? near(w - mate) : G.kind === 'twins' ? near(w / 2) : R() < 0.45 + k * 0.5 ? near(half) : any, this.slow(1.25, 1.6)); }
    if (R() < 0.6) this.plan(G.kind === 'twins' ? w / 2 : part(w - mate), this.slow(1.25, 1.2)); else this.plan(this.now ?? 0, 0.6); // wait and see whether the other one changes
  }
}
// ↑ one finger more, ↓ one less, ← a fist, → all five
export function keys(K, dt, mem) { mem.dip = max(0, (mem.dip ?? 0) - dt * 5); mem.n ??= 0; for (const k of K.hits) { mem.n = { u: min(5, mem.n + 1), d: max(0, mem.n - 1), l: 0, r: 5 }[k]; mem.dip = 0.5; } mem.y = approach(mem.y ?? 0, mem.dip, 20, dt); return arm(mem.n, mem.y); }
