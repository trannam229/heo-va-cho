// node test/canh.test.mjs [-v]
import * as canh from '../js/party/canh.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, typist, masher, nobody, seeded, idle, assert, DT } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE } = canh, { abs, max, min, sign } = Math, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
say('basics', basics('canh', canh));

// ---- the rules, by scripted wing beats at exact times. beats: [time, wing, age]; the game hears of a beat `age` seconds later
function script(beats, { until = 6, solo = false, live = [true, true], prep, watch } = {}) {
  const G = new canh.Game({ solo, rand: seeded(3) }), log = [], todo = beats.map(([at, who, age = 0]) => ({ at, who, age })); prep?.(G);
  while (G.t < until && !G.over) { const t = G.t + DT, ev = [[], []]; for (const f of todo) if (!f.done && t >= f.at + f.age) { f.done = true; ev[f.who].push({ k: 'flap', arm: 'B', age: t - f.at, power: 0.5 }); } G.update(DT, [0, 1].map((i) => ({ ...idle(), live: live[i], ev: ev[i] }))); G.take().forEach((e) => log.push({ ...e, at: G.t })); watch?.(G); }
  return { G, log, n: (k) => log.filter((e) => e.k === k).length, first: (k) => log.find((e) => e.k === k) };
}
const both = (...at) => at.flatMap((t) => [[t, 0], [t + 0.03, 1]]), empty = (G) => { G.rings = []; G.lamps = []; G.wing = [0, 1].map(() => ({ at: -9, pair: true })); }; // empty: a sky without rings and somebody who has flapped before, to look at the flying alone
{ // the window is a quarter of a second, however late the camera is
  for (const age of [0, 0.1, 0.35]) for (const off of [0, 0.1, 0.245, -0.245]) { const q = script([[1, 0, age], [1 + off, 1, age]], { until: 3 }); assert.deepEqual([q.n('sync'), q.n('lone')], [1, 0], `${off} s apart, ${age} s late, is one beat`); }
  for (const age of [0, 0.1, 0.35]) for (const off of [0.255, -0.255, 0.4]) { const q = script([[1, 0, age], [1 + off, 1, age]], { until: 3 }); assert.deepEqual([q.n('sync'), q.n('lone')], [0, 2], `${off} s apart is two lone flaps`); }
  for (const [a, b] of [[0.07, 0.15], [0.12, 0.2], [0.2, 0.12]]) for (const off of [0.1, 0.2, 0.24]) { const q = script([[1, 0, a], [1 + off, 1, b]], { until: 3 }); assert.deepEqual([q.n('sync'), q.n('lone')], [1, 0], `the camera saw one ${a} s late and the other ${b} s: still one beat at ${off} s`); }
}
{ // which wing the computer hears first makes no difference, not even at the steepest bank
  const after = (w) => { const G = new canh.Game({ rand: seeded(1) }), step = (i) => G.update(DT, [0, 1].map((j) => ({ ...idle(), ev: j === i ? [{ k: 'flap', arm: 'B', age: 0 }] : [] }))); empty(G); G.tilt = 24; step(w); step(1 - w); return G.tilt; }; assert.ok(abs(after(0) - after(1)) < 0.01 && after(0) > 20, `${after(0)} and ${after(1)} degrees`);
}
{ // the first seconds are a gift, and two people below the next ring get warm air
  assert.ok(script([], { until: 3.2 }).G.h > 3.3, 'nobody has flapped yet: the bird waits'); const sink = (h) => script([[0.1, 0]], { until: 2, prep: (G) => { G.next = 5; G.rings[5].h = h; } }).G.h; assert.ok(sink(9) > sink(2) + 0.7, `${sink(9)} and ${sink(2)}`);
}
{ // the clock on the screen runs down, with one warning
  let was = 99; const q = play(canh, { seed: 2, who: [bot(canh, 0.8, 2), bot(canh, 0.8, 62)], watch: (G) => { assert.ok(G.left <= was); was = G.left; } }), h = q.log.filter((e) => e.k === 'hurry'); assert.equal(h.length, 1); assert.ok(q.G.left === 0 && q.t - h[0].at < 10.5 && q.t - h[0].at > 6, `warned ${q.t - h[0].at} s before the end`);
}
{ // the cue that teaches: at once, steady, and gone when it is no longer needed
  const words = [], q = play(canh, { seed: 3, who: [bot(canh, 0.6, 3), bot(canh, 0.6, 63)], watch: (G, t) => { const w = G.cue(0)?.word ?? '', l = words.at(-1); if (!l || l.w !== w) words.push({ w, t }); } }); assert.equal(words[0].w, 'Cùng vỗ!'); words.slice(1).forEach((x, i) => words[i].w && assert.ok(x.t - words[i].t > 0.4, `"${words[i].w}" flickers`)); assert.ok(words.at(-1).t < 40 && words.at(-1).w === '', JSON.stringify(words));
}
{ // whoever has not managed it yet is still told after 40 seconds, the one whose wing was never heard in other words, and turns are taught only after that
  const words = (beats, solo, i = 0) => { const w = new Set(); script(beats, { until: 40, solo, watch: (G) => w.add(G.cue(i)?.word ?? '') }); return [...w]; }, wing = Array.from({ length: 30 }, (_, i) => [2 + i, 0]);
  assert.deepEqual(words([], false), ['Cùng vỗ!', 'Vỗ mạnh cả hai tay!'], 'nobody flaps'); assert.deepEqual([words(wing, false), words(wing, false, 1)], [['Cùng vỗ!'], ['Cùng vỗ!', 'Vỗ mạnh cả hai tay!']], 'one flaps alone'); assert.deepEqual(words([], true), ['Vỗ cánh!', 'Vỗ mạnh cả hai tay!']); assert.ok(words(both(2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13), false).includes(''));
}
{ // together: straight up. Alone: a little lift, and away from the side that beats
  const peak = (beats) => { let h = 0; const q = script(beats, { until: 2.2, prep: empty, watch: (G) => (h = max(h, G.h)) }); return { h: h - RULE.start, x: q.G.x, glide: q.G.h }; }, rest = peak([]).glide, pair = peak([[0.3, 0], [0.3, 1]]), late = peak([[0.3, 0], [0.5, 1]]), left = peak([[0.3, 0]]), right = peak([[0.3, 1]]);
  say('one beat:', 'pair', pair, 'left', left, 'right', right); assert.ok(pair.glide - rest > (left.glide - rest) * 1.8 && left.glide - rest > 0.3, 'a lone wing lifts a little, two lift a lot'); assert.ok(abs(pair.x) < 0.05 && abs(late.x) < 0.45, 'two wings fly straight'); assert.ok(left.x > 1 && right.x < -1 && abs(left.x + right.x) < 0.01, 'the left wing turns right, the right wing turns left'); assert.ok(late.glide > pair.glide - 0.4, 'a beat that is a bit apart lifts as much');
}
{ // the bank: never more than 25 degrees, level again in about a second
  let top = 0, after = null; script([0.3, 0.75, 1.2, 1.65, 2.1, 2.55].map((t) => [t, 0]), { until: 5, prep: empty, watch: (G) => { top = max(top, abs(G.bank)); if (G.t < 3.9) after = abs(G.bank); } }); say('bank', top.toFixed(1), 'a second later', after.toFixed(1)); assert.ok(top <= RULE.bank && top > 15, `bank ${top}`); assert.ok(after < 3, `levels itself: ${after}`);
}
{ // about one beat together a second holds the height; every 0.6 s climbs to the ceiling, every 2 s goes down
  const end = (every, from = 0) => script(Array.from({ length: 30 }, (_, i) => from + i * every).flatMap((t) => both(t)), { until: 9, prep: (G) => { empty(G); G.sync = -99; } }).G.h, h = [0.6, 1, 2].map((e) => end(e, 0.2)); say('height after 9 s with a beat every 0.6, 1, 2 s', h.map((x) => x.toFixed(1))); assert.ok(h[0] > 10 && h[0] <= RULE.top && abs(h[1] - RULE.start) < 2.5 && h[2] < 3, `heights ${h}`);
}
{ // four together in a row: turbo. A stray lone flap starts the count again
  const q = script(both(0.5, 1.1, 1.7, 2.3), { prep: empty, until: 3 }); assert.equal(q.n('turbo'), 1); assert.ok(abs(q.first('turbo').at - 2.33) < 0.03); assert.ok(q.G.v > RULE.speed + 4, 'and it is fast'); assert.equal(script(both(0.5, 1.1, 1.7), { prep: empty, until: 3 }).n('turbo'), 0);
  assert.equal(script([...both(0.5, 1.1, 1.7), [2.2, 0], ...both(2.8)], { prep: empty, until: 4 }).n('turbo'), 0, 'a flap out of step starts the count again');
}
{ // four flaps of one wing within 1.6 s: a barrel roll. It costs nothing, and pays once
  const four = (from, gap, w = 0) => [0, 1, 2, 3].map((i) => [from + i * gap, w]), q = script([...four(0.5, 0.53), ...four(4, 0.5)], { prep: (G) => { empty(G); G.ducks = 4; }, until: 7 }), e = q.log.filter((x) => x.k === 'barrel'); assert.deepEqual(e.map((x) => [x.dir, x.pts]), [[1, RULE.pts.roll], [1, 0]]); assert.equal(q.G.ducks, 4); assert.equal(script(four(0.5, 0.55), { prep: empty }).n('barrel'), 0, '1.65 s is too slow'); assert.equal(script(four(0.5, 0.5, 1), { prep: empty }).first('barrel').dir, -1);
  assert.equal(script([...four(0.5, 0.4).slice(0, 2), [1.1, 1], [1.6, 0], [2, 0]], { prep: empty }).n('barrel'), 0, 'the other wing breaks it');
}
{ // sinking into the tree tops: one duckling, then none for a while; never a crash
  let low = 9; const q = script(both(0.2), { until: 14, prep: (G) => { empty(G); G.ducks = 3; }, watch: (G) => (low = min(low, G.h)) }), hits = q.log.filter((e) => e.k === 'skim'), lost = hits.filter((e) => e.lost); say('skims', hits.map((e) => [e.at.toFixed(1), e.lost])); assert.ok(hits.length >= 2 && lost.length >= 1 && low >= 0 && !q.G.over); lost.forEach((e, i) => i && assert.ok(e.at - lost[i - 1].at > RULE.mercy, 'time to recover')); assert.equal(q.G.ducks, 3 - lost.length);
  const roll = script([], { until: 1, prep: (G) => { empty(G); G.ducks = 3; G.h = 0.05; G.spin = { dir: 1, t: 0 }; } }); assert.ok(roll.n('skim') > 0); assert.equal(roll.G.ducks, 3, 'a barrel roll costs nothing');
}
{ // out of the picture: the bird is carried, nothing is won and nothing lost
  for (const live of [[false, false], [true, false], [false, true]]) { const q = script([], { until: 60, live, prep: (G) => (G.ducks = 3) }); assert.ok(q.G.over); assert.equal(q.n('ring') + q.n('lamp') + q.n('miss'), 0); assert.equal(q.G.lost, 0); }
}
{ // the edge of a ring: a little larger than it looks, larger still in a turbo; a ring counts for two ducklings when it is golden
  const pass = (n, off, more) => { let got = null; const q = script([[0.05, 0], [0.05, 1]], { until: 0.4, prep: (G) => { const r = G.rings[n]; G.next = n; G.s = r.s - 5; r.sway = 0; G.lamp = 99; Object.assign(G, more); }, watch: (G) => { if (G.next === n) { G.x = G.rings[n].x + off * (G.rings[n].r + RULE.extra); G.h = G.rings[n].h; G.vh = 0; G.vx = G.tilt = G.bank = 0; } else got ??= G.rings[n].got; } }); return { got, ducks: q.G.ducks, e: q.first('ring') }; };
  assert.equal(pass(2, 0.97).got, true); assert.equal(pass(2, 1.05).got, false); assert.equal(pass(2, 1.05, { boost: 1 }).got, true); assert.deepEqual([pass(2, 0).ducks, pass(14, 0).ducks], [1, 2]); assert.equal(pass(2, 0).e.pts - pass(2, 0.8).e.pts, RULE.pts.heart, 'the middle pays more');
}
for (const seed of seeds(30)) for (const solo of [true, false]) { const G = new canh.Game({ solo, rand: seeded(seed) }); assert.equal(G.rings.length, RULE.rings); G.rings.forEach((r, i) => { assert.ok(abs(r.x) <= 5.8 && r.h >= 3.7 && r.h <= 10.3); const b = G.rings[i - 1]; if (b) assert.ok(abs(r.x - b.x) < 6.5 && r.r <= b.r, 'within reach, and never wider than the one before'); if (i > 3) assert.ok(max(abs(r.x), abs(b.x)) > 3, 'never two in the middle'); }); }

