// node test/course.test.mjs
import assert from 'node:assert/strict';
import { buildCourse } from '../js/course.js';
for (let s = 1; s < 300; s++) {
  let x = s; const R = () => ((x = (x * 48271) % 2147483647) / 2147483647);
  const c = buildCourse(2900, R), hard = c.filter((i) => i.k !== 'bell');
  for (const k of ['log', 'arch', 'ramp', 'slide', 'rock']) assert(hard.some((i) => i.k === k), `seed ${s} misses ${k}`);
  hard.forEach((a, i) => { const b = hard[i + 1]; if (!b) return;
    assert(b.d - a.d >= 20, `seed ${s}: ${a.k}@${a.d} too close to ${b.k}@${b.d}`);
    if (a.k === 'ramp') assert(b.d - a.d > 75, 'landing zone is clear'); });
  assert(c.at(-1).d < 2900 - 50);
}
console.log('course tests passed');
