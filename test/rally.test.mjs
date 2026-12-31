// node test/rally.test.mjs
import assert from 'node:assert/strict';
import { Rally, shoot, meet, COURT, TIMING, LEVELS } from '../js/rally.js';
import { Session, ease, REST, rand } from './human.mjs';

// flight: lands where it was sent, clears the net, and is met inside the court
for (const [y, z, deg] of [[2.4, 2, -14], [2.4, 5.8, -14], [1, 1.2, 56], [1, 6, 6], [2.4, 6.2, 48], [0.9, 0.8, 22]]) for (const x of [-2.2, 0.5]) for (const to of [-2.3, -5.9]) {
  const f = shoot({ x: 1, y, z }, x, to, deg), e = f.at(f.end), net = f.pts.map((_, i) => f.at(i / 120)).find((p) => p.z <= 0); assert(Math.hypot(e.x - x, e.z - to) < 0.5, `lands on target from ${y},${z} at ${deg}: ${e.x.toFixed(2)},${e.z.toFixed(2)}`);
  assert(net.y > COURT.net, 'clears the net'); const m = meet(f, -1); assert(m.z < 0 && m.z > -COURT.l && m.y > 0.3 && m.y < 2.7, `met at ${JSON.stringify(m)}`);
}

// swings, seen by a noisy camera
const arm = (from, to, start, len) => (s) => { const k = ease(s - start, len), mix = (i) => from[i] + (to[i] - from[i]) * k; return { a: mix(0), b: mix(1) }; };
const RAISED = [2.7, 3.1], LOW = [0.25, 0.1], CROSS = [0.5, -0.5];
const after0 = (l) => l.filter((e) => e.t > 103.45);
const SEATS = { laptop: {}, far: { body: { z: 3.2 } }, child: { body: { tall: 0.68, z: 1.9 } }, phone: { cam: { aspect: 3 / 4, fov: 62, height: 0.8, tilt: 0.12 } }, slow: { fps: 12, lag: 0.12 } };
for (const [name, o] of Object.entries(SEATS)) {
  const look = (move, sec = 1.2) => { const s = new Session({ seed: 5, ...o }), got = []; s.run(sec, move, (t, b) => { const e = b.takeSwing(); if (e) got.push(e); }); return got; };
  const flip = (p) => ({ a: -p.a, b: -p.b, hand: p.hand && [-p.hand[0], p.hand[1]] });
  const smash = arm(RAISED, CROSS, 0.5, 0.26), lift = arm(LOW, RAISED, 0.5, 0.28), drive = (s) => ({ a: 1.1, b: 1.4, hand: [0.5 - 0.75 * ease(s - 0.5, 0.26), 0.35] });
  for (const hand of ['R', 'L']) { const put = (f) => (s) => ({ arms: hand === 'R' ? { L: REST.L, R: f(s) } : { L: flip(f(s)), R: REST.R } }), after = (l) => l.filter((e) => e.t > 103.45);
    assert.equal(after(look(put(smash)))[0]?.kind, 'down', `${name} ${hand}: smash`); assert.equal(after(look(put(smash)))[0].hand, hand); assert.equal(after(look(put(lift)))[0]?.kind, 'up', `${name} ${hand}: lift`); assert(after(look(put(drive))).some((e) => e.kind === 'side'), `${name} ${hand}: drive`); assert(after(look(put(smash))).length === 1, `${name} ${hand}: one stroke is one swing`); }
  for (const [to, want] of [[0.1, 0], [-0.35, -1], [0.55, 1]]) { const aim = after0(look((s) => { const k = ease(s - 0.5, 0.26); return { arms: { L: REST.L, R: { a: 2.6 - 2 * k, b: 3 - 2.6 * k, hand: [0.22 + (to - 0.22) * k, 0.95 - 0.75 * k] } } }; }))[0].aim; assert.equal(aim < -0.35 ? -1 : aim > 0.35 ? 1 : 0, want, `${name}: smashing towards ${to} aims ${aim.toFixed(2)}`); }
  assert.equal(look((s) => ({ x: 0.45 * ease(s, 0.6) })).length, 0, `${name}: a side step is not a swing`); assert.equal(look(() => ({}), 8).length, 0, `${name}: standing still is not a swing`);
  assert.equal(look((s) => ({ up: 0.25 * Math.sin(Math.PI * Math.min(1, s / 0.45)) })).length, 0, `${name}: a hop is not a swing`);
  const slowUp = arm(LOW, RAISED, 0.1, 1.6); assert.equal(look((s) => ({ arms: { L: REST.L, R: slowUp(s) } }), 2).length, 0, `${name}: raising the racket slowly is not a swing`);
}