// ---- computers: better is better
const pair = (k, seed, solo) => play(canh, { solo, seed, who: [bot(canh, k, seed), bot(canh, solo ? 0.6 : k, seed + 60)] });
for (const solo of [true, false]) {
  const [hi, lo] = [0.95, 0.5].map((k) => seeds(30).map((s) => pair(k, s, solo))), wins = hi.filter((q, i) => q.r.value > lo[i].r.value).length, line = (q) => `${avg(q.map((x) => x.r.value)).toFixed(0)} (${min(...q.map((x) => x.r.value))} to ${max(...q.map((x) => x.r.value))}), ${avg(q.map((x) => x.G.passed)).toFixed(1)} rings, ${avg(q.map((x) => x.G.turbos)).toFixed(1)} turbos, ${avg(q.map((x) => x.t)).toFixed(0)} s`;
  say(solo ? 'solo' : 'duo ', '0.95:', line(hi), '| 0.5:', line(lo), `| better in ${wins} of 30`); assert.ok(wins >= 23, `the better crew wins ${wins} of 30`); if (solo) assert.ok(avg(hi.map((q) => q.r.value)) > 9000 && avg(hi.map((q) => q.r.value)) < 14500);
}
{ const mash = avg(seeds(8).map((s) => play(canh, { solo: true, seed: s, who: [masher(canh, s), bot(canh, 0.6, s)] }).r.value)), none = play(canh, { solo: true, who: [nobody, bot(canh, 0.6)] }).r.value; say('masher', mash.toFixed(0), 'nobody', none); assert.ok(mash < 2000); assert.equal(none, 0); }

