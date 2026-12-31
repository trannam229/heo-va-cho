// Oẳn tù tì, and then the quicker hand: whoever wins the signs slams an inflatable hammer, whoever loses pulls a rice-cooker lid over the head.
import { vi, comma } from '../lang.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
export const RULE = {
  rounds: 8, final: 2, by: 34, // the last `final` rounds count double; they start early when the clock has passed `by`, so that a round with many draws still ends in time
  beat: 0.55, slow: 0.68, fast: 0.42, lead: 0.7, // seconds between "oẳn", "tù", "tì" and "ra!": usually, the very first time, and after a draw; and a breath before the first one
  from: 0.15, to: 1.1, more: 0.3, read: 0.175, agree: 3, fist: 0.8, // hands are read from 0.15 s before "ra!" to 1.1 s after it (`more` for one that has only just opened), at the pace of the camera, which only tells what it saw last. Three readings in a row (0.35 s) settle a sign. Many people pump a fist to the chant, and the camera still remembers that fist when the hand has long opened: a rock from before "ra!" has to stay until 0.8 s. Measured: 99% read right, 96% from people who open 0.3 s late (with 0.65 s only 89%)
  draws: 3, extra: 2, // after so many draws in a row the round is called off, or two people resting on their fists would play for ever. The very last round is worth waiting for: two more
  tries: 2, // so often the chant is repeated for somebody who shows nothing, once less every time it did not help
  soon: 0.2, rash: 0.3, wait: 0.9, // nobody can react sooner than `soon` after the hands are shown; who moved then, or up to `rash` before, was only waving, and may move again `wait` after the reveal
  act: 0.6, window: 1.6, // the big hands act out who beats whom (a quick head may already move), then this much time to slam or guard
  tie: 0.085, late: 0.2, fly: 0.12, blind: 0.3, // two moves this close clang; a camera may report a move this late, or as late as it has been seen to; a hammer needs this long to come down; no verdict about somebody the camera has not seen for so long during the duel
  grace: [0.03, 0.2, 0.4], // for every point somebody is behind, his right move may come this much later than the other one's and still clang, up to so much: a small child against a parent then has a hand in most rounds. Never more, or a hammer would go through a lid that everybody has seen closed. The third number is for both in the warm-up duel, where the hammer is slow anyway: a beginner then starts with a clang and a point
  aid: 0.45, // a player who gets help (this.aid, 0..1) has a bigger hammer and a bigger lid, until he is more than a hit ahead (half a hit with half the help): a child is nearly always about 0.2 s too late, with either. His move may come this much later (0.32 s with half the help), and a lid that would have been too late counts as if it had come so much sooner. What clangs without help still clangs, the other one keeps his point. On a lid that is already closed his hammer only clangs, for nobody's lid ever fails, but it pays like a hit
  swing: 0.12, stay: 0.25, // and nobody gets that help who does the same in every duel and never looks at the signs. Hands up, a pause, then the hammer: one honest swing takes even slow arms no longer than `swing` from the lift to the slam (after `lift` is given back). Or swinging the hammer always: a lid that only its size makes good has to be held for `stay` seconds, and in a swing the hands are down again after 0.15 to 0.22 s
  lift: 0.2, // measured: a slam starts with lifting the hands, so the camera sees it 0.16 s (quick arms) to 0.21 s (slow ones) later than hands thrown up at the same moment. Given back to whoever really lifts them after the hands are shown, by `rise` shoulder widths, or the lid would always win
  rise: 0.4, drop: 0.5, fall: 0.18, // the hand that has just shown a sign often slams straight down from the chest. The tracker reports nothing then, so a hand that falls `drop` within `fall` seconds is a slam too: known 0.2 to 0.24 s after it began, against 0.18 s for hands thrown up. Somebody who only lowers a hand takes 0.5 s and stays below that
  daze: 0.5, sulk: 0.6, // the wrong move costs this much time; hands lifted this long without a slam are no wind-up any more
  hit: 2, block: 1, rest: { hit: 1.6, block: 1.35, clang: 1.45, miss: 1.1, spare: 0.9, draw: 0.85, again: 1.1 }, // points, and how long everybody enjoys what happened
};
export const BEATS = { keo: 'bao', bao: 'bua', bua: 'keo' }, SIGNS = Object.keys(BEATS); // what each sign beats

