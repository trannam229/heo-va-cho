// node test/pose.test.mjs
import assert from 'node:assert/strict';
import { PoseTracker } from '../js/pose.js';

const A = 4 / 3;
// A stick person in raw camera space (not mirrored). dx>0 = moves to THEIR right.
function person({ cx = 0.5, dx = 0, dy = 0, tilt = 0, arms = 'down' } = {}) {
  const w = 0.2, lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const at = (i, x, y) => (lm[i] = { x: 1 - (cx * A + dx * w + x) / A, y: 0.4 + dy * w + y, visibility: 1 });
  at(0, 0, -0.17);
  at(11, -w / 2, -tilt * w / 2); at(12, w / 2, tilt * w / 2);
  const hand = { down: [0.03, 0.3], up: [0.02, -0.35], wide: [0.3, 0] };
  const [l, r] = arms === 'one' ? ['down', 'up'] : [arms, arms];
  at(13, -w / 2 - hand[l][0] / 2, hand[l][1] / 2); at(15, -w / 2 - hand[l][0], hand[l][1]);
  at(14, w / 2 + hand[r][0] / 2, hand[r][1] / 2); at(16, w / 2 + hand[r][0], hand[r][1]);
  return lm;
}
let t = 0;
const run = (T, sec, f) => { for (let i = 0; i < sec * 30; i++) { t += 1 / 30; T.update(f(i / 30), A, t); } };
const start = (people = [{ cx: 0.4 }]) => {
  const T = new PoseTracker();
  run(T, 2, () => people.map(person));
  T.calibrating = false;
  return T;
};

{ const T = start(), b = T.body;
  run(T, 1, () => [person({ cx: 0.4 })]);
  assert(Math.abs(b.steer) < 0.05 && !b.duck && !b.pose && !b.takeJump(), 'neutral stays neutral');
  run(T, 0.6, () => [person({ cx: 0.4, dx: 0.8 })]); assert(b.steer > 0.5, 'step right steers right');
  run(T, 0.6, () => [person({ cx: 0.4, tilt: -0.5 })]); assert(b.steer < -0.4, 'tilt left steers left'); }
{ const T = start(), b = T.body;
  run(T, 0.8, (s) => [person({ cx: 0.4, dy: Math.min(1, s * 4) * 0.7 })]);
  assert(b.duck && b.pose === 'tuck' && b.crouch > 0.6, 'squat ducks'); assert(!b.takeJump());
  run(T, 0.8, (s) => [person({ cx: 0.4, dy: 0.7 * Math.max(0, 1 - s * 4) })]);
  assert(!b.duck, 'stands up'); assert(!b.takeJump(), 'standing up from a squat is not a jump');
  run(T, 0.45, (s) => [person({ cx: 0.4, dy: -0.9 * Math.sin(Math.PI * s / 0.45) })]);
  assert(b.takeJump(), 'hop jumps'); assert(!b.takeJump(), 'only once'); }
for (const pose of ['up', 'wide', 'one']) {
  const T = start(); run(T, 0.5, () => [person({ cx: 0.4, arms: pose })]);
  assert.equal(T.body.pose, pose);
  assert.equal(T.body.takeJump(), pose === 'up', 'only both hands up jumps'); }
{ const T = start([{ cx: 0.35 }]);
  run(T, 0.6, () => [person({ cx: 0.8 }), person({ cx: 0.35, dx: 0.8 })]);
  assert(T.body.steer > 0.4 && T.body.x < 0.8, 'a second person does not steal control');
  run(T, 0.6, () => []); assert(!T.body.present, 'notices when the player leaves'); }
console.log('pose tests passed');