{ // whoever only keeps a rhythm and never looks at the rings, whatever the rhythm, does much worse than people who look. And a round seen in a mirror is the same round
  const tick = (every, from) => { let n = 0; return (G, i, dt) => (G.t + dt >= from + n * every ? (n++, { ev: [{ k: 'flap', arm: 'B', age: 0 }] }) : { ev: [] }); };
  for (const solo of [true, false]) { const best = max(...[0.6, 0.9, 1.1, 1.2, 1.3, 1.4, 1.5].flatMap((e) => (solo ? [0.03] : [0.03, e / 2]).map((late) => avg(seeds(10).map((s) => play(canh, { solo, seed: s, who: [tick(e, 0.3), solo ? bot(canh, 0.6, s) : tick(e, 0.3 + late)] }).r.value))))); say(solo ? 'solo' : 'duo ', 'the best blind rhythm', best.toFixed(0)); assert.ok(best < (solo ? 7600 : 6200), `rhythm alone earns ${best}`); }
  for (const s of seeds(8)) { const go = (flip) => { const r = seeded(s), G = new canh.Game({ rand: seeded(s) }); if (flip) { for (const o of [...G.rings, ...G.lamps]) o.x *= -1; G.rings.forEach((o) => (o.sway *= -1)); } while (!G.over) { const p = r(), ev = [[], []], f = () => ({ k: 'flap', arm: 'B', age: r() * 0.2 }), a = f(), b = f(); if (p < 0.025) ev[0].push(a); if (p > 0.01 && p < 0.035) ev[1].push(b); if (flip) ev.reverse(); G.update(DT, ev.map((e) => ({ ...idle(), ev: e }))); } return G.score; }; assert.equal(go(false), go(true), 'left and right are alike'); }
}

