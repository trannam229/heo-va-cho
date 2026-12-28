// Chim bay, cò bay: something leaps out of the basket. If it can fly, throw both hands up; if it cannot, keep them down.
import { vi, comma } from '../lang.js';
import { Round, clamp, mix, approach, dots, stars } from './base.js';
import { MOVE } from '../moves.js';
export const RULE = {
  cards: 17, flyers: 10, free: 3, trick: 6, double: 3, // the first `free` cards cost nothing, jokes start at card `trick`, the last `double` cards count twice
  win: [1.6, 1.1], soon: 0.15, tie: 0.085, late: 0.4, // seconds to raise your hands, first card to last; nobody can react sooner than `soon`; a camera may report a move this late
  first: 1.2, gap: [1.1, 0.85], vary: 0.3, pause: 2.4, final: 2, call: 1.4, read: 1.2, wait: 0.6, // between two cards, never quite the same, so nobody raises on the beat; longer before the double cards and before the last one, announced `call` seconds ahead; `read`: time for a line of text to go; the basket waits a moment for hands that are not down yet
  rest: 0.5, wings: [0.85, 1.15], rush: 0.7, fall: 1400, // a fall costs more than a perfect answer earns: throwing your hands up at everything must not fill the leaderboard
  finale: 0.35, // how often the buffalo keeps its wings for the very last card
  behind: 3, // between two people: this many feathers behind, a right answer in time takes the race point too, or a small child never wins one from a parent
  half: 0.3, // seconds with both hands half way up before somebody says that it does not count
  more: 0.5, head: 1, lead: 1, // with full help (`aid` in base.js) things stay this much longer, for everybody; whoever is helped may be this much slower and still takes the race point, unless already further ahead than `lead`: two equals still have a race. And both hands only half way up count as raised
};
// What may come out. yes: what everybody shouts when it flies. no: what they hear when they believed it would. joke: only once a round, never early
export const THINGS = {
  co: { yes: vi`Cò bay!` }, chuon: { yes: vi`Chuồn chuồn bay!` }, dieu: { yes: vi`Diều bay!` }, den: { yes: vi`Đèn trời bay!` }, buom: { yes: vi`Bướm bay!` }, ong: { yes: vi`Ong bay!` },
  trau: { no: vi`Trâu đâu có bay!` }, lon: { no: vi`Lợn đâu có bay!` }, ot: { no: vi`Ớt cay chứ đâu bay!` }, khen: { no: vi`Khèn để thổi mà!` }, non: { no: vi`Nón để đội mà!` }, ca: { no: vi`Cá chỉ biết bơi!` },
  canh: { yes: vi`Trâu bay thật kìa!`, no: vi`Trâu chưa có cánh!`, joke: true }, bong: { yes: vi`Lợn cũng bay!`, joke: true }, ga: { no: vi`Gà chỉ nhảy thôi!`, joke: true }, vali: { no: vi`Cò này đi bộ mà!`, joke: true },
};
// what the caller shouts when the lid opens: the old game always claims that it flies
export const CALL = { co: vi`Cò bay…`, chuon: vi`Chuồn chuồn bay…`, dieu: vi`Diều bay…`, den: vi`Đèn trời bay…`, buom: vi`Bướm bay…`, ong: vi`Ong bay…`, trau: vi`Trâu bay…`, lon: vi`Lợn bay…`, ot: vi`Ớt bay…`, khen: vi`Khèn bay…`, non: vi`Nón bay…`, ca: vi`Cá bay…`, canh: vi`Trâu bay…`, bong: vi`Lợn bay…`, ga: vi`Gà bay…`, vali: vi`Cò bay…` };
const shuffle = (l, rand) => l.map((x) => [rand(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), pool = (fly) => Object.keys(THINGS).filter((k) => !THINGS[k].joke && !!THINGS[k].yes === fly);
// One round's cards: 1 = flies, 0 = does not, first as a pattern and then as things. The last one always ends in a race; that it may be the buffalo punishes whoever counts on it
export function deal(rand) {
  const { cards: N, flyers: F, trick, double } = RULE; let f; do f = '1' + shuffle(['1', '0'], rand).join('') + shuffle([...'1'.repeat(F - 3) + '0'.repeat(N - F - 1)], rand).join('') + '1'; while (/(.)\1\1\1/.test(f) || !f.slice(-double).includes('0'));
  const out = Array(N).fill(null), spot = (v, from, to) => { const l = [...f].map((x, i) => i).filter((i) => f[i] === v && !out[i] && i >= from && i < to); return l[(rand() * l.length) | 0]; };
  out[0] = 'co'; out[f.indexOf('0')] = 'trau'; out[rand() < RULE.finale ? N - 1 : spot('1', trick + 1, N - double)] = 'canh'; out[spot('1', trick, N)] = 'bong'; out[spot('0', trick, N)] = 'ga'; out[spot('0', trick, N)] = 'vali'; // an honest buffalo comes early, so the one with wings is a surprise
  const bag = { 1: [], 0: [] }; for (let i = 0; i < N; i++) if (!out[i]) { const b = bag[f[i]], near = out.slice(Math.max(0, i - 4), i + 3); if (b.length < 5) b.push(...shuffle(pool(f[i] === '1'), rand)); out[i] = b.splice(b.findIndex((k) => !near.includes(k)), 1)[0]; }
  return out;
}

export class Game extends Round {
  constructor(o) { super({ ...o, time: Infinity }); const two = (f) => [f(), f()]; Object.assign(this, { deck: deal(this.rand), n: 0, card: null, wait: RULE.first, high: [false, false], score: [0, 0], value: [0, 0], right: [0, 0], wrong: [0, 0], first: [0, 0], times: two(() => []), last: [-9, -9], hint: [0, 0], half: [0, 0] }); }
  get flies() { const c = this.card; return !!c && (c.kind === 'canh' ? c.grown : c.fly); }
  get twice() { return this.n > RULE.cards - RULE.double || (this.n === RULE.cards - RULE.double && !this.card); }
  update(dt, inputs) {
    if (!this.tick(dt)) return; this.high = inputs.map((q) => q.live !== false && Math.max(q.hand.L.y, q.hand.R.y) > MOVE.low); this.hint = this.hint.map((h, i) => (inputs[i].up ? 0 : Math.max(0, h - dt))); if (!this.card) this.between(dt); const c = this.card; if (c) c.stuck = c.stuck.map((x, i) => x && this.high[i]); this.half = this.half.map((h, i) => (c && c.fell[i] === null && this.high[i] && !inputs[i].up && Math.min(inputs[i].hand.L.y, inputs[i].hand.R.y) > MOVE.low ? h + dt : 0));
    if (c?.wings && !c.grown && this.t >= c.wings) { c.grown = true; this.emit('wings'); }
    const all = inputs.flatMap((inp, who) => inp.ev.map((e) => ({ k: e.k, who, at: this.t - e.age }))).sort((a, b) => a.at - b.at); for (const e of all) { if (e.k === 'raise') this.raise(e); else if (e.k === 'one' && c) { this.hint[e.who] = 1.4; this.emit('one', { who: e.who }); } }
    if (c) inputs.forEach((q, i) => { if (this.aid[i] && this.half[i] > RULE.half && c.up[i] === null && !c.stuck[i] && Math.min(q.hand.L.y, q.hand.R.y) >= mix(MOVE.high, MOVE.low, this.aid[i])) { this.raise({ who: i, at: this.t - this.half[i] }); this.half[i] = 0; } }); // small arms get tired: a low raise that stays there is one too
    if (c) inputs.forEach((q, i) => { if (q.up && this.high[i] && c.up[i] === null && c.fell[i] === null) c.stuck[i] = true; }); // up, and yet no answer: they started half way or one long after the other, and only a new try from below counts
    if (!c || !this.card) return; const up = c.up.filter((x) => x !== null); if (up.length && this.t >= Math.min(...up) + RULE.tie + RULE.late + Math.max(...c.up.map((x, i) => (x === null ? this.start(i) : 0)))) this.settle(); if (this.t >= c.shut) this.close();
  }
  between(dt) {
    const { cards, double, call } = RULE, was = this.wait; this.wait -= dt; if (this.n === cards) { if (this.wait <= 0) this.finish(); return; }
    if (was > call && this.wait <= call) { if (this.n === cards - double) this.emit('double'); if (this.n === cards - 1) this.emit('last'); } if (this.wait > 0 || (this.high.some(Boolean) && this.wait > -RULE.wait)) return;
    const n = this.n++, kind = this.deck[n], win = mix(...RULE.win, n / (RULE.cards - 1)) + RULE.more * Math.max(...this.aid), wings = kind === 'canh' ? this.t + mix(...RULE.wings, this.rand()) : null, end = (wings ?? this.t) + win;
    this.card = { n, kind, win, wings, end, at: this.t, shut: end + RULE.late, fly: !!THINGS[kind].yes, worth: n >= RULE.cards - RULE.double ? 2 : 1, grown: false, up: [null, null], fell: [null, null], stuck: [...this.high], settled: false }; this.emit('open', { kind, n });
  }
  // judged by the moment the camera saw it: what was on the lid then, not what is there now
  raise({ who, at }) {
    if (at - this.last[who] < RULE.rest) return; this.last[who] = at; const c = this.card; if (!c || at < c.at + RULE.soon || at > c.end) { if (c) c.stuck[who] = true; return this.emit('early', { who }); }
    if (c.wings ? at < c.wings : !c.fly) { if (c.fell[who] !== null) return; const lost = c.n < RULE.free ? 0 : Math.min(c.worth, this.score[who]); c.fell[who] = lost; this.wrong[who]++; this.score[who] -= lost; if (c.n >= RULE.free) this.value[who] = Math.max(0, this.value[who] - RULE.fall * c.worth); return this.emit('wrong', { who, kind: c.kind, lost, free: c.n < RULE.free }); }
    if (c.up[who] !== null) return; const rt = Math.max(RULE.soon, at - (c.wings ?? c.at)), quick = clamp(1 - (rt - 0.35) / 0.6, 0, 1); c.up[who] = at; this.right[who]++; this.times[who].push(rt); this.score[who] += c.worth; this.value[who] += (220 + 930 * quick) * c.worth; this.emit('right', { who, kind: c.kind, pts: c.worth, rt });
    if (c.up[1 - who] !== null) { this.settle(); c.shut = Math.min(c.shut, this.t + RULE.rush); } // both have answered: no need to stare at it any longer
  }
  start(i) { return this.score[i] - this.score[1 - i] <= RULE.lead ? RULE.head * this.aid[i] : 0; } // the head start in the race for the second point
  // the second point goes to the faster one, or to both when nobody could tell who was first. Decided once no late camera can change it
  settle() {
    const c = this.card; if (c.settled) return; c.settled = true; const [a, b] = c.up.map((x) => x ?? Infinity), tie = Math.abs(a - b) <= RULE.tie, first = a < b ? 0 : 1, given = !tie && !this.solo && Math.max(a, b) < Infinity && (this.score[first] - this.score[1 - first] >= RULE.behind || Math.abs(a - b) <= this.start(1 - first)), win = tie ? [0, 1] : [given ? 1 - first : first];
    for (const w of tie ? win : [first]) this.first[w]++; for (const w of win) this.score[w] += c.worth; this.emit('fast', { who: tie ? null : win[0], kind: c.kind, pts: 2 * c.worth, given });
  }
  close() {
    const c = this.card, up = c.up.some((x) => x !== null), fell = c.fell.map((x) => x !== null); if (up) this.settle(); else if (c.fly) this.emit('gone', { kind: c.kind });
    // a feather lost in the snow blows over to whoever kept still: without this, throwing your hands up at everything would beat thinking
    for (const w of [0, 1]) if (c.fell[w] && !fell[1 - w] && this.right[1 - w]) { this.score[1 - w] += c.fell[w]; this.emit('gift', { who: 1 - w, pts: c.fell[w] }); }
    const still = !c.fly && !fell.some(Boolean), free = c.n < RULE.free, told = still && (free || !!THINGS[c.kind].joke); if (still) this.emit('calm', { kind: c.kind, free, told }); this.card = null; this.emit('close', { kind: c.kind }); // keeping still is an answer too
    const left = RULE.cards - this.n, gap = mix(...RULE.gap, this.n / RULE.cards) * (1 + (this.rand() * 2 - 1) * RULE.vary); this.wait = left === 0 ? 0.9 : left === 1 ? RULE.final : left === RULE.double ? RULE.pause : told || fell.some(Boolean) ? Math.max(RULE.read, gap) : gap;
  }
  hud() { const c = this.card; return { a: this.score[0], b: this.score[1], mid: `${Math.max(1, this.n)}/${RULE.cards}`, note: this.twice ? vi`gấp đôi!` : vi`lượt`, bar: c ? clamp(1 - (this.t - (c.grown ? c.wings : c.at)) / c.win, 0, 1) : 0 }; } // the bar runs for the buffalo like for any other: it must not give the wings away
  cue(i) {
    const c = this.card, down = { icon: 'low', word: vi`Hạ tay xuống!`, kind: 'stop' }; if (!c) return this.high[i] && this.n && this.n < RULE.cards && this.wait < 0.6 ? down : null; if (this.t > c.end || c.up[i] !== null) return null;
    if (c.stuck[i]) return down; if (this.hint[i] > 0 && this.hint[i] < 1.2) return { icon: 'one', word: vi`Một tay chưa tính!`, kind: '' }; if (this.half[i] > RULE.half) return { icon: 'up', word: vi`Chưa đủ cao!`, kind: '' }; // the same words whatever is on the lid, or one hand would ask for the answer; not at once, the other hand may be on its way
    if (c.n >= RULE.free || c.fell[i] !== null || this.t < c.at + 0.3) return null; return c.fly ? { icon: 'up', word: vi`Bay! Giơ tay!`, kind: 'now' } : { icon: 'still', word: vi`Không bay!`, kind: 'stop' };
  }
  result() {
    const [a, b] = this.score, v = this.value.map((x) => Math.round(Math.min(20000, x))), best = (i) => (this.times[i].length ? Math.min(...this.times[i]) : null), sec = (x) => (x === null ? '–' : x.toFixed(2).replace('.', comma)), pair = (f) => (this.solo ? `${f(0)}` : `${f(0)} : ${f(1)}`), top = this.solo ? v[0] : Math.max(...v), quick = this.solo ? best(0) : Math.min(best(0) ?? 9, best(1) ?? 9);
    return { value: v[0], big: `${a} : ${b}`, sub: vi`Chim bay, cò bay trên đỉnh Fansipan`, winner: a === b ? null : a > b ? 0 : 1, stars: stars(top, 4500, 8500),
      rows: [[vi`Lông chim trên nón`, `${a} : ${b}`], [vi`Giơ tay đúng`, pair((i) => this.right[i])], [vi`Giơ nhanh hơn`, pair((i) => this.first[i])], [vi`Giơ nhầm`, pair((i) => this.wrong[i])], [vi`Nhanh nhất, giây`, pair((i) => sec(best(i)))], ...(this.aid.some(Boolean) ? [] : [[vi`Điểm`, pair((i) => dots(v[i]))]])], stats: [[this.solo ? a : Math.max(a, b), vi`lông chim`], [quick === null || quick === 9 ? '–' : sec(quick), vi`giây, nhanh nhất`], [dots(top), vi`điểm`]] };
  }
}

// Hands without a camera: they travel like real arms, both up, both down, or only one up as a bluff.
function hands(m, up, one, dt) { for (const k of ['L', 'R']) { const on = up || one === k; m[k] = approach(m[k] ?? -0.8, on ? 0.95 : -0.8, on ? 20 : 11, dt); } return { hy: (m.L + m.R) / 2, up: Math.min(m.L, m.R) > 0.3, hand: { L: { x: -0.5, y: m.L }, R: { x: 0.5, y: m.R } } }; }
const low = (m) => Math.max(m.L ?? -1, m.R ?? -1) < MOVE.low;

// Plays through the same inputs as a person. skill 0..1
export class Bot {
  constructor({ skill = 0.6, rand = Math.random } = {}) { Object.assign(this, { skill, rand, m: {}, seen: null, go: null, hold: 0, tease: 0 }); }
  input(G, i, dt) {
    const ev = [], c = G.card, seen = c && c.n + (c.grown ? 0.5 : 0); this.hold -= dt; this.tease -= dt; if (seen !== this.seen) { this.seen = seen; this.go = c ? this.think(G, i) : null; }
    if (this.go !== null && G.t >= this.go && low(this.m)) { this.go = null; this.hold = 0.55 + this.rand() * 0.2; this.tease = 0; ev.push({ k: 'raise', age: 0 }); } return { ...hands(this.m, this.hold > 0, this.tease > 0 ? 'L' : null, dt), ev };
  }
  think(G, i) { // see it, decide, lift: a slow head also errs more, most of all when somebody is pulling its leg
    const r = this.rand, dull = 1 - this.skill, joke = THINGS[G.card.kind].joke, lead = G.solo ? clamp((G.score[i] - G.score[1 - i]) * 0.025, -0.1, 0.25) : 0, rt = 0.9 - 0.43 * this.skill + Math.max(0, 0.55 - this.skill) * 0.6 + (r() + r() + r() - 1.5) * 0.26 + lead, go = G.flies ? r() > 0.01 + 0.16 * dull : r() < (0.02 + 0.24 * dull) * (joke ? 1.7 : 1); // `rt` is longer still at the low levels: that is where people play for the first time
    if (!go && !G.flies && r() < 0.15) this.tease = 0.45; return go ? G.t + Math.max(0.22, rt) : null;
  }
}
export function keys(K, dt, mem) {
  const ev = [], m = (mem.m ??= {}), hit = (k) => K.hits.includes(k); mem.hold = (mem.hold ?? 0) - dt; mem.one = (mem.one ?? 0) - dt; if (hit('u') && low(m)) { ev.push({ k: 'raise', age: 0 }); mem.hold = 0.35; }
  for (const [k, side] of [['l', 'L'], ['r', 'R']]) if (hit(k) && low(m)) { mem.one = 0.35; mem.side = side; ev.push({ k: 'one', age: 0 }); } return { ...hands(m, mem.hold > 0 || (K.u && !low(m)), mem.one > 0 ? mem.side : null, dt), ev }; // ← →: one hand, a bluff
}
