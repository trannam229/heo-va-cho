// node test/dance.test.mjs
import assert from 'node:assert/strict';
import { POSES, MOVES, SONGS, RECALL, buildDance, match, dancePoints, noteScore, recallRound, rate, inWindow, HIT } from '../js/dance.js';
const still = { arms: { L: { a: -0.12, b: 0 }, R: { a: 0.12, b: 0 } }, crouch: 0 };
const off = (p, deg) => { const e = (deg * Math.PI) / 180, m = ({ a, b }) => ({ a: a + e, b: b - e }); return { arms: { L: m(p.arms.L), R: m(p.arms.R) }, crouch: p.c }; };
for (const [id, p] of Object.entries(POSES)) {
  assert.equal(match({ arms: p.arms, crouch: p.c }, p), 1, id); assert(match(off(p, 25), p) > 0.8, `${id}: 25 degrees off is still great`); assert(match(off(p, 60), p) < 0.2, `${id}: 60 degrees off is a miss`);
}
for (const [id, [, every, ...seq]] of Object.entries(MOVES)) { assert(4 % every === 0 && seq.every((k) => POSES[k]), id); for (const k of seq) for (const j of seq) if (k !== j) assert(match({ arms: POSES[j].arms, crouch: POSES[j].c }, POSES[k]) < 0.8, `${k} and ${j} are told apart`); }
const play = (song, body) => { const n = buildDance(song); for (const x of n) { x.done = true; x.seen = 1; x.still = 1; for (const h of x.hits) h.best = match(body ?? { arms: h.pose.arms, crouch: h.pose.c }, h.pose); } return n; };
for (const [id, s] of Object.entries(SONGS)) {
  assert(s.chart.startsWith('..') && /[A-Z]$/.test(s.chart), `${id} opens gently and ends on gold`);
  assert.equal(Math.round(dancePoints(play(s))), 10000, 'perfect is 10.000');
  const lazy = play(s, still); assert(lazy.filter((n) => !n.freeze).every((n) => rate(noteScore(n)) === 3), `${id}: standing still never scores a move`); assert(dancePoints(lazy) < 3500);
}
for (const a of RECALL) for (const b of RECALL) if (a !== b) assert(match({ arms: POSES[a].arms, crouch: POSES[a].c }, POSES[b]) <= 0.5, `recall: ${a} passes as ${b}`);
const r = recallRound(8, ['up', 'wide', 'upL']); assert.equal(r.ask[0].at, 16); assert(r.end > r.ask.at(-1).at + 2);
// The success effect must mean something: the previous move, or one arm of two, never sets it off.
for (const song of Object.values(SONGS)) { const hits = buildDance(song).flatMap((n) => n.hits); hits.forEach((h, i) => { const was = hits[i - 1]?.pose; if (was && was !== h.pose) assert(match({ arms: was.arms, crouch: was.c }, h.pose) < HIT, `${was.id} must not count as ${h.pose.id}`); }); }
for (const p of Object.values(POSES)) assert(match({ arms: { L: p.arms.L, R: still.arms.R }, crouch: p.c }, p) < HIT, `${p.id}: one arm is not enough`);
assert(inWindow(1.3, 1, 1) && inWindow(0.9, 1, 1) && !inWindow(1.5, 1, 1) && !inWindow(1.42, 1, 0.45), 'late is fine, the next beat is not');
console.log('dance tests passed');
