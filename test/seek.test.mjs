// node test/seek.test.mjs
import assert from 'node:assert/strict';
import { Seeker, around, back, once, same, square } from '../js/seek.js';
const A = 4 / 3, person = (x, y = 0.4, w = 0.1) => Array.from({ length: 33 }, (_, i) => ({ x: x + (i % 2 ? 1 : -1) * (i ? w / 2 / A : 0), y: i ? y : y - 0.8 * w, visibility: 1 }));
{ // a cut-out never leaves the picture, is square in pixels, and maps back to where it came from
  for (const x of [0, 0.1, 0.5, 0.97]) for (const y of [0, 0.5, 1]) for (const s of [0.3, 0.65, 1.4]) { const b = square(x, y, s, A); assert(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9, JSON.stringify(b)); assert(Math.abs(b.w * A - b.h) < 1e-9); }
  const p = person(0.8), b = around(p, A), q = p.map((o) => ({ ...o, x: (o.x - b.x) / b.w, y: (o.y - b.y) / b.h })), r = back(q, b); assert(r.every((o, i) => Math.hypot(o.x - p[i].x, o.y - p[i].y) < 1e-9)); }
{ // nobody missing: no extra work
  const s = new Seeker(); assert.equal(s.plan([person(0.3), person(0.7)], 2, A).length, 0); }
{ // the one on the right is overlooked: found within a second at 24 pictures a second, then looked at in every picture
  const s = new Seeker(), known = [person(0.2), person(0.5)], lost = person(0.82), sees = (b) => lost[11].x < b.x + b.w && lost[12].x > b.x && lost[0].y > b.y && b.h < 0.9; let n = 0, all = known;
  while (all.length < 3 && n++ < 24) { const boxes = s.plan(known, 3, A); all = [...known, ...s.take(boxes.some(sees) ? [known[1], lost] : [known[1]], known, 3, A)]; }
  assert.equal(all.length, 3, 'found'); assert(same(all[2], lost, A)); for (let i = 0; i < 10; i++) { const boxes = s.plan(known, 3, A); assert.equal(boxes.length, 1); assert(sees(boxes[0])); s.take([lost, known[1]], known, 3, A); }
  assert.equal(s.plan([...known, lost], 3, A).length, 0, 'the model sees them by itself again'); assert.equal(s.kept.length, 0); }
{ // whoever is known already is never counted twice, and nobody is made up beyond the number of players
  const s = new Seeker(), known = [person(0.3)]; s.plan(known, 2, A); assert.equal(s.take([person(0.305), person(0.3)], known, 2, A).length, 0); assert.equal(s.take([person(0.6), person(0.9)], known, 2, A).length, 1); s.plan(known, 1, A); assert.equal(s.kept.length, 0); }
assert.equal(once([person(0.3), person(0.31), person(0.6)], A).length, 2, 'one person listed twice'); assert.equal(once([person(0.3), person(0.38)], A).length, 2, 'two people close together stay two');
console.log('seek tests passed');
