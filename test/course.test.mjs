// node test/course.test.mjs
import assert from 'node:assert/strict';
import { buildCourse, buildFlags, buildWalls, WALL_FIT } from '../js/course.js';
import { apart } from '../js/dance.js';
for (let s = 1; s < 300; s++) {
  let x = s; const R = () => ((x = (x * 48271) % 2147483647) / 2147483647);
  const c = buildCourse(2900, R), hard = c.filter((i) => i.k !== 'bell' && !i.gift), gifts = c.filter((i) => i.gift);
  assert(gifts.length >= 4, `seed ${s}: only ${gifts.length} power-ups`);
  for (const k of ['log', 'arch', 'ramp', 'slide', 'rock']) assert(hard.some((i) => i.k === k), `seed ${s} misses ${k}`);
  hard.forEach((a, i) => { const b = hard[i + 1]; if (!b) return;
    assert(b.d - a.d >= 20, `seed ${s}: ${a.k}@${a.d} too close to ${b.k}@${b.d}`);
    if (a.k === 'ramp') assert(b.d - a.d > 75, 'landing zone is clear'); });
  assert(c.at(-1).d < 2900 - 50);
}
for (let s = 1; s < 100; s++) {
  let x = s; const R = () => ((x = (x * 48271) % 2147483647) / 2147483647);
  const f = buildFlags(900, 2900, R), g = f.filter((i) => i.gate), w = buildWalls(900, 2900, R).filter((i) => i.k === 'wall');
  assert(g.length > 35 && f.at(-1).d < 2850 && g.every((i) => Math.abs(i.u) < 5)); f.forEach((a, i) => f[i + 1] && assert(f[i + 1].d - a.d > (a.k === 'ramp' ? 75 : 30)));
  assert(w.length > 20 && w.at(-1).d < 2850); w.forEach((a, i) => w[i + 1] && assert(w[i + 1].d - a.d > 55 && w[i + 1].holes.length <= a.holes.length, 'never more holes than before'));
  assert.deepEqual([...new Set(w.map((a) => a.holes.length))], [8, 7, 6, 5, 4, 3, 2, 1]); assert(w[3].holes.length === 8);
  w.forEach(({ holes: h }, i) => { assert.equal(new Set(h.map((o) => o.pose)).size, h.length, 'different poses'); h.forEach((o, j) => { assert(Math.abs(o.u) <= 7, 'inside the track'); if (j) assert(o.u - h[j - 1].u >= apart(h[j - 1].pose, o.pose) - 1e-9, 'snow between two holes'); });
    if (h.length < 5) assert(h.every((o) => Math.abs(o.u) > WALL_FIT && !w[i - 1].holes.some((q) => q.pose === o.pose)), 'off the middle, and no pose twice running'); });
}
console.log('course tests passed');