export class Game extends Round {
  constructor(o) {
    super({ ...o, time: Infinity }); Object.assign(this, { n: -1, last: 0, calls: 0, duels: 0, att: null, slam: null, guard: null, due: 0, shown: 0, tried: 0, draws: 0 });
    this.p = [0, 1].map(() => ({ score: 0, value: 0, hits: 0, blocks: 0, clangs: 0, silly: 0, times: [], pick: null, was: null, seen: false, care: RULE.tries, daze: 0, rash: -9, out: 0, blind: 0, late: RULE.late, pair: 0, up: false, raised: -9, wind: null, nudge: 0, knows: [false, false], low: 9, rise: 0, trail: [[], []] })); this.next();
  }
  get worth() { return this.last ? 2 : 1; }
  get warm() { return !this.duels; } // until the first hammer has come down everything is slow, and a hit costs only half
  get blow() { return this.warm ? RULE.hit / 2 : RULE.hit; } // what a hit is worth
  big(who) { return this.p[who].score - this.p[1 - who].score <= RULE.hit * this.aid[who] && !this.p[who].foul ? Math.sqrt(this.aid[who]) : 0; } // how big his hammer and his lid are, 0..1. Not after a wrong move in this duel, or doing the same every time would pay
  fair(who) { const [each, most, first = 0] = RULE.grace; return RULE.tie + (this.solo && who ? 0 : this.warm ? first : clamp((this.p[1 - who].score - this.p[who].score) * each, 0, most)); } // how much later this player's move may come and still clang. The computer gets nothing extra: it already follows the player's level
  slack(who) { return Math.max(this.fair(who), RULE.tie + RULE.aid * this.big(who)); } // the same with a bigger hammer or lid
  get shut() { return this.shown + RULE.act + RULE.window; }
  next() {
    this.n++; this.tried = this.draws = 0; const final = !this.last && (this.n >= RULE.rounds - RULE.final || this.t > RULE.by); if (final) { this.last = this.n + RULE.final; this.emit('final'); }
    if (this.last && this.n === this.last) return this.finish(); this.call(this.warm ? RULE.slow : RULE.beat, this.n === 0 || final ? RULE.lead : 0.15);
  }
  call(beat, pause = 0) { // start the chant
    Object.assign(this, { phase: 'chant', beat, start: this.t + pause, k: 0, att: null, slam: null, guard: null, calls: this.calls + 1 }); this.ra = this.start + 3 * beat; this.look = this.ra - RULE.from;
    for (const c of this.p) Object.assign(c, { pick: null, run: { s: null, n: 0, at: 0 }, votes: { keo: 0, bua: 0, bao: 0 }, reads: { keo: 0, bua: 0, bao: 0 }, daze: 0, foul: false, wind: null, lucky: false });
  }
  update(dt, inputs) {
    if (!this.tick(dt)) return;
    inputs.forEach((q, i) => {
      const c = this.p[i]; c.out = q.live && (q.energy !== 0 || q.hand.L.seen === undefined) ? 0 : c.out + dt; if (c.out) c.blind += dt; // a filmed body always trembles a little: no energy at all means no new picture for 0.35 s, long before `live` ends
      c.pair = q.hand.L.seen !== false && q.hand.R.seen !== false ? Math.min(0.5, c.pair + dt) : Math.max(0, c.pair - dt); c.nudge = Math.max(0, c.nudge - dt);
    }); const moves = this.moves(inputs);
    if (this.phase === 'chant') { while (this.k < 3 && this.t >= this.start + this.k * this.beat) this.emit('beat', { n: this.k++ }); if (this.t >= this.ra) { this.phase = 'show'; this.emit('ra'); } }
    if (this.phase === 'chant' || this.phase === 'show') { this.watch(inputs); if (this.phase === 'show') { for (const m of moves) this.p[m.who].rash = m.at; this.reveal(); } }
    else if (this.phase === 'duel') { for (const m of moves) this.judge(m); this.settle(); }
    else { const m = this.done === 'block' && this.slam === null && moves.find((q) => q.slam && q.who === this.att); if (m) { this.slam = m.at; this.emit('bonk', { who: this.att }); } if (this.t >= this.until) { if (this.then) this.then(); else this.next(); } } // too late, but what a sound
  }
  // everybody's slams and guards, oldest first. sure: a key or the computer, exact to the moment and without a wind-up. firm: both hands were in the picture
  moves(inputs) {
    const duel = this.phase === 'duel'; return inputs.flatMap((q, who) => {
      const c = this.p[who], out = [], fell = duel && this.follow(q, c); for (const e of q.ev) { const sure = e.from !== undefined, slam = e.k === 'chop' ? sure || c.pair > 0.15 || c.seen : e.k === 'swing' && e.kind === 'down' && c.seen; if (e.k === 'one') c.nudge = 1; if (e.k === 'raise') c.raised = this.t; c.late = Math.min(0.4, Math.max(sure ? 0 : c.late, e.age ?? 0)); if (slam || e.k === 'raise') out.push({ who, slam, sure, firm: sure || c.pair > 0.15, at: this.t - e.age - (slam && !sure && c.rise > RULE.rise ? RULE.lift : 0) }); } // one hand coming down, with the other out of the picture, may also have scratched a head: it only counts from somebody who has shown a sign
      if (fell && who === this.att && c.seen && c.rise < RULE.rise && this.t > this.shown + RULE.soon + 0.05) out.push({ who, slam: true, sure: false, at: this.t - 0.05 });
      if (q.up && !c.up && this.t - c.raised > 0.4) out.push({ who, slam: false, sure: false, at: this.t - 0.1 }); else if (q.up && duel && who !== this.att && this.t >= this.shown + RULE.wait) out.push({ who, slam: false, sure: false, at: this.t }); c.up = q.up; return out; // the hands went up one after the other, or were never quite down; or they have been up all the time, which is a guard as well, but a late one
    }).sort((a, b) => a.at - b.at);
  }
  follow(q, c) { // where the hands go once the signs are shown. True when one of them drops like a stone
    const H = [q.hand.L, q.hand.R], y = Math.max(...H.map((h) => (h.seen === false ? -9 : h.y))); if (y > -9) { c.low = Math.min(c.low, y); c.rise = Math.max(c.rise, y - c.low); }
    return H.map((h, k) => { const l = c.trail[k]; if (!h.seen) return (l.length = 0) > 0; l.push([this.t, h.y]); while (this.t - l[0][0] > RULE.fall) l.shift(); return l[0][1] - h.y > RULE.drop; }).some(Boolean);
  }
  watch(inputs) {
    if (this.t < this.look) return; this.look += RULE.read; const s0 = this.t - this.ra + RULE.from;
    inputs.forEach((q, i) => { const c = this.p[i], r = c.run, s = q.live ? q.sign : null; if (c.pick) return; if (!s) { r.s = null; r.n = 0; return; } if (r.s === s) r.n++; else c.run = { s, n: 1, at: this.t }; c.votes[s] += 0.3 + s0; c.reads[s]++; });
    if (this.t >= this.ra) for (const c of this.p) { const r = c.run; if (!c.pick && r.n >= RULE.agree && (r.s !== 'bua' || r.at > this.ra + 0.1 || this.t >= this.ra + RULE.fist)) c.pick = r.s; } // settled signs stay: no second thoughts after a look at the other hand
  }
  reveal() {
    const P = this.p, end = this.t >= this.ra + RULE.to; if ((!end && P.some((c) => !c.pick)) || (this.t < this.ra + RULE.to + RULE.more && P.some((c) => !c.pick && c.run.s && c.run.n < RULE.agree && c.run.at > this.ra + 0.3))) return; // a hand that has only just opened is waited for
    for (const c of P) { const [s] = Object.entries(c.votes).sort((a, b) => b[1] - a[1])[0], r = c.run; if (!c.pick) c.pick = r.n > 1 && r.at > this.ra + 0.1 ? r.s : c.reads[s] > 1 ? s : null; } // the sign it ended with, or else the one seen most
    const lost = [0, 1].filter((i) => !P[i].pick); if (lost.length && this.tried < Math.max(...lost.map((i) => P[i].care))) { this.tried++; for (const i of lost) P[i].seen = false; this.emit('again', { who: lost }); return this.pause('again', () => this.call(RULE.beat)); }
    P.forEach((c, i) => { c.seen = !!c.pick; if (c.pick) c.care = RULE.tries; else { c.care = Math.max(0, c.care - 1); const free = SIGNS.filter((s) => s !== P[1 - i].pick); c.pick = free[(this.rand() * free.length) | 0]; c.lucky = true; this.emit('wink', { who: i }); } c.was = c.pick; }); // the toad never makes a draw: without the hand model a third of the round went by with them
    const [a, b] = P.map((c) => c.pick); this.shown = this.t; this.att = a === b ? null : +(BEATS[b] === a); this.emit('show', { a, b, att: this.att }); if (a === b) { this.emit('draw', { sign: a }); return this.pause('draw', ++this.draws < RULE.draws + (this.n + 1 === this.last ? RULE.extra : 0) ? () => this.call(RULE.fast) : null); }
    this.phase = 'duel'; this.gone = false; P.forEach((c, i) => { Object.assign(c, { blind: 0, low: 9, rise: 0, trail: [[], []] }); if (this.shown - c.rash < RULE.rash) this.rash(i); });
  }
  rash(who) { const c = this.p[who]; if (c.daze) return; c.daze = this.shown + RULE.wait; c.foul = true; this.emit('rash', { who }); }
  judge({ who, slam, sure, firm, at }) {
    const c = this.p[who], mine = who === this.att; if (at > this.shut || at < c.daze) return; if (!mine && slam && firm && this.guard !== null && (this.slam === null || this.gift)) { if (at > this.held) return; this.guard = null; return this.wrong(who, at); } // a lid that is let go before the hammer comes covers nobody. Without this, throwing the hands up and slamming them down is right for both, and nobody has to look who has won
    if ((mine ? this.slam : this.guard) !== null || (!mine && slam && !firm)) return; // half a picture proves nothing against anybody
    if (mine && !slam && !sure) { c.wind ??= at; return; } // lifting the hammer
    if (at < this.shown + RULE.soon) return this.rash(who); if (mine !== slam) return this.wrong(who, at);
    c.knows[+slam] = true; if (slam) { this.slam = at; c.foul ||= c.wind !== null && at - c.wind > RULE.swing; this.emit('slam', { who }); } else { this.guard = at; this.emit('lid', { who }); }
    const { late } = this.p[1 - who], fair = this.fair(1 - who), slack = this.slack(1 - who), wait = Math.max(RULE.late, late), both = this.slam !== null && this.guard !== null, gap = both ? this.guard - this.slam : 0, def = 1 - this.att;
    if (!slam) this.held = this.big(1 - who) ? at + fair + RULE.lift + wait : Infinity; this.gift = gap > this.fair(def) && gap <= this.slack(def); // held: from when on a closed lid may be let go although a bigger hammer is still waited for. gift: only the bigger lid saves him. Then the hands must `stay` up
    this.due = both ? this.t + (this.gift ? RULE.stay : RULE.fly) : slam ? Math.max(this.t + RULE.fly, at + slack + late) : at + slack + RULE.lift + wait; // not before the other one's camera can no longer change it; and a lid waits a moment for its hammer, for the sake of the clang
  }
  wrong(who, at) { const c = this.p[who]; c.silly++; c.foul = true; c.daze = at + RULE.daze; this.emit('silly', { who, slam: who !== this.att }); }
  settle() {
    const { slam: s, guard: g, att } = this, A = this.p[att]; if (!this.gone && this.t >= this.shown + RULE.act) { this.gone = true; this.emit('go', { who: att }); }
    if (s === null && A.wind !== null && this.t - A.wind > RULE.sulk) { this.wrong(att, A.wind); A.wind = null; A.daze = 0; } // the time is lost anyway
    const none = s === null && g === null; if (this.t < (none ? this.shut + RULE.late : this.due)) return; if (this.p.some((c) => c.blind > RULE.blind)) return this.close('spare'); if (none) return this.close('miss'); if (this.p.some((c) => c.out)) return; // never at the expense of somebody the camera has lost
    const d = s === null ? -1 : g === null ? 1 : g - s, late = d > 0 ? 1 - att : att, big = this.big(late), far = Math.abs(d) - 1e-6, block = () => this.close('block', [1 - att], RULE.block, 700, g); if (d > 0 && big && far > this.fair(late) && far <= RULE.aid * big - RULE.tie) return block(); if (far <= this.slack(late)) return this.close('clang', [att, 1 - att], RULE.block, 480, Math.min(s, g)); if (d > 0) this.close('hit', [att], this.blow, 800, s); else block();
  }
  close(k, who = [], pts = 0, base = 0, at = 0) {
    const rt = at - this.shown, quick = clamp(1 - (rt - 0.35) / 0.7, 0, 1), w = this.worth, first = k === 'clang' && this.big(who[0]) ? this.blow : pts; for (const i of who) { const c = this.p[i]; c.score += (i === who[0] ? first : pts) * w; c.value += (base + 600 * quick) * w; c[k + 's']++; if (k !== 'clang') c.times.push(rt); }
    if (who.length) this.duels++; this.emit(k, { who: who[0] ?? null, on: this.att === null ? null : 1 - this.att, pts: first * w, quick, n: this.n, end: this.n + 1 === this.last }); this.pause(k);
  }
  pause(k, then = null) { this.phase = 'end'; this.done = k; this.then = then; this.until = this.t + RULE.rest[k]; }
  hud() { const [a, b] = this.p.map((c) => c.score), s = this.phase; return { a, b, mid: vi`Ván ${Math.min(this.n, (this.last || 99) - 1) + 1}`, note: this.last ? vi`gấp đôi!` : this.warm ? vi`làm nóng` : vi`oẳn tù tì`, bar: s === 'chant' ? clamp((this.t - this.start) / (3 * this.beat), 0, 1) : s === 'show' ? 1 : s === 'duel' ? clamp((this.shut - this.t) / RULE.window, 0, 1) : 0 }; }
  cue(i) {
    const c = this.p[i], lost = !c.seen && this.calls > 1, learn = this.phase === 'duel' ? !c.knows[+(i === this.att)] : this.n < 2; if (this.phase === 'chant') return this.warm || lost ? { icon: 'hold', word: lost ? vi`Giơ bàn tay ra trước` : vi`Nắm tay chờ`, kind: '' } : null;
    if (this.phase === 'show') return !c.pick && (learn || lost) ? { icon: 'one', word: vi`Ra búa, kéo, bao!`, kind: 'now' } : null; if (this.phase !== 'duel') return null; if (this.t < c.daze) return { icon: 'still', word: c.daze === this.shown + RULE.wait ? vi`Vội quá, khoan!` : vi`Nhầm rồi!`, kind: 'stop' };
    const slow = this.t - this.shown > 1, k = clamp((this.shut - this.t) / RULE.window, 0, 1); if (i === this.att) return this.slam === null && (learn || slow) ? { icon: 'chop', word: vi`Vung búa, đập!`, kind: 'now', k } : null;
    return this.guard === null && (learn || slow || c.nudge > 0) ? { icon: 'up', word: c.nudge > 0 ? vi`Giơ cả hai tay!` : vi`Giơ tay, che đầu!`, kind: 'now', k } : null;
  }
  result() {
    const [x, y] = this.p, v = this.p.map((c) => Math.round(Math.min(20000, c.value))), best = this.p.map((c) => (c.times.length ? Math.min(...c.times) : null)), sec = (t) => (t === null ? '–' : t.toFixed(2).replace('.', comma)), pair = (f) => (this.solo ? `${f(0)}` : `${f(0)} : ${f(1)}`), top = this.solo ? v[0] : Math.max(...v), quick = this.solo ? best[0] : best.filter((t) => t !== null).sort((a, b) => a - b)[0] ?? null, big = `${x.score} : ${y.score}`, points = this.solo ? [[dots(top), vi`điểm`]] : []; // two people are told one score only: quick hands could lose the round and still have more points
    return { value: v[0], big, sub: vi`Oẳn tù tì, đêm hội Sa Pa`, winner: x.score === y.score ? null : +(y.score > x.score), stars: stars(top, 4500, 8500),
      rows: [[vi`Tỉ số`, big], [vi`Đập trúng`, pair((i) => this.p[i].hits)], [vi`Che kịp`, pair((i) => this.p[i].blocks)], [vi`Búa chạm nắp nồi`, x.clangs], [vi`Nhanh nhất, giây`, pair((i) => sec(best[i]))], ...points.map(([n]) => [vi`Điểm`, n])], stats: [[big.replaceAll(' ', ''), vi`tỉ số`], [sec(quick), vi`giây, nhanh nhất`], ...points] };
  }
}

