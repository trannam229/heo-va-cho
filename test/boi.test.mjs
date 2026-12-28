// node test/boi.test.mjs [-v]  -> Bơi lội: strokes, diving, breath, what lies in the water, and simulated people through the real tracker
import * as boi from '../js/party/boi.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, typist, nobody, seeded, idle, assert, DT } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE } = boi, { abs, max } = Math, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
say('basics', basics('boi', boi));

// ---- scripted strokes [time, 'L' or 'R', heard this much later] and dives [from, to] of the first swimmer in an empty lake
function script(strokes, { dives = [], until = 6, rows = [], aid, prep } = {}) {
  const G = new boi.Game({ rand: seeded(3), aid }), log = [], todo = strokes.map(([at, hand, age = 0]) => ({ at, hand, age })); G.rows = rows.map((r, i) => ({ i, got: [], ...r })); prep?.(G);
  while (G.t < until && !G.over) { const t = G.t + DT, ev = []; for (const f of todo) if (!f.done && t >= f.at + f.age) { f.done = true; ev.push({ k: 'circle', hand: f.hand, age: t - f.at, power: 0.5 }); } G.update(DT, [{ ...idle(), ev, up: dives.some(([a, b]) => t >= a && t < b) }, idle()]); G.take().forEach((e) => log.push({ ...e, at: G.t })); }
  return { G, p: G.p[0], log, n: (k) => log.filter((e) => e.k === k && e.who === 0).length };
}
const crawl = (every, T = 6, from = 0.1) => Array.from({ length: Math.floor((T - from) / every) }, (_, i) => [from + i * every, i % 2 ? 'R' : 'L']);
{ // arms in turn are fast; the same arm again and again, or paddling faster than the water lets one, is not
  const d = (l) => script(l).p.s, turn = d(crawl(0.45)), slow = d(crawl(0.9)), one = d(crawl(0.45).map(([t]) => [t, 'L'])), wild = d(crawl(0.12)); say('metres in 6 s', { turn, slow, one, wild }); assert.ok(turn > slow * 1.2 && turn > one * 1.4 && wild < turn * 1.05); assert.ok(abs(d(crawl(0.45).map(([t, h]) => [t, h, 0.2])) - turn) < 0.6, 'a slow camera costs next to nothing');
}
{ // under water: arms do nothing, the breath runs out, and one has to come up before the next dive
  const q = script([], { dives: [[0.5, 5]], until: 6 }); assert.equal(q.n('air'), 1); assert.ok(abs(q.log.find((e) => e.k === 'air').at - 0.5 - RULE.air) < 0.1); assert.equal(q.n('dive'), 1); assert.ok(q.p.depth < 0.1, 'up again although the hands stay up'); assert.equal(script([[1, 'L'], [1.3, 'R']], { dives: [[0.4, 2]], until: 2 }).n('stroke'), 0);
  const often = script([], { dives: Array.from({ length: 12 }, (_, i) => [i * 0.5, i * 0.5 + 0.2]) }), arms = script(crawl(0.45)); assert.ok(often.p.s < arms.p.s * 0.7, 'diving again and again is no way to travel');
}
{ // a log: go under. A trap: stay up. Fish: only below
  const at = (k, dive) => script(crawl(0.45), { rows: [{ k, s: 5 }], prep: (G) => { G.p[0].s = 2; G.p[0].v = 2; }, dives: dive ? [[0.2, 2.2]] : [] }); assert.deepEqual([at('log', false).p.bumps, at('log', true).p.bumps, at('trap', false).p.nets, at('trap', true).p.nets, at('fish', false).p.fish], [1, 0, 0, 1, 0]); assert.equal(at('fish', true).p.fish, 3); assert.ok(at('log', true).p.s > at('log', false).p.s, 'a knock costs way');
}
{ // whoever is behind swims in the wake; help from the menu makes faster
  const go = (gap, aid) => { const q = script(crawl(0.45, 5), { until: 5, aid, prep: (G) => (G.p[1].s = gap) }); return q.p.s; }; assert.ok(go(14) > go(0) * 1.03 && go(0, [1, 0, 0]) > go(0) * 1.08, `${go(0)} ${go(14)} ${go(0, [1, 0, 0])}`);
}
for (const seed of seeds(40)) { const G = new boi.Game({ rand: seeded(seed) }); assert.deepEqual(G.rows.slice(0, 3).map((r) => r.k), ['log', 'fish', 'trap'], 'one of each to learn'); G.rows.forEach((r, i) => { assert.ok(r.s < RULE.path - 5); if (i) assert.ok(r.s - G.rows[i - 1].s > 6, 'time to breathe in between'); }); }

