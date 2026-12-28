// node test/cheo.test.mjs [-v]  -> Chèo thuyền: how the boat answers the paddles, gates, rocks, capsizing, and simulated people through the real tracker
import * as cheo from '../js/party/cheo.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, typist, nobody, seeded, idle, assert, DT } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE } = cheo, { abs, max } = Math, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
say('basics', basics('cheo', cheo));

// ---- the water, by scripted strokes at exact times on a still, straight, empty lake. strokes: [time, seat (0 bow, 1 stern), 'L' or 'R', heard this much later]
function script(strokes, { until = 3, prep, live = true } = {}) {
  const G = new cheo.Game({ rand: seeded(3) }), log = [], todo = strokes.map(([at, who, hand, age = 0]) => ({ at, who, hand, age })); G.river.mid = () => 0; G.river.half = () => 99; G.river.flow = () => 0; G.gates = []; G.lights = []; G.rocks = []; prep?.(G);
  while (G.t < until && !G.over) { const t = G.t + DT, ev = [[], []]; for (const f of todo) if (!f.done && t >= f.at + f.age) { f.done = true; ev[f.who].push({ k: 'circle', hand: f.hand, age: t - f.at, power: 0.5 }); } G.update(DT, ev.map((e) => ({ ...idle(), live, ev: e }))); G.take().forEach((e) => log.push({ ...e, at: G.t })); }
  return { G, log, n: (k) => log.filter((e) => e.k === k).length, bow: G.end(RULE.long).x, stern: G.end(-RULE.long).x, deg: G.th * 57.3 };
}
const beat = (every, a, b, T = 8) => Array.from({ length: Math.floor(T / every) }, (_, i) => 0.1 + i * every).flatMap((t) => [a && [t, 0, a], b && [t, 1, b]].filter(Boolean));
{ // the bow person rests, the stern person paddles on the right: the stern goes to the right, the bow to the left. And the mirror image of it
  const r = script([[0.1, 1, 'R']]), l = script([[0.1, 1, 'L']]); say('stern right', r.stern, r.bow, r.deg); assert.ok(r.stern > 0.08 && r.bow < -0.15 && r.deg < -3, `stern ${r.stern}, bow ${r.bow}`); assert.ok(abs(r.stern + l.stern) < 1e-9 && abs(r.bow + l.bow) < 1e-9, 'left is the mirror of right');
  const bow = script([[0.1, 0, 'R']]); say('bow right', bow.stern, bow.bow, bow.deg); assert.ok(bow.deg < -2 && abs(bow.deg) < abs(r.deg), 'the bow turns the boat the same way, but less than the stern');
}
{ // both on one side turn hardest; one on each side go straight on; more strokes are faster; without strokes the boat comes to rest
  const same = script([[0.1, 0, 'R'], [0.1, 1, 'R']]), cross = script([[0.1, 0, 'L'], [0.1, 1, 'R']]); say('both right', same.deg, 'opposite', cross.deg); assert.ok(same.deg < -8 && abs(cross.deg) < 2.5, `${same.deg} and ${cross.deg}`);
  const s = [0.8, 0.5].map((e) => script(beat(e, 'L', 'R'), { until: 8 }).G), rest = script([[0.1, 0, 'L'], [0.1, 1, 'R']], { until: 20 }).G; say('metres in 8 s', s.map((g) => g.s)); assert.ok(s[1].s > s[0].s && s[0].s > 6); assert.ok(rest.u < 0.15, `still ${rest.u} m/s`);
}
{ // strokes at the same moment are one: a push for free, however late the camera saw one of them. Apart: none
  for (const age of [0, 0.1, 0.3]) for (const [off, n] of [[0, 1], [0.15, 1], [0.23, 1], [0.27, 0], [0.4, 0]]) assert.equal(script([[1, 0, 'L', age], [1 + off, 1, 'R']], { until: 3 }).n('unison'), n, `${off} s apart, ${age} s late`);
  const u = (off) => script([0, 1, 2, 3].flatMap((k) => [[0.5 + k, 0, 'L'], [0.5 + k + off, 1, 'R']]), { until: 5 }).G.s; assert.ok(u(0) > u(0.45) + 0.5, `${u(0)} and ${u(0.45)}`);
}
{ // the boat leans over the side one paddles on. One person alone never upsets it, both on one side as fast as they can do; then they climb back in and go on
  const one = script(beat(0.62, null, 'R'), { until: 8 }), slow = script(beat(0.9, 'R', 'R'), { until: 8 }), deep = { until: 8, prep: (G) => (G.s = RULE.learn) }, fast = script(beat(0.4, 'R', 'R'), deep); assert.equal(one.n('flip') + slow.n('flip'), 0); assert.ok(fast.n('flip') >= 1 && fast.n('tilt') >= 1, 'hurrying on one side: over it goes'); const f = fast.log.find((e) => e.k === 'flip'), b = fast.log.find((e) => e.k === 'back'); assert.equal(f.side, 1); assert.ok(fast.log.find((e) => e.k === 'tilt').at < f.at, 'with a warning'); assert.ok(abs(b.at - f.at - RULE.flip) < 0.1);
  const first = script(beat(0.4, 'R', 'R'), { until: 5 }); assert.ok(first.G.s < RULE.learn && first.n('flip') === 0 && first.n('tilt') >= 1, 'on the first stretch it only warns');
  assert.equal(script(beat(0.4, 'R', 'R'), { ...deep, live: false }).n('flip'), 0, 'not while nobody is in the picture');
}
{ // a rock knocks once and lets the boat pass
  const q = script(beat(0.6, 'L', 'R', 14), { until: 14, prep: (G) => (G.rocks = [{ s: 8, x: 0.3, r: 0.9 }]) }); assert.ok(q.n('rock') >= 1 && q.n('rock') <= 2 && q.G.s > 13, `${q.n('rock')} knocks, ${q.G.s} m`);
}
for (const seed of seeds(40)) { const G = new cheo.Game({ rand: seeded(seed) }); assert.equal(G.gates.length, RULE.gates); for (const g of G.gates) assert.ok(abs(g.off) + g.w < G.river.half(g.s) - 0.3, 'the gate stands in the water'); for (const r of G.rocks) for (const g of G.gates) assert.ok(Math.hypot(r.s - g.s, r.x - g.x) > r.r + 1.2, 'no rock in a gate');
  G.gates.forEach((g, i) => { const b = G.gates[i - 1]; if (b) assert.ok(g.s - b.s >= 23.9 && g.w < b.w && (i < 2 || g.s - b.s < b.s - G.gates[i - 2].s), 'far apart, and a little harder every time'); }); assert.ok(G.gates[0].off === 0 && G.gates[0].s > 30 && G.rocks.every((r) => r.s > G.gates[RULE.rocks - 1].s) && G.rocks.length <= 5, 'time to learn first'); }