// ---- the keyboard, looking at the ring as a person would. Alone: ← and → are the wings
const quick = (G, s) => { const N = G.need, beat = max(...G.wing.map((f) => f?.at ?? 0)), low = G.h < 2.5; if (G.t - s.last < 0.42 || G.t < 0.4) return ''; const turn = !low && N.side, up = N.h - G.vh * 0.3 > -0.3; if (!turn && !up && !low) return ''; if (turn && G.t - beat < 0.5) return ''; s.last = G.t; return turn > 0 ? 'l' : turn < 0 ? 'r' : 'd'; };
{ const s = { last: 0 }; let held = '', until = 0, presses = 0; const q = play(canh, { solo: true, seed: 4, who: [typist(canh, (G) => { if (G.t < until) return held; held = quick(G, s); until = held ? G.t + 0.08 : 0; presses += !!held; return held; }), bot(canh, 0.6)] }); say('keys, alone', q.r.value, `${q.G.passed} rings, ${(presses / q.t).toFixed(1)} presses a second`); assert.ok(q.G.passed >= 11 && q.r.value > 7000, `${q.G.passed} rings with ← → ↓`); assert.ok(presses / q.t < 3); assert.equal(q.G.both, true); }
{ const s = { last: 0, k: '', at: -9 }, k = (i) => typist(canh, (G) => { if (i === 0 && G.t > s.at + 0.1) { s.k = quick(G, s); if (s.k) s.at = G.t; } return G.t < s.at + 0.08 + i * 0.05 && G.t >= s.at + i * 0.05 && (s.k === 'd' || s.k === 'lr'[i]) ? 'd' : ''; }), q = play(canh, { seed: 4, who: [k(0), k(1)] }); say('keys, two people', q.r.value, `${q.G.passed} rings`); assert.ok(q.G.passed >= 11, `${q.G.passed} rings with S and ↓`); assert.equal(q.G.both, false); }

