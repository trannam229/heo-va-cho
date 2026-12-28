// Múa lân: one lion, two people inside. Player 1 is the head, player 2 the rear, and all they do is hold their hands high or low. Bend the lion to the shape cut into every gate, stretch for the lettuce, bite!
import { vi } from '../lang.js';
import { Round, approach, clamp, dots, mix, secs, stars } from './base.js';
const { abs, max, min } = Math;
// An end of the lion is at h: 0 crawling, 0.5 upright, 1 on top of a pole. Hand heights are in shoulder widths, times in seconds.
export const RULE = {
  mid: -0.1, up: 0.75, down: 0.65, calm: [-0.4, 0.1], least: 0.3, // hands at `mid` are half way up, `up` above that all the way, `down` below it all the way down. The countdown moves the middle to where the hands like to be, between these two; the reach may shrink to `least`
  spring: 13, damp: 0.8, slack: 0.03, // how fast and how bouncy the lion follows: about 0.15 s behind the hands; trembling this small is not passed on
  blind: 0.5, sunk: -0.55, hang: -0.75, // a hand nobody has seen for so long follows the other one, unless it sank out of the bottom of the picture, then it is simply low. A hand below `hang` rests: the other one leads
  swing: 0.2, lone: 0.5, limp: [-1.15, 3.5], doze: 13, // an end plays along once it has moved this far, or three times so far with one hand while the other hangs, and until it has not moved for `doze` seconds. Whoever only ever lifts one hand and lets both hang again (so low, so long) scratches a head, no more
  window: 0.25, hold: 0.2, perfect: 0.18, pass: 0.34, // a gate takes the best moment this long before and after it arrives, for each end alone. The shape must be kept for `hold` seconds, or waving up and down would sweep through every gate
  through: 40, perfectly: 70, steady: 70, both: 90, more: 100, most: 8, // points for an end that gets through, more if it fits perfectly, and for having the shape perfect all through the last second; for two perfect ends; for every gate before this one without a crash, up to `most`
  slide: [2, 0.3], // gates that change their shape do it between these moments before they arrive
  reach: 0.4, touch: 0.25, alone: 1, tall: 0.66, // the lettuce can be had this long before it arrives; how long both must stretch until the nose is there, or one alone; how high that is
  drop: 0.45, quick: 0.5, together: 0.6, bite: 250, half: 130, sync: 100, last: 2, // the bite: hands fall this far within `quick` seconds, the two within `together`; points, up to `sync` more the closer together, and how much more the last one is worth
  rip: 2, look: 0.9, level: 0.2, sew: 0.8, longest: 6, // so many crashes in a row tear the costume. After a moment to laugh, both ends level for `sew` seconds mend it, and time does in any case
  blink: 0.2, back: 1, wait: 2, spare: 12, // when somebody has left the picture (for longer than a blink of the camera) the lion waits this long, and one second more after they are back; altogether not more than `spare`
};
export const TIMES = [3, 6.8, 10.6, 14.2, 18.2, 22.4, 25.6, 28.6, 31.4, 34.8, 38.2, 40.8, 43.4, 46, 48.2], FEAST = (n) => n % 5 === 4; // when each gate arrives; every fifth is no gate but a lettuce on a pole