// whole games by a scripted player
export function play(mode, { skill = 1, err = 0.08, seed = 1, kind, still = false, hard } = {}) {
  const r = rand(seed), g = new Rally(mode, r.u, hard); let plan = null, seen = null, time = 0; const log = {};
  while (!g.over && time < 1500) {
    time += 1 / 60; if (g.phase === 'serve' && g.server === 1 && g.wait > 1) g.swing({ kind: 'up', aim: 0, power: 0.5, hand: 'R' });
    if (g.due() !== null && g.shot !== seen) { seen = g.shot; plan = r.u() < skill ? { at: r.n() * err, kind: kind ?? (seen.meet.high ? 'down' : 'up'), aim: g.op.x > 0 ? -0.8 : 0.8 } : null; if (mode === 'bia' && plan) plan.aim = [-0.85, 0, 0.85][g.lit]; }
    if (plan && g.due() !== null && g.due() <= -plan.at) { g.swing({ ...plan, power: 0.6, hand: 'R' }); plan = null; }
    g.update(1 / 60, { x: still || g.due() === null ? 0 : g.shot.meet.x / 2.45 }); for (const e of g.take()) log[e.k] = (log[e.k] ?? 0) + 1;
  }
  return { g, log, time };
}
const many = (mode, o, n = 20) => Array.from({ length: n }, (_, i) => play(mode, { ...o, seed: i + 1 })), avg = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
const good = many('giai', {}), poor = many('giai', { skill: 0.7, err: 0.16 }), idle = play('giai', { skill: 0 }), wall = many('giai', { kind: 'up' });
assert(good.every((x) => x.g.over) && poor.every((x) => x.g.over) && idle.g.over && idle.g.points[1] === 5, 'every match ends');
const ben = many('ben', {}), bia = many('bia', {}); assert(ben.every((x) => x.g.over || x.time >= 1500)); assert(bia.every((x) => x.g.over && x.time < 75));
console.log('cup, good player: level', avg(good, (x) => x.g.level).toFixed(2), 'champions', good.filter((x) => x.g.champion).length, 'score', avg(good, (x) => x.g.score) | 0, 'minutes', (avg(good, (x) => x.time) / 60).toFixed(1));
console.log('cup, poor player: level', avg(poor, (x) => x.g.level).toFixed(2), 'score', avg(poor, (x) => x.g.score) | 0, 'minutes', (avg(poor, (x) => x.time) / 60).toFixed(1));
console.log('cup, only lifts : level', avg(wall, (x) => x.g.level).toFixed(2), 'champions', wall.filter((x) => x.g.champion).length, 'best rally', Math.max(...wall.map((x) => x.g.best)));
console.log('long rally: hits', avg(many('ben', { skill: 0.95 }), (x) => x.g.hits) | 0, ' targets:', avg(bia, (x) => x.g.targets).toFixed(1), 'score', avg(bia, (x) => x.g.score) | 0);
assert(avg(good, (x) => x.g.level) > avg(poor, (x) => x.g.level), 'playing better goes further'); assert(avg(poor, (x) => x.g.won) >= 1, 'a beginner still wins points');

