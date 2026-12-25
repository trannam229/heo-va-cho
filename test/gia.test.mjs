// node test/gia.test.mjs [-v]
import * as gia from '../js/party/gia.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, typist, idle, assert } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x);
say('basics', basics('gia', gia));
// rules
const ev = (at) => ({ ev: at ? [{ k: 'chop', age: 0, power: 0.5 }] : [] }), script = (times) => (G) => ev(times.some((x) => Math.abs(G.t - x) < 1 / 120)), at = (...x) => x.map((v) => Math.round(v * 60) / 60);
{ const q = play(gia, { who: [script(at(1, 2, 3)), script(at(1.5, 2.5, 3.5))] }); assert.equal(q.n('hit'), 6); assert.equal(q.n('clash'), 0); assert.equal(q.G.best, 6); }
{ const q = play(gia, { who: [script(at(1, 1.5, 2)), () => ({})] }); assert.equal(q.n('hit'), 1, 'one person alone cannot pound twice in a row'); assert.equal(q.n('wait'), 2); }
{ const q = play(gia, { who: [script(at(1)), script(at(1.1))] }); assert.equal(q.n('clash'), 1); }
{ const always = { chop: true }; let hand = 0; const q = play(gia, { who: [0, 1].map((i) => { let t = i * 0.3; return (G, _, dt) => { t += dt; if (t > 0.6) { t = 0; return ev(1); } return ev(0); }; }), watch: (G) => (hand += G.hand.state === 'in') }); assert.ok(q.n('ouch') >= 2, 'pounding on without looking hits the hand'); }
// late news: a blow from before the hand came in is forgiven however late the camera tells, one from after it is not
for (const [after, n] of [[-0.05, 0], [0.3, 1]]) { let sent = false; const q = play(gia, { who: [(G) => { const h = G.hand; if (sent || h.state !== 'in' || gia.RULE.reach - h.t < after + 0.3) return {}; sent = true; return { ev: [{ k: 'chop', age: 0.3, power: 0.5 }] }; }, () => ({})] }); assert.equal(q.n('ouch'), n, `${after} s after the hand came in`); }
// somebody is told to begin and the other to wait, at the start and after a clash, so two people who do as they are told never clash twice
{ const G = new gia.Game({ rand: () => 0.5 }), step = (sec, a = [], b = [], more = {}) => { for (let t = 0; t < sec; t += 1 / 60) { G.update(1 / 60, [{ ...idle(), ...more, ev: a }, { ...idle(), ev: b }]); a = b = []; } }, words = () => [0, 1].map((i) => G.cue(i)?.word ?? null), blow = [{ k: 'chop', age: 0, power: 0.5 }];
  step(0.4); assert.deepEqual(words(), ['Giã!', 'Chờ tới lượt!']); step(0.05, blow); step(0.05, [], blow); assert.equal(G.clashes, 1); assert.deepEqual(words(), [null, null], 'both see stars'); step(0.8); assert.deepEqual(words(), ['Giã!', 'Chờ tới lượt!']); step(3); assert.deepEqual(words(), ['Giã!', null], 'nobody waits for ever'); step(0.4, blow); assert.deepEqual(words(), [null, 'Giã!']);
  step(0.5, [], blow); G.t = 20; G.last.at = 19; assert.deepEqual(words(), [null, null], 'later people know whose turn it is'); G.last.at = 18; assert.deepEqual(words(), ['Giã!', null], 'unless nothing happens'); assert.match(G.hud().note, /giây/, 'the time is always there'); G.combo = 9; assert.match(G.hud().note, /giây · 9 nhịp/);
  G.combo = 5; G.last.at = 19.9; step(3, [], [], { live: false }); step(0.5, blow); assert.equal(G.combo, 6, 'the streak waits for somebody who left the picture'); }
assert.deepEqual([true, false].flatMap((solo) => [4400, 7400, 7600, 9600].map((score) => Object.assign(new gia.Game({ solo }), { score }).result().stars)), [1, 2, 2, 3, 1, 2, 3, 3], 'stars, alone and for two');
// keys: two people taking turns
{ const k = (o) => typist(gia, (G) => (G.hand.state === 'away' && (G.t + o) % 0.9 < 0.1 ? 'd' : '')), q = play(gia, { who: [k(0), k(0.45)] }); say('keys', q.r.big, q.r.value); assert.ok(q.G.cakes >= 4); }
// real bodies: each lifts, waits for the other's hit, and slams
const human = (react = 0.22, seed = 1) => { let from = null, seen = null, up = 0; return (G, i, t) => { if (G.last !== seen) { seen = G.last; if (G.turn === i) from = null; } const go = G.hand.state === 'away' && G.t > 1 + i * 0.6 && (G.turn === i || (G.turn === null && i === 0)); if (go && from === null) from = t + react; if (G.hand.state !== 'away' && (from === null || t < from)) from = null; if (from !== null && t >= from) { const s = t - from; if (s > 0.42) from = null, (up = t); return A.chop(s); } return A.lift(t - up); }; };
const jobs = Object.entries(A.ROOMS).flatMap(([name, room]) => [[name, room, false], [name, room, true]]);
for (const [name, room, solo] of jobs) { const q = people(gia, [human(), human()], { room, solo, seed: 2 }); say(name.padEnd(7), solo ? 'solo' : 'duo ', q.r.big, q.r.value, `hits ${q.n('hit')} wait ${q.n('wait')} clash ${q.n('clash')} ouch ${q.n('ouch')} best ${q.G.best}`); assert.ok(q.G.cakes >= 3, `${name}: ${q.G.cakes} cakes`); assert.ok(q.n('clash') <= 2, `${name}: no false clashes`); assert.ok(q.n('ouch') <= 1, `${name}: a player who stops is not punished`); }
// lifts to the shoulders or with one hand move the pestle on the screen but do not count: the game says so, and never to somebody whose blows do count
{ const heard = (act, solo) => { const w = [{}, {}], q = people(gia, act, { solo, seed: 2, watch: (G) => [0, 1].forEach((i) => { const c = G.hand.state === 'away' && G.cue(i); if (c) w[i][c.word] = (w[i][c.word] ?? 0) + 1 / 24; }) }); say(q.r.big, w); return w.map((x) => x['Giơ cao hai tay!'] ?? 0); }, one = (G, i, t) => { const p = A.chopping(t, 1); return { ...p, arms: { L: A.still().arms.L, R: p.arms.R } }; };
  assert.ok(heard([(G, i, t) => A.chopping(t, 1, { top: 0 }), () => A.wait()])[0] > 25, 'low lifts'); assert.ok(heard([human(), one])[1] > 25, 'one hand'); assert.deepEqual(heard([human(), human()]), [0, 0], 'good blows'); }
{ const q = people(gia, [() => A.wait(), () => A.wait()]); assert.equal(q.n('hit') + q.n('wait'), 0, 'standing still does nothing'); }
console.log('gia tests passed');