// Shapes for a round: [head, rear], each 0 low, 1 middle, 2 high. No end has to be high twice running, and none may stay the same three times
export function plan(rand) {
  const L = []; TIMES.forEach((at, n) => {
    if (FEAST(n)) return void L.push([2, 2]); const a = L[n - 1], b = L[n - 2], rest = FEAST(n + 1), all = [];
    for (let h = 0; h < 3; h++) for (let r = 0; r < 3; r++) { const s = [h, r]; if (s.every((v, i) => !(v === 2 && (rest || a?.[i] === 2)) && !(n < 4 && a && abs(v - a[i]) > 1) && !(b && v === a[i] && v === b[i])) && !(a && h === a[0] && r === a[1])) all.push(s); }
    const like = n === 0 ? (s) => s[0] === 2 && s[1] === 2 : n === 1 ? (s) => s[0] === s[1] : n === 2 || slides(n) ? (s) => (rest ? s[0] + s[1] === 1 : abs(s[0] - s[1]) === 2) : (s) => s[0] !== s[1] || s[0] === 0, good = all.filter(like), from = good.length ? good : all; L.push(from[Math.floor(rand() * from.length)]);
  }); return L;
}
const slides = (n) => n === 8 || n === 11 || n === 13, shape = (E, y) => clamp(y < E.mid ? 0.5 - (0.5 * (E.mid - y)) / E.down : 0.5 + (0.5 * (y - E.mid)) / E.up, 0, 1);

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: 50 }); this.linger = 5;
    this.ends = [0, 1].map(() => ({ mid: RULE.mid, up: RULE.up, down: RULE.down, y: null, h: 0.3, v: 0, pace: 0, still: 0, past: [], swings: 0, moved: 0, mark: null, lone: false, joined: false, limp: 0, blind: { L: 0, R: 0 }, good: 0, fine: 0, slip: false, bites: 0 }));
    this.gates = plan(this.rand).map((s, n) => ({ n, at: TIMES[n], to: s.map((v) => v / 2), from: slides(n) ? s.map((v, i) => (v > s[1 - i] ? 0 : 1)) : null, feast: FEAST(n), last: n === TIMES.length - 1, held: [[0, 0], [0, 0]], mark: [0, 0], ready: [0, 0], done: false, stay: 0, one: 0, touched: null, bit: [null, null], here: false }));
    Object.assign(this, { n: 0, score: 0, passed: 0, judged: 0, streak: 0, best: 0, bad: 0, crashes: 0, bites: 0, rips: 0, rip: null, gone: 0, wait: 0, spare: RULE.spare, back: 9 });
  }
  get h() { return this.ends.map((e) => e.h); }
  get next() { return this.gates[this.n] ?? null; }
  // how high end i must be for gate g at this moment. Some gates change while they come
  goal(g, i, t = this.t) { if (!g.from) return g.to[i]; const [a, b] = RULE.slide, k = clamp((t - g.at + a) / (a - b), 0, 1); return mix(g.from[i], g.to[i], k * k * (3 - 2 * k)); }
  off(g, i) { return abs(this.ends[i].h - this.goal(g, i)); }
  fits(g, i) { return this.off(g, i) < RULE.pass; }
  // Somebody who only stands there is no lion: the gates open for them, without points and without harm. Alone, both hands must have joined in
  awake(i) { const E = this.solo ? this.ends : [this.ends[i]]; return E.every((e) => (this.solo ? e.swings : e.joined)) && this.t - max(...E.map((e) => e.moved)) < RULE.doze; }

  /* ---------- hands ---------- */
  // Turns a player's hands into the height of their end; alone, the left hand is the head and the right hand the rear. The scene calls this in the countdown too, so the lion copies them before the start.
  feel(i, inp, dt) {
    if (this.solo && i) return; const own = this.solo ? this.ends : [this.ends[i]], see = (E, k) => { const q = inp.hand[k]; E.blind[k] = q.seen !== false ? 0 : E.blind[k] + dt; return inp.live && (E.blind[k] < RULE.blind || q.y < RULE.sunk) ? q.y : null; };
    if (this.solo) { const l = see(own[0], 'L'), r = see(own[1], 'R'); this.move(0, l ?? r, inp, dt); this.move(1, r ?? l, inp, dt); return; }
    const E = own[0], l = see(E, 'L'), r = see(E, 'R'); if (l === null || r === null) return this.move(i, l ?? r, inp, dt);
    const rest = clamp((RULE.hang - min(l, r)) / 0.3, 0, 1), top = max(l, r); E.lone = rest > 0.5 && (E.lone || top - min(l, r) > 0.5); E.limp = top < RULE.limp[0] ? E.limp + dt : 0; if (E.limp > RULE.limp[1] && !E.joined) E.swings = 0; this.move(i, (inp.hy ?? (l + r) / 2) + (rest * abs(l - r)) / 2, inp, dt); // one arm is enough, if the other one hangs
  }
  move(i, y, inp, dt) {
    const E = this.ends[i]; if (y !== null) {
      const was = E.y; E.y = was === null ? y : clamp(was, y - RULE.slack, y + RULE.slack); E.pace = mix(E.pace, was === null || dt <= 0 ? 0 : abs(E.y - was) / dt, 1 - Math.exp(-8 * dt)); E.still = E.pace < 0.3 ? E.still + dt : 0; if (!inp.sure) this.learn(E, i, dt);
      E.past.push({ t: this.t, y }); while (this.t - E.past[0].t > RULE.quick) E.past.shift();
      const g = shape(E, E.y); E.mark ??= g; if (abs(g - E.mark) > (E.lone ? RULE.lone : RULE.swing)) Object.assign(E, { mark: g, moved: this.t, swings: E.swings + 1, joined: E.joined || E.swings > 1 || (!E.lone && g > 0.5) }); if (E.still > 0.3) E.mark = g;
    }
    const to = E.y === null ? 0.3 : shape(E, E.y), n = Math.max(1, Math.ceil(dt * 60)), s = dt / n; for (let k = 0; k < n; k++) { E.v += (RULE.spring ** 2 * (to - E.h) - 2 * RULE.damp * RULE.spring * E.v) * s; E.h = clamp(E.h + E.v * s, -0.04, 1.04); }
  }
  // Everybody is built differently, and arms get tired. In the countdown the middle goes to where the hands rest; later, whoever holds still on the way up (or down) has given what they have, and the scale comes to meet them
  learn(E, i, dt) {
    const d = E.y - E.mid; if (!this.t) { if (E.still > 0.4 && E.y > RULE.hang && E.y < 0.3) E.mid = approach(E.mid, clamp(E.y, ...RULE.calm), 2, dt); return; }
    const g = this.next, want = !g || this.rip ? 0.5 : this.goal(g, i); if (d > E.up) E.up = approach(E.up, min(d, RULE.up), 0.5, dt); else if (want > 0.9 && d > 0.1 && E.still > 0.15 && !g?.touched) E.up = approach(E.up, max(d, RULE.least), 2.2, dt);
    if (-d > E.down) E.down = approach(E.down, min(-d, RULE.down), 0.5, dt); else if (want < 0.1 && d < -0.1 && E.still > 0.15) E.down = approach(E.down, max(-d, RULE.least), 2.2, dt);
  }

  /* ---------- the round ---------- */
  update(dt, inputs) {
    const crew = this.solo ? [inputs[0]] : inputs; if (this.over) return crew.forEach((q, i) => this.feel(i, q, dt)); const still = this.pause(crew.some((q) => !q.live), dt); crew.forEach((q, i) => this.feel(i, q, dt)); const g = this.next;
    if (still) { for (const e of this.ends) e.past = e.past.slice(-1); if (g && g.bit.every((t) => t === null)) g.touched = null; return; } // hands that sink while somebody is away are no bite: the lettuce starts again
    if (!this.tick(dt) || !g) return; if (this.rip) this.mend(dt); if (!g.feast && this.t > g.at - 1 && this.t <= g.at) for (const i of [0, 1]) if (this.off(g, i) < RULE.perfect) g.ready[i] += dt; if (!g.here && this.t > g.at - (g.feast ? RULE.reach : RULE.window)) { g.here = true; this.emit('here', { n: g.n, feast: g.feast }); } if (g.here) (g.feast ? this.feast(g, dt) : this.gate(g, dt));
  }
  // somebody is out of the picture: everything waits, and starts again a second after they are back. True while it waits
  pause(gone, dt) {
    if (gone) { this.gone += dt; if (this.gone < RULE.blink) return false; this.back = 0; if (this.gone < RULE.wait && this.spare > 0) { this.spare -= dt; this.wait = RULE.back; return true; } this.wait = 0; return false; }
    if (this.gone >= RULE.blink && this.spare > 0) this.wait = RULE.back; this.gone = 0; this.back += dt; if (this.wait <= 0) return false; this.wait -= dt; this.spare -= dt; return true;
  }
  gate(g, dt) {
    for (const i of [0, 1]) [RULE.pass, RULE.perfect].forEach((most, k) => { const q = g.held[i]; q[k] = this.off(g, i) < most ? q[k] + dt : 0; if (q[k] > RULE.hold - 1e-6) g.mark[i] = max(g.mark[i], k + 1); }); const late = this.t >= g.at + RULE.window, on = [0, 1].map((i) => this.awake(i)); if (!late && !(this.t >= g.at && g.mark.every((v, i) => v === 2 || !on[i]))) return;
    this.pass(g); if (this.back < RULE.back || this.rip || !on.includes(true)) return this.emit('free', { n: g.n });
    const grade = g.mark.map((v, i) => (on[i] ? v : null)), ok = !grade.includes(0), all = !grade.includes(null); let pts = 0; this.judged++;
    grade.forEach((v, i) => { const E = this.ends[i]; if (v === null) return; E.slip = !v; if (v) E.good++; if (v === 2) E.fine++; if (v) pts += RULE.through + (v - 1) * RULE.perfectly + Math.round(min(1, g.ready[i]) * RULE.steady); });
    if (ok) { this.bad = 0; this.passed++; if (all) this.streak++; this.best = max(this.best, this.streak); pts += min(max(0, this.streak - 1), RULE.most) * RULE.more; if (grade[0] === 2 && grade[1] === 2) pts += RULE.both; } else { this.crashes++; this.bad++; this.streak = 0; }
    this.score += pts; this.emit(ok ? 'gate' : 'crash', { n: g.n, grade, pts, streak: this.streak, h: this.h }); if (this.bad >= RULE.rip) { this.bad = 0; this.rips++; this.rip = { t: 0, sew: 0 }; this.emit('rip'); }
  }
  pass(g) { g.done = true; this.n++; }
  // the torn costume: gates let the two halves pass until they are one lion again, and for one second more: hands that were level have no shape yet
  mend(dt) { const r = this.rip; r.t += dt; if (r.t > RULE.look) r.sew = abs(this.ends[0].h - this.ends[1].h) < RULE.level ? r.sew + dt : max(0, r.sew - dt); if (r.sew < RULE.sew && r.t < RULE.longest) return; this.rip = null; this.back = 0; this.emit('sewn', { alone: r.sew < RULE.sew }); }
  // the lettuce: stretch until the nose is there, then let go, both at once
  feast(g, dt) {
    const until = g.last ? 99 : this.gates[g.n + 1].at - 1.4, on = [0, 1].map((i) => this.awake(i)), high = [0, 1].map((i) => on[i] && this.ends[i].h > RULE.tall), first = g.bit.filter((t) => t !== null);
    if (g.touched === null) { const all = on.includes(true) && high.every((v, i) => v || !on[i]) && (!this.solo || high[0]); g.stay = all && !this.rip ? g.stay + dt : 0; g.one = high.includes(true) && !this.rip ? g.one + dt : 0; if (g.stay > RULE.touch || g.one > RULE.alone) { g.touched = this.t; this.emit('touch', { n: g.n }); } }
    else { for (const i of [0, 1]) if (on[i] && g.bit[i] === null && max(...this.ends[i].past.filter((q) => q.t >= g.touched - 0.2).map((q) => q.y), -9) - this.ends[i].past.at(-1).y >= RULE.drop) { g.bit[i] = this.t; this.emit('snap', { who: i, n: g.n }); }
      const done = g.bit.filter((t) => t !== null), full = done.length === 2 && abs(g.bit[0] - g.bit[1]) <= RULE.together; if (full || (first.length && this.t - first[0] > RULE.together)) return this.bitten(g, full); }
    if (this.t > until && !first.length) { this.pass(g); this.emit('leave', { n: g.n }); }
  }
  bitten(g, full) { const pts = Math.round((full ? RULE.bite + RULE.sync * (1 - abs(g.bit[0] - g.bit[1]) / RULE.together) : RULE.half) * (g.last ? RULE.last : 1)); this.pass(g); this.score += pts; this.bites++; g.bit.forEach((t, i) => { if (t !== null) this.ends[i].bites++; }); if (full) { this.streak++; this.best = max(this.best, this.streak); } this.emit('bite', { n: g.n, full, pts, last: g.last, who: full ? null : g.bit[0] !== null ? 0 : 1 }); }
  finish() { if (this.over) return; const g = this.next; if (g?.feast && g.bit.some((t) => t !== null)) this.bitten(g, false); this.rip = null; super.finish(); } // the whistle in the middle of a bite: what is in the mouth counts

  hud() { return { mid: vi`${this.passed} cổng`, note: this.over ? vi`Hết giờ!` : this.wait > 0 ? vi`Chờ một chút nhé` : vi`${secs(this.left)} giây${this.streak > 2 ? vi` · ${this.streak} lần liền` : ''}`, bar: this.t / this.time }; }
  // Tells what to do until somebody has done it a few times, and again after a crash
  cue(i) {
    const g = this.next; if (!g || this.over || this.wait > 0 || (this.solo && i)) return null; const own = this.solo ? [0, 1] : [i], E = own.map((k) => this.ends[k]), soon = g.at - this.t;
    if (this.rip) return this.rip.t < 0.5 ? null : { icon: 'hold', word: this.solo ? vi`Hai tay ngang nhau!` : vi`Tay cao bằng nhau!`, kind: 'now', k: clamp(this.rip.sew / RULE.sew, 0, 1) };
    if (g.feast && soon < 1.6 && (g.last || E.some((e) => e.bites < 1) || E.some((e) => !e.swings))) { if (g.touched === null) return own.every((k) => this.ends[k].h > RULE.tall) ? { icon: 'hold', word: vi`Giữ trên cao!`, kind: '' } : { icon: 'up', word: vi`Vươn thật cao!`, kind: 'now', k: clamp(1 - soon / 1.6, 0, 1) }; return own.every((k) => g.bit[k] !== null) ? null : { icon: 'chop', word: vi`Đớp! Hạ tay nhanh!`, kind: 'now' }; }
    if (!own.some((k) => this.awake(k))) return { icon: 'up', word: this.solo ? (E.some((e) => e.swings) ? vi`Giơ cả hai tay!` : vi`Giơ tay nâng lân!`) : E[0].lone ? vi`Giơ cả hai tay!` : E[0].h > 0.55 ? vi`Giơ cao hơn nữa!` : vi`Giơ tay nâng lân!`, kind: '' };
    if (g.feast || soon > 2.6) return null; const off = own.filter((k) => (this.ends[k].good < 3 || this.ends[k].slip) && !this.fits(g, k)); if (!off.length) return null;
    const side = (k) => { const to = this.goal(g, k), up = to > this.ends[k].h; return { up, word: to > 0.25 && to < 0.75 ? vi`Ngang vai!` : up ? vi`Giơ cao!` : vi`Hạ thấp!` }; }, a = side(off[0]), b = off[1] === undefined ? a : side(off[1]), k = clamp(1 - soon / 2.6, 0, 1), now = soon < 1 ? 'now' : '';
    if (!this.solo || (off.length === 2 && a.word === b.word)) return { icon: a.word === vi`Ngang vai!` ? 'wide' : a.up ? 'up' : 'low', word: a.word, kind: now, k };
    const o = off[0]; return { icon: a.up ? 'up' : 'low', word: vi`Tay ${o ? vi`phải` : vi`trái`} ${a.up ? vi`lên` : vi`xuống`}!`, kind: now, k };
  }
  result() {
    const s = Math.round(this.score), of = this.gates.length - 3, [a, b] = this.ends; return { value: s, big: vi`${this.passed} cổng`, sub: vi`Múa lân đón Tết, Sa Pa`, winner: null, stars: stars(s, 4000, 8500), rows: [[vi`Điểm`, dots(s)], [vi`Chui lọt cổng`, vi`${this.passed} trên ${of}`], [this.solo ? vi`Tay trái khít cổng` : vi`Đầu lân khít cổng`, vi`${a.fine} lần`], [this.solo ? vi`Tay phải khít cổng` : vi`Đuôi lân khít cổng`, vi`${b.fine} lần`], [vi`Bắp cải đớp được`, vi`${this.bites} trên 3`], [vi`Áo lân bị rách`, vi`${this.rips} lần`]], stats: [[this.passed, vi`cổng`], [this.bites, vi`bắp cải`], [dots(s), vi`điểm`]] };
  }
}