// ---- computers and keys
{ const crew = (k, solo) => seeds(12).map((s) => play(cheo, { solo, seed: s, who: [bot(cheo, k, s), bot(cheo, solo ? 0.6 : k, s + 60)] })); for (const solo of [true, false]) { const [hi, lo] = [0.95, 0.4].map((k) => crew(k, solo)), v = (q) => avg(q.map((x) => x.r.value)); say(solo ? 'solo' : 'duo', v(hi).toFixed(0), v(lo).toFixed(0)); assert.ok(v(hi) > v(lo) * 1.08, `${v(hi)} against ${v(lo)}`); assert.ok(hi.every((q) => q.G.home && q.G.flips === 0)); } }
assert.equal(play(cheo, { who: [nobody, nobody] }).r.value, 0, 'the river alone wins nothing');
{ const s = { at: 0, k: 'l' }, q = play(cheo, { solo: true, seed: 4, who: [typist(cheo, (G) => { if (G.t - s.at > 0.68) { s.at = G.t; const e = G.need.turn; s.k = abs(e) > 0.08 ? (e > 0 ? 'l' : 'r') : s.k === 'l' ? 'r' : 'l'; } return G.t - s.at < 0.08 ? s.k : ''; }), bot(cheo, 0.6)] }); say('keys', q.r.value, q.G.passed); assert.ok(q.G.passed >= 6, `${q.G.passed} gates with keys`); }

// ---- people in front of a camera: an arm goes round on one side, the side is chosen at the top, the river is seen `react` seconds late
const human = ({ react = 0.3, every = 0.85, blur = 0.1, seed = 1 } = {}) => {
  const r = seeded(seed), seen = []; let q = 0.5, side = seed % 2 ? 'R' : 'L', last = null; return (G, i, t) => {
    seen.push({ t, e: G.need.turn, phi: G.phi }); while (seen[1]?.t <= t - react) seen.shift(); const o = seen[0], was = q; q = (q + (last === null ? 0 : t - last) / every) % 1; last = t;
    if (was < 0.55 && q >= 0.55) { const e = o.e + (r() + r() - 1) * blur * 2, k = G.who(i); if (abs(e) > (k ? 0.08 : 0.18)) side = e > 0 ? 'L' : 'R'; else if (k) side = G.seat[0].side < 0 ? 'R' : 'L'; if (abs(o.phi) > 0.33) side = o.phi > 0 ? 'L' : 'R'; } return A.oar(q, side); };
}, crew = (o, s, more) => people(cheo, [human({ ...o, seed: s }), human({ ...o, seed: s + 51 })], { seed: s, ...more });
for (const solo of [true, false]) { const [good, poor] = [{}, { react: 0.6, every: 1.3, blur: 0.5 }].map((o) => seeds(6).map((s) => crew(o, s, { solo }))), v = (q) => avg(q.map((x) => x.r.value)); say('people', solo ? 'solo' : 'duo', v(good).toFixed(0), v(poor).toFixed(0), 'gates', avg(good.map((q) => q.G.passed)), avg(poor.map((q) => q.G.passed))); assert.ok(v(good) > v(poor), 'who looks sooner scores more'); assert.ok(good.every((q) => q.G.home) && avg(good.map((q) => q.G.passed)) >= 5); }
for (const [name, room] of Object.entries(A.ROOMS)) for (const every of [0.6, 0.9, 1.3]) { const got = new A.Room({ ...room, players: 1 }).count(12, (s) => A.oar(s / every, 'R'), (x) => x.k === 'circle'); assert.ok(got.every((x) => x.hand === 'R') && abs(got.length - 12 / every) <= 1.6, `${name}: ${got.length} of ${(12 / every).toFixed(1)} swings seen, all on the right`); }
for (const [name, act] of Object.entries({ still: () => A.still(), wait: () => A.wait(), gone: () => null })) { const q = people(cheo, [act, act]); assert.deepEqual([q.r.value, q.n('stroke')], [0, 0], `${name}: nobody paddles`); }
console.log('cheo tests passed');