// ---- computers, keys, three swimmers
{ const v = (k) => avg(seeds(12).map((s) => play(boi, { solo: true, seed: s, who: [bot(boi, k, s), bot(boi, 0.5, s + 60)] }).r.value)), a = v(0.95), b = v(0.4); say('solo', a.toFixed(0), b.toFixed(0)); assert.ok(a > b * 1.15); }
{ const q = play(boi, { seed: 5, who: [0.9, 0.6, 0.3].map((k, i) => bot(boi, k, i + 1)) }); assert.equal(q.G.seats, 3); assert.equal(q.r.winner, 0); let gap = 0; seeds(6).forEach((s) => play(boi, { seed: s, who: [1, 0.6, 0.2].map((k, i) => bot(boi, k, s + i)), watch: (G) => (gap = max(gap, G.first ? 0 : max(...G.p.map((p) => p.s)) - Math.min(...G.p.map((p) => p.s)))) })); say('widest gap', gap.toFixed(1)); assert.ok(gap < 45, `one camera shows them all: ${gap}`); }
{ const s = { at: 0, k: 'l' }, q = play(boi, { solo: true, seed: 4, who: [typist(boi, (G, i) => { const a = G.ahead(i), d = a ? a.row.s - G.p[i].s : 99; if (a && a.row.k !== 'trap' && d < 2.2 && d > (a.row.k === 'fish' ? -1.6 : -0.4) && !G.p[i].choke) return 'd'; if (G.t - s.at > 0.42) { s.at = G.t; s.k = s.k === 'l' ? 'r' : 'l'; } return G.t - s.at < 0.1 ? s.k : ''; }), bot(boi, 0.6)] }); say('keys', q.r.value, q.G.p[0]); assert.ok(q.G.p[0].done && q.G.p[0].bumps + q.G.p[0].nets <= 1 && q.G.p[0].fish >= 4); }

// ---- people in front of a camera
const person = ({ every = 0.8, react = 0.35, miss = 0, seed = 1 } = {}) => { const r = seeded(seed); let row = -1, sees = true, since = -9, up = false; return (G, i, t) => { const p = G.p[i], a = G.ahead(i); if (a && a.row.i !== row) { row = a.row.i; sees = r() >= miss; } const d = a ? a.row.s - p.s : 99, want = !!(a && sees && a.row.k !== 'trap' && d < 1.3 + react * p.v && d > (a.row.k === 'fish' ? -1.8 : -0.2)); if (want !== up) { up = want; since = t; } return up ? A.raise(t - since, { fast: 0.25 }) : A.crawl(t, every); }; };
{ const kinds = [{ every: 0.75 }, { every: 1, miss: 0.15, react: 0.4 }, { every: 1.4, miss: 0.4, react: 0.6 }].map((o) => avg(seeds(4).map((s) => people(boi, [person({ ...o, seed: s })], { solo: true, seed: s }).r.value))); say('people', kinds); assert.ok(kinds[0] > kinds[1] && kinds[1] > kinds[2], `better people score more ${kinds}`); }
for (const [name, room] of Object.entries(A.ROOMS)) { const q = people(boi, [person({ seed: 2 }), person({ every: 1, seed: 11 })], { seed: 2, room }); assert.ok(q.G.p.every((p) => p.done) && q.G.p[0].bumps <= 2, `${name}: ${q.G.p.map((p) => [p.done, p.bumps, p.nets])}`); }
{ // three people side by side in front of one camera: everybody swims with their own arms, and nobody moves somebody else
  for (const seed of [1, 2, 3]) { const q = people(boi, [person({ every: 0.75, seed }), person({ every: 1, seed: seed + 9 }), person({ every: 1.25, miss: 0.15, react: 0.45, seed: seed + 18 })], { seed }), n = q.G.p.map((p) => p.strokes / p.done); say('three people', q.G.p.map((p) => [p.done?.toFixed(1), p.s.toFixed(0), p.strokes, p.bumps, p.nets, p.fish])); assert.ok(q.G.seats === 3 && q.G.p.every((p) => p.done), 'all three get home'); assert.ok(n[0] > n[1] && n[1] > n[2] && q.r.winner === 0, 'the quickest arms win'); }
  const q = people(boi, [person({ seed: 4 }), () => A.still(), person({ seed: 5 })]); assert.equal(q.G.p[1].strokes, 0, 'the one in the middle, who stands still, stays where they are');
}
for (const [name, act] of Object.entries({ still: () => A.still(), wait: () => A.wait(), gone: () => null })) { const q = people(boi, [act, act]); assert.deepEqual([q.r.value, q.n('stroke')], [0, 0], `${name}: nobody swims`); }
console.log('boi tests passed');