// Hands without a camera: pumping to the chant, held out with a sign, lifted, or slammed. h: how high they want to be
const TOP = 0.85, CHEST = -0.42, reach = (m, L, R, rate, dt) => { m.L = approach(m.L ?? CHEST, L, rate, dt); m.R = approach(m.R ?? CHEST, R, rate, dt); return { hy: (m.L + m.R) / 2, hand: { L: { x: -0.3, y: m.L }, R: { x: 0.3, y: m.R } } }; };
const pump = (G) => (G.phase === 'chant' && G.t > 0 ? CHEST + 0.34 * Math.abs(Math.sin(((G.t - G.start) / G.beat) * Math.PI)) - 0.17 : CHEST); // down on the drum

// Plays through the same inputs as a person. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, m: {}, call: 0, sign: null, plan: null, down: 0, up: 0 }); }
  choose(o) { const w = SIGNS.map((s) => (o.was && BEATS[s] === o.was ? 1.45 : 1)); let r = this.rand() * w.reduce((a, b) => a + b); return SIGNS[w.findIndex((x) => (r -= x) < 0)] ?? 'bua'; } // likes what would have beaten your last sign, a little
  // see who has won, understand it, move: a slow head also mixes up hammer and lid
  think(G, i) {
    const k = this.skill, R = this.rand, n = R() + R() + R() - 1.5, ahead = G.solo ? clamp((G.p[i].score - G.p[1 - i].score) * 0.06, -0.09, k > 1 ? 0 : 0.45) : 0, right = G.att === i ? 'slam' : 'guard', at = G.shown + Math.max(0.3, mix(0.82, 0.42, k) + n * mix(0.42, 0.2, k) + ahead);
    return R() < mix(0.24, 0.02, k) ? { at: at - 0.05, act: right === 'slam' ? 'guard' : 'slam', then: { at: at + 0.6, act: right } } : { at, act: right };
  }
  input(G, i, dt) {
    const ev = [], P = G.phase, duel = P === 'duel'; this.down = Math.max(0, this.down - dt); this.up = Math.max(0, this.up - dt);
    if (G.calls !== this.call) { this.call = G.calls; this.next = this.choose(G.p[1 - i]); this.opens = G.ra + this.rand() * mix(0.3, 0.08, this.skill); this.plan = null; } if (duel && !this.plan) this.plan = this.think(G, i); if (!duel && P !== 'end') this.plan = null;
    this.sign = P === 'show' || (P === 'chant' && G.t > 0) ? (G.t >= this.opens ? this.next : null) : P === 'end' && G.done === 'draw' ? this.next : null; const q = this.plan; let L = pump(G), R = L;
    if (G.t === 0) this.sign = SIGNS[Math.floor(this.clock = ((this.clock ?? 0) + dt) % 3)]; // warming up while everybody waits
    if (q?.act && duel && G.t >= q.at) { ev.push({ k: q.act === 'slam' ? 'chop' : 'raise', age: 0, from: 0, power: 0.5 }); if (q.act === 'slam') this.down = 0.5; else this.up = 0.9; this.plan = q.then ?? {}; }
    else if (q?.act === 'slam' && duel && q.at - G.t < 0.3) R = TOP; // the wind-up, for everybody to see
    if (this.down > 0) L = R = -0.85; else if (this.up > 0) L = R = TOP; return { ...reach(this.m, L, R, this.down > 0 || this.up > 0 ? 24 : 13, dt), up: this.up > 0, energy: this.down || this.up ? 3 : 0.6, sign: this.sign, ev };
  }
}
// ← scissors, ↑ rock, → paper while the drum beats; then ↓ slams and ↑ throws up the hands
export function keys(K, dt, mem, G) {
  const ev = [], m = (mem.m ??= {}), hit = (k) => K.hits.includes(k), duel = G && G.phase === 'duel'; mem.down = Math.max(0, (mem.down ?? 0) - dt); mem.up = Math.max(0, (mem.up ?? 0) - dt); if (G && mem.call !== G.calls) { mem.call = G.calls; mem.sign = null; }
  if (duel) { if (hit('d')) { ev.push({ k: 'chop', age: 0, from: 0, power: 0.6 }); mem.down = 0.4; mem.up = 0; } if (hit('u')) { ev.push({ k: 'raise', age: 0, from: 0 }); mem.up = 0.8; mem.down = 0; } } else { for (const [k, s] of [['l', 'keo'], ['u', 'bua'], ['r', 'bao']]) if (hit(k)) mem.sign = s; if (hit('d')) ev.push({ k: 'chop', age: 0, from: 0, power: 0.6 }); }
  const to = mem.down > 0 ? -0.85 : mem.up > 0 ? TOP : G ? pump(G) : CHEST; return { ...reach(m, to, to, mem.down > 0 || mem.up > 0 ? 24 : 13, dt), up: mem.up > 0, energy: mem.down || mem.up ? 3 : 0.6, sign: mem.sign ?? null, ev };
}