// ---- people in front of a camera. They keep a common beat, see the picture `react` seconds late, and rest the wing on the side they want to turn to
const smooth = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); }, UP = 0.27, DOWN = 0.17;
const human = ({ react = 0.25, every = 0.6, jit = 0.04, blur = 0.5, lapse = 0, seed = 1 } = {}) => {
  const r = seeded(seed), n = () => r() + r() + r() - 1.5, seen = []; let k = 0, go = null, last = -9, ring = null, off = { x: 0, h: 0 }, out = -9, mine = [];
  return (G, i, t) => {
    const N = G.need; seen.push({ t, x: N.x, h: N.h, eta: N.eta, ring: N.ring, y: G.h, vh: G.vh }); while (seen[1]?.t <= t - react) seen.shift(); const q = seen[0]; if (q.ring !== ring) { ring = q.ring; off = { x: n() * blur * 2, h: n() * blur * 2 }; if (r() < lapse) out = t + 1 + r(); }
    if (go === null && t >= k * every + 0.1) {
      k = Math.floor((t - 0.1) / every) + 1; mine = mine.filter((z) => t - z < react + 0.55); const x = q.x + off.x * min(1, q.eta / 2) - (i ? -1 : 1) * 1.9 * mine.length, h = q.h + off.h * min(1, q.eta / 2), low = q.y < 2.5, side = G.solo || abs(x) < 1.5 || (h > 2 && k % 2) ? 0 : sign(x);
      if (t > out && (side ? side > 0 === (i === 0) : low || h - q.vh * 0.3 > -0.3)) { go = t + max(0, n() * jit * 2 + 0.05); if (side) mine.push(t); }
    }
    if (go !== null) { const s = t - go; if (s < 0) return A.wings(0.3, 0.3); if (s < UP + 0.05 + DOWN) { const v = s < UP + 0.05 ? 0.3 + 0.7 * smooth(s / UP) : 1 - smooth((s - UP - 0.05) / DOWN); return A.wings(v, v); } go = null; last = t; } const v = 0.3 * smooth((t - last) / 0.2); return A.wings(v, v);
  };
};
const KIND = { good: {}, average: { react: 0.3, jit: 0.07, blur: 1.2, lapse: 0.12, every: 0.65 }, beginner: { react: 0.45, jit: 0.11, blur: 2.4, lapse: 0.35, every: 0.8 } }, crew = (o, seed, more) => people(canh, [human({ ...o, seed }), human({ ...o, seed: seed + 50 })], { seed, ...more });
const show = (name, qs) => say(name.padEnd(15), String(Math.round(avg(qs.map((q) => q.r.value)))).padStart(6), `(${min(...qs.map((q) => q.r.value))} to ${max(...qs.map((q) => q.r.value))})`.padEnd(18), ...[['rings', (q) => q.G.passed], ['ducklings', (q) => q.G.ducks], ['lanterns', (q) => q.G.lit], ['beats together', (q) => q.G.beats], ['alone', (q) => q.n('lone')], ['turbos', (q) => q.G.turbos], ['lost', (q) => q.G.lost], ['seconds', (q) => q.t]].map(([k, f]) => `${k} ${avg(qs.map(f)).toFixed(1)}`));
const by = {}; for (const solo of [true, false]) { for (const [k, o] of Object.entries(KIND)) { const qs = seeds(8).map((s) => crew(o, s, { solo })); show(`${k} ${solo ? 'solo' : 'duo'}`, qs); by[k + solo] = avg(qs.map((q) => q.r.value)); } assert.ok(by[`good${solo}`] > by[`average${solo}`] && by[`average${solo}`] > by[`beginner${solo}`], `better people score more ${JSON.stringify(by)}`); }
assert.ok(by.goodtrue > 8000 && by.beginnertrue < 6500, JSON.stringify(by));
for (const [name, room] of Object.entries(A.ROOMS)) for (const solo of [true, false]) { const qs = [2, 3].map((s) => crew({}, s, { room, solo })); show(`${name} ${solo ? 'solo' : 'duo'}`, qs); assert.ok(avg(qs.map((q) => q.G.passed)) >= 10, `${name}: good people fly through most rings`); assert.ok(qs.every((q) => q.G.lost <= 1 && q.G.turbos >= 1), `${name}: no trees, some turbos`); }
const scratch = (G, i, t) => A.hands(-0.5, -1, 0.2, 0.3 + 0.2 * Math.sin(t * 9));
for (const [name, act] of Object.entries({ still: () => A.still(), wait: () => A.wait(), scratch, gone: () => null })) for (const solo of [true, false]) { const q = people(canh, [act, act], { solo }); assert.deepEqual([q.r.value, q.n('beat'), q.G.lost], [0, 0, 0], `${name}: nothing happens`); }
{ let missing = 0; const h = [human({ seed: 5 }), human({ seed: 55 })], q = people(canh, [h[0], (G, i, t) => (t > 15 && t < 25 ? null : h[1](G, i, t))], { seed: 5, watch: (G, t, inp) => (missing += !inp[1].live) }); say('a friend who leaves for ten seconds', q.r.value, `${q.G.passed} rings, lost ${q.G.lost}`); assert.ok(missing > 50 && q.G.lost <= 1 && q.G.passed >= 7); }
console.log('canh tests passed');