// Puts hands where a person would. It sees the next shape a little late, sometimes misreads it, never hits a height exactly. Alone it plays both hands. skill 0..1
const HAND = (h) => RULE.mid + (h < 0.5 ? (h - 0.5) * 2 * RULE.down : (h - 0.5) * 2 * RULE.up);
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, side: [0, 1].map(() => ({ y: 0.2, to: 0.2, n: -1, wait: 0, err: 0, wrong: false, drop: 0, gap: 0 })) }); }
  input(G, i, dt) {
    const y = [0, 1].map((k) => (G.solo ? this.hand(G, k, dt) : k === i ? this.hand(G, k, dt) : 0)), [l, r] = G.solo ? y : [y[i], y[i]], a = HAND(l), b = HAND(r); return { hy: (a + b) / 2, hand: { L: { x: -0.35, y: a }, R: { x: 0.35, y: b } }, elbow: { L: a * 0.5 - 0.3, R: b * 0.5 - 0.3 }, energy: 0.4 };
  }
  hand(G, k, dt) {
    const s = this.side[k], q = this.skill, R = this.rand, g = G.next; if (!g || G.over) return (s.y = approach(s.y, 0.5, 5, dt)); if (s.n !== g.n) { s.n = g.n; s.wait = mix(0.75, 0.28, q) + R() * mix(0.9, 0.15, q); s.err = (R() + R() - 1) * mix(0.5, 0.12, q); s.wrong = R() > mix(0.62, 1.02, q); s.gap = mix(0.55, 0.2, q) + R() * mix(0.6, 0.15, q); }
    if (g.touched !== null) { if ((s.gap -= dt) < 0) s.to = 0.1; } else if ((s.wait -= dt) < 0) s.to = G.rip && !g.feast ? 0.5 + s.err * 0.5 : clamp((s.wrong ? 0.5 : g.feast ? (g.at - G.t < 1.6 ? 1 : 0.5) : G.goal(g, k, G.t - mix(0.4, 0.2, q))) + s.err, 0, 1);
    return (s.y = approach(s.y, s.to, g.touched !== null ? 11 : mix(4, 8, q), dt));
  }
}
// Up and down for your end, neither is the middle. Alone they are the head, and right and left lift and lower the rear.
export function keys(K, dt, mem, G) {
  const a = 0.5 + (K.u - K.d) / 2, b = G?.solo ? 0.5 + (K.r - K.l) / 2 : a; mem.y ??= [0.5, 0.5]; mem.y = mem.y.map((y, n) => approach(y, n ? b : a, 10, dt)); const [l, r] = mem.y.map(HAND); return { hy: (l + r) / 2, sure: true, hand: { L: { x: -0.35, y: l }, R: { x: 0.35, y: r } }, energy: 0.2 };
}