{ // the four difficulties: each one beats the same player more often than the one before; easy is won, impossible is not, and an easy cup never pays more than a medium one
  const at = LEVELS.map((_, hard) => many('giai', { skill: 0.85, err: 0.11, hard }, 12)), beaten = at.map((l) => avg(l, (x) => x.g.level + !!x.g.champion)); console.log('opponents beaten at each difficulty:', beaten.map((x) => x.toFixed(1)).join(' '));
  assert(beaten[0] > beaten[1] && beaten[1] > beaten[2] && beaten[2] > beaten[3], 'every level is harder'); assert(beaten[0] > 2.5 && beaten[3] === 0, 'easy can be won, impossible cannot'); assert(avg(at[0], (x) => x.g.score) < avg(at[1], (x) => x.g.score), 'an easy win pays less'); assert(at.flat().every((x) => x.g.over && x.g.score <= 30000)); }
{ // stepping matters: a wide shuttle cannot be hit from the wrong side
  const g = new Rally('ben', () => 0.5); g.serve(-1); g.send({ x: 0, y: 1.1, z: -3 }, 1, 'lift', 2.3, { deep: 4.6 }); while (g.due() > 0) g.update(1 / 60, { x: -1 }); assert(g.step() > 0, 'asks for a step to the right'); g.swing({ kind: 'down', aim: 0, power: 1, hand: 'R' }); g.update(1 / 60, { x: -1 }); assert(g.take().some((e) => e.k === 'far') && !g.hits); }
{ // an arm going up and then down is a smash, and only going up is a clear
  for (const [second, want] of [['down', 'smash'], [null, 'clear']]) { const g = new Rally('ben', () => 0.5); g.send({ x: 0, y: 1.1, z: -3 }, 1, 'lift', 0, { deep: 4.6 }); g.take(); while (g.due() > 0.05) g.update(1 / 60); g.swing({ kind: 'up', aim: 0, power: 1, hand: 'R' }); for (let i = 0; i < 6; i++) g.update(1 / 60); if (second) g.swing({ kind: second, aim: 0, power: 1, hand: 'R' }); for (let i = 0; i < 8; i++) g.update(1 / 60); assert.equal(g.take().find((e) => e.who === 1)?.kind, want); } }
{ // two players: either side can win, each in their own left and right
  const duel = (a, b, seed) => { const r = rand(seed), g = new Rally('doi', r.u), P = { 1: a, [-1]: b }; let seen = null, plan = null, time = 0; while (!g.over && time < 900) { time += 1 / 60; if (g.phase === 'serve' && g.wait > 1) g.swing({ kind: 'up', aim: 0, power: 0.5, hand: 'R' }, 0, g.server);
      const to = g.shot?.to; if (g.shot && g.due(to) !== null && g.shot !== seen) { seen = g.shot; plan = r.u() < P[to] ? { at: r.n() * 0.09, kind: seen.meet.high ? 'down' : 'up', aim: g.at(-to).x * to > 0 ? -0.8 : 0.8 } : null; } if (plan && g.due(to) !== null && g.due(to) <= -plan.at) { g.swing({ ...plan, power: 0.5, hand: 'R' }, 0, to); plan = null; }
      const x = (s) => ({ x: g.due(s) === null ? 0 : (g.shot.meet.x * s) / 2.45 }); g.update(1 / 60, x(1), x(-1)); } assert(g.over, 'a duel ends'); return g; };
  const wins = (a, b) => Array.from({ length: 30 }, (_, i) => duel(a, b, i + 1)).filter((g) => g.points[0] > g.points[1]).length, even = wins(0.85, 0.85), up = wins(0.95, 0.6); console.log('duel: near side wins', even, 'of 30 when equal,', up, 'when better'); assert(even > 7 && even < 23, 'neither end of the court is better'); assert(up > 24);
  const g = new Rally('doi', () => 0.5); g.take(); g.send({ x: 0, y: 1.1, z: 3 }, -1, 'lift', 2.2, { deep: 4.6 }); g.update(1 / 60, {}, { x: 1 }); assert(g.step(-1) < 0, 'the far player sees the near right as their left'); while (g.due(-1) > 0) g.update(1 / 60, {}, { x: -1 }); g.swing({ kind: 'down', aim: 1, power: 1, hand: 'R' }, 0, -1); g.update(1 / 60, {}, { x: -1 }); assert(g.shot.to === 1 && g.shot.path.at(9).x < 0, 'aiming right lands on their right'); }
console.log('rally tests passed');
