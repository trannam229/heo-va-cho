// node test/race.test.mjs  -> what holds two or three racers together on the slope
import assert from 'node:assert/strict'; import { BAND, WIDTH, pull, rein, order, part } from '../js/race.js'; import { WALL_FIT } from '../js/course.js';
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
assert.equal(pull(-5), 0, 'the first gets no help'); assert.equal(pull(0), 0); assert.equal(pull(500), BAND.push); assert.equal(rein(20, 9), Infinity); assert.equal(rein(BAND.most, 9), 9);
assert.deepEqual(order([{ n: 'a', d: 5 }, { n: 'b', d: 9 }, { n: 'c', d: 7, done: 2 }, { n: 'e', d: 6, done: 1 }]).map((x) => x.n), ['e', 'c', 'b', 'a']);
// one falls again and again, one never: they stay in sight of each other, and the better one wins
function race(falls, dt = 1 / 60) {
  const l = falls.map(() => ({ d: 0, v: 9 })); let far = 0, sum = 0, n = 0;
  for (let t = 0; t < 100; t += dt) { const lead = Math.max(...l.map((r) => r.d)), last = l.reduce((a, r) => (r.d < a.d ? r : a)); l.forEach((r, i) => { r.v = Math.min(damp(r.v, 22 + pull(lead - r.d), 0.9, dt), r === last ? Infinity : rein(r.d - last.d, last.v)); if (falls[i] && t % falls[i] < dt) r.v *= 0.45; r.d += r.v * dt; }); const g = Math.max(...l.map((r) => r.d)) - Math.min(...l.map((r) => r.d)); far = Math.max(far, g); sum += g; n++; }
  return { far, mean: sum / n, l };
}
const hard = race([0, 3]); assert(hard.l[0].d > hard.l[1].d, 'who never falls is first'); assert(hard.mean < 45 && hard.far < 60, `in sight: ${hard.mean.toFixed()} m, at most ${hard.far.toFixed()}`);
const worst = race([0, 0.8]); assert(worst.far <= BAND.most, `the longest lead is ${worst.far.toFixed()} m`);
// three who all want the same spot end up side by side, and all of them fit through the hole there
{ const l = [0, 0, 0].map((u, i) => ({ d: 50 + i * 0.1, p: { u, a: 0, vu: 0 } })), dt = 1 / 60; for (let i = 0; i < 180; i++) { for (const { p } of l) { p.vu = damp(p.vu, -p.u * 5.5, 9, dt); p.u += p.vu * dt; } part(l, dt); }
  const u = l.map((r) => r.p.u).sort((a, b) => a - b); assert(u[1] - u[0] > WIDTH * 0.8 && u[2] - u[1] > WIDTH * 0.8, `side by side: ${u}`); assert(u.every((x) => Math.abs(x) < WALL_FIT), `through one hole: ${u}`); }
{ const l = [{ d: 0, p: { u: 0, a: 0, vu: 1 } }, { d: 9, p: { u: 0, a: 0, vu: 0 } }]; part(l, 1 / 60); assert.deepEqual([l[0].p.u, l[0].p.vu], [0, 1], 'far apart nobody is pushed'); }
console.log('race tests passed');
