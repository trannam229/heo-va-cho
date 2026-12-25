// node test/moves.test.mjs  -> every party move, done by simulated people in different rooms, alone and side by side
import assert from 'node:assert/strict';
import * as A from './acts.mjs';
import { read } from '../js/moves.js';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x);
const bad = []; const ok = (c, m) => { if (!c) bad.push(m); };
for (const [name, room] of Object.entries(A.ROOMS)) for (const players of [1, 2]) for (const seed of [1, 2, 3]) {
  const R = () => new A.Room({ ...room, players, seed }), tag = `${name}/${players}p/${seed}`, me = players - 1, k = (x) => (e) => e.k === x, row = [];
  const near = (n, want, off, what) => { row.push(`${what} ${n}/${want}`); ok(Math.abs(n - want) <= off, `${tag}: ${what} ${n}, expected ${want}`); };
  // the other player stands still while this one moves
  const solo = (f) => (s, i) => (i === me ? f(s) : A.wait());
  near(R().count(10, solo((s) => A.chopping(s, 1)), k('chop'), me).length, 10, 1, 'chop');
  near(R().count(9, solo((s) => A.chopping(s, 0.75)), k('chop'), me).length, 12, 1, 'quick chop');
  near(R().count(10, solo((s) => A.chopping(s, 1, { top: 0.5, low: -0.6 })), k('chop'), me).length, 10, 2, 'small chop');
  near(R().count(7.2, solo((s) => { const q = s % 1.2; return q < 0.6 ? A.raise(q) : A.drop(q - 0.6); }), k('raise'), me).length, 6, 0, 'raise');
  near(R().count(6, solo((s) => A.one(s % 1.2, s % 2.4 < 1.2 ? 'L' : 'R')), k('raise'), me).length, 0, 0, 'one hand is not two');
  near(R().count(9.8, solo((s) => A.flapping(s, 0.7)), (e) => e.k === 'flap' && e.arm === 'B', me).length, 14, 1, 'flap');
  near(R().count(9.8, solo((s) => A.flapping(s, 0.7, 0.6)), (e) => e.k === 'flap' && e.arm === 'B', me).length, 14, 5, 'small flap');
  { const c = R().count(10, solo((s) => A.climbing(s, 3)), k('climb'), me); near(c.length, 30, 3, 'climb'); ok(c.slice(1).every((e, i) => e.hand !== c[i].hand), `${tag}: hands alternate`); }
  near(R().count(6, solo((s) => A.hands(-0.5, -0.6, 0.5, -0.6 + 0.9 * Math.sin(s * 8))), k('climb'), me).length, 0, 1, 'waving one hand is not climbing');
  for (const dir of [-1, 1]) { const h = R().count(8, solo((s) => A.hauling(s, dir, 1)), k('haul'), me); near(h.filter((e) => e.dir === dir).length, 8, 1, `haul ${dir}`); near(h.filter((e) => e.dir !== dir).length, 0, 1, `haul the wrong way ${dir}`); }
  // nothing at all may come out of a person who only stands, shuffles or scratches their head
  { const e = R().count(12, solo((s) => (s < 4 ? A.still() : s < 8 ? { ...A.wait(), x: 0.06 * Math.sin(s * 2), down: 0.04 * Math.sin(s * 3) } : A.hands(-0.5, -1, 0.2, -1 + 1.5 * Math.min(1, Math.max(0, (s - 9) * 2))))), (q) => !['one', 'swing'].includes(q.k), me); near(e.length, 0, 1, 'idle ' + e.map((q) => q.k)); }
  // shaking, then freezing in a silly pose
  { let lively = 0, n = 0, worst = 0; const r = R(); r.run(4, solo((s) => A.shake(s)), (s, i) => { if (s > 1) { lively += i[me].energy; n++; } }); const frozen = A.freeze(4); r.run(0.6, solo(frozen)); r.people[me].moves.mark(); r.run(3, solo(frozen), (s, i) => (worst = Math.max(worst, i[me].drift))); ok(lively / n > 1.2, `${tag}: shaking has energy ${lively / n}`); ok(worst < 0.2, `${tag}: a frozen player drifts ${worst.toFixed(2)}`); row.push(`energy ${(lively / n).toFixed(1)} drift ${worst.toFixed(2)}`);
    let moved = 0; r.people[me].moves.mark(); r.run(1, solo((s) => { const f = frozen(); return { ...f, x: 0.15 * Math.min(1, s * 2) }; }), (s, i) => (moved = Math.max(moved, i[me].drift))); ok(moved > 0.28, `${tag}: a step is seen ${moved.toFixed(2)}`); }
  { let on = 0, n = 0; R().run(2, solo(() => A.hug()), (s, i) => { if (s > 0.6) { n++; on += i[me].hug; } }); ok(on / n > 0.85, `${tag}: hug held ${(on / n).toFixed(2)}`); }
  { const r = R(), lv = [-1, -0.5, 0].map((y) => { let v; r.run(1.2, solo(() => A.carry(y)), (s, i) => (v = i[me].hy)); return v; }); ok(lv[0] < lv[1] - 0.2 && lv[1] < lv[2] - 0.2, `${tag}: carried height follows ${lv.map((x) => x.toFixed(2))}`); row.push(`height ${lv.map((x) => x.toFixed(2)).join(' ')}`); }
  // waving a phone hard with one hand, or hopping with quiet hands, is slower than running, but it is no standing still
  { const rate = (f) => { let v = 0, n = 0; R().run(4, solo(f), (s, i) => { if (s > 1) { v += i[me].run; n++; } }); return v / n; }, run = rate((s) => A.running(s, 3)), phone = rate((s) => A.hands(-0.35, -0.75, 0.55 + 0.5 * Math.sin(s * 19), 0.4)), hop = rate((s) => ({ ...A.wait(), up: 0.1 * Math.abs(Math.sin(s * 7.5)) })); ok(phone < run * 0.8 && phone > 1.4 && hop < run * 0.8, `${tag}: running ${run.toFixed(1)}, one hand ${phone.toFixed(1)}, hopping ${hop.toFixed(1)}`); }
  // a wrist or a whole arm that comes and goes is no pull and no slam, and one hand alone does neither
  for (const [what, hide] of [['wrist', [15]], ['wrists', [15, 16]], ['arm', [13, 15]]]) { const e = R().count(8, solo((s) => ({ ...A.wait(), hide: s % 0.9 < 0.45 ? hide : [] })), (q) => ['chop', 'haul', 'raise', 'climb'].includes(q.k), me); near(e.length, 0, 0, `still, ${what} lost now and then`); }
  near(R().count(9, solo((s) => { const q = s % 3, k = q < 0.5 ? q / 0.5 : q < 1.4 ? 1 : Math.max(0, 1 - (q - 1.4) / 0.3); return A.hands(-0.3, -1, 0.15, -0.4 + 1.6 * k); }), (e) => e.k === 'chop' || (e.k === 'flap' && e.arm === 'B'), me).length, 0, 0, 'scratching the head with one hand');
  near(R().count(9, solo((s) => { const q = s % 1.5, k = q < 0.25 ? q / 0.25 : q < 0.7 ? 1 : Math.max(0, 1 - (q - 0.7) / 0.3); return A.hands(-0.2, -0.6, 0.2 + 1.1 * k, -0.6); }), k('haul'), me).length, 0, 1, 'reaching out with one hand');
  { let on = 0, n = 0; R().run(2, solo(() => ({ ...A.hug(), hide: [15] })), (s, i) => { if (s > 0.6) { n++; on += i[me].hug; } }); ok(on / n > 0.85, `${tag}: hug with one wrist hidden held ${(on / n).toFixed(2)}`); }
  if (seed === 1) say(tag.padEnd(14), row.join(', '));
}
// at a desk, hands in the lap are under the picture, the elbows soon too: they are down all the same
for (const fps of [24, 12]) for (const z of [0.6, 0.7, 0.8, 1]) { const r = new A.Room({ fps, cam: { height: 1.08, tilt: 0.1 }, body: { z, seat: 0.45 } }); let up = 0; const n = r.count(7.2, (s) => { const q = s % 1.2; return q < 0.6 ? A.raise(q) : A.drop(q - 0.6); }, (e) => e.k === 'raise').length; r.run(1, () => A.still(), (s, [i]) => (up = +i.up)); ok(n === 6 && !up, `desk ${z} m, ${fps} fps: ${n} of 6 raises, up ${up}`); }
// a wrong shoulder width that is still being corrected must not move somebody who stands still on the right
{ const r = new A.Room({ players: 2 }); r.people.forEach((b) => (b.base.w *= 0.7)); r.people.forEach((b) => b.moves.mark()); let worst = 0; r.run(6, () => A.still(), (s, i) => (worst = Math.max(worst, i[1].drift))); ok(worst < 0.25, `drift with a wrong width ${worst.toFixed(2)}`); }
// a very slow camera whose pictures also arrive late, read by a fast screen, still says that somebody shakes
{ const r = new A.Room({ fps: 4.5 }), b = r.people[0]; let none = 0, n = 0; r.run(5, (s) => A.shake(s), (s) => { if (s > 1) for (let k = 0; k < 13; k++) { n++; none += read(b, r.t + 0.2 + k / 60).energy === 0; } }); ok(!none, `4.5 pictures a second: no energy in ${none} of ${n}`); }
// fingers held up are read right in spite of missed and wrong looks, and a new number is known within a second
{ let wrong = 0, n = 0, slow = 0; for (let seed = 1; seed < 9; seed++) { const r = new A.Room({ seed, players: 2 }), want = [2, 5, 0, 3, 1, 4]; r.run(12, (s, i) => A.show(want[(Math.floor(s / 2) + i) % 6]), (s, inp) => inp.forEach((q, i) => { const w = want[(Math.floor(s / 2) + i) % 6]; if (s % 2 > 1) { n++; wrong += q.count !== w; } else if (s % 2 > 0.9) slow += q.count !== w; })); } ok(wrong / n < 0.04, `fingers: ${wrong} of ${n} wrong`); ok(slow < 60, `slow to know: ${slow}`); if (process.argv[2]) console.log('fingers', wrong, n, slow); }
// three people cost the camera twice the time of one: a few pictures a second must not make anybody slower, and whoever runs on is noticed as surely
for (const [rate, amp] of [[2.6, 1], [3.4, 1]]) { const v = [24, 9, 5.5].map((fps) => { let run = 0, n = 0; for (let seed = 1; seed < 4; seed++) new A.Room({ fps, seed, players: 3, body: { z: 2.8 }, cam: { aspect: 16 / 9 } }).run(8, (s, i) => A.running(s + i * 0.1, rate, amp), (s, inp) => { if (s > 1) for (const q of inp) { run += q.run; n++; } }); return run / n; }); for (const q of v) ok(Math.abs(q / v[0] - 1) < 0.12, `running at ${rate} with 24, 9 and 5.5 pictures a second: ${v.map((x) => x.toFixed(2))}`); }
for (const fps of [20, 9, 7, 5.5]) { let seen = 0, n = 0; for (let seed = 1; seed < 9; seed++) { const r = new A.Room({ fps, seed, players: 3, body: { z: 2.8 }, cam: { aspect: 16 / 9 } }), f = (s, i) => A.running(s + i * 0.13, 3.4); r.run(2, f); r.people.forEach((b) => b.moves.mark()); const top = [0, 0, 0]; r.run(1.2, (s, i) => f(s + 2, i), (s, inp) => inp.forEach((q, i) => (top[i] = Math.max(top[i], q.drift, q.stray)))); for (const q of top) { n++; seen += q > 0.3; } } ok(seen / n > 0.9, `${fps} pictures a second: ${seen} of ${n} runners noticed`); }
if (bad.length) { console.log(bad.join('\n')); assert.fail(`${bad.length} problems`); }
console.log('moves tests passed');
