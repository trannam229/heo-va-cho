// node test/pose.test.mjs
import assert from 'node:assert/strict';
import { PoseTracker } from '../js/pose.js';
import { Session, ease, REST } from './human.mjs';
import { POSES } from '../js/dance.js';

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
// A 3D player with camera noise, latency and hands leaving the picture.
const SEATS = { laptop: {}, seated: { cam: { height: 1.15 }, body: { z: 0.95, seat: 0.45 } }, phone: { cam: { aspect: 3 / 4, fov: 62, height: 0.8, tilt: 0.12 } }, child: { body: { tall: 0.68, z: 1.9 } }, slow: { fps: 10, lag: 0.12 } };
for (const [name, o] of Object.entries(SEATS)) {
  const fresh = () => new Session(o), z = o.body?.z ?? 2.2; let peak = 0; const top = (s, b) => (peak = Math.max(peak, Math.abs(b.steer)));
  const s1 = fresh().run(2, (s) => ({ arms: { L: { a: REST.L.a + (POSES.upL.arms.L.a - REST.L.a) * ease(s, 0.35), b: POSES.upL.arms.L.b }, R: REST.R } }), top); assert(peak < 0.12, `${name}: raising one arm does not steer (${peak})`); assert(!s1.b.takeJump());
  peak = 0; fresh().run(2, (s) => ({ yaw: 1.2 * ease(s, 0.6) }), top); assert(peak < 0.5, `${name}: turning sideways is not a hard lean (${peak})`);
  const s2 = fresh(); s2.run(2, () => null); assert(!s2.b.present && s2.b.steer === 0); s2.run(3, () => ({ x: 0.5, z })); assert(Math.abs(s2.b.steer) < 0.15, `${name}: coming back elsewhere is the new middle`); assert(!s2.b.takeJump());
  peak = 0; const s3 = fresh().run(3, () => ({}), (s, b) => (peak = Math.max(peak, s > 1 ? b.motion : 0))); assert(peak < 0.9, `${name}: standing still counts as still (${peak})`);
  s3.run(1.5, (s) => ({ arms: { L: { a: -1.57, b: -1.57 }, R: { a: 1.57, b: 1.57 } } })); assert.equal(s3.b.pose, 'wide', `${name}: spread arms`);
  const s4 = fresh().run(1.2, (s) => ({ lean: 0.35 * ease(s, 0.4) })); assert(s4.b.steer > 0.6, `${name}: leaning steers`);
  // arms follow the body when it leans, so they turn by the same angle
  const s5 = fresh().run(2, (s) => { const l = 0.35 * ease(s, 0.4), d = -l; return { lean: l, arms: { L: { a: -1.57 + d, b: -1.57 + d }, R: { a: 1.57 + d, b: 1.57 + d } } }; }); assert(s5.b.steer > 0.6, `${name}: leaning with spread arms steers (${s5.b.steer})`);
}
{ const s = new Session().run(1, () => ({ lean: 0.35 })), b = s.b; assert(b.steer > 0.5); s.T.expire(s.t + 1.3); assert(!b.present && b.steer === 0, 'a frozen camera lets go of the steering'); }
console.log('pose tests passed');
{ // holding a step to the side for half a minute keeps steering the same amount
  const s = new Session({ seed: 3 }); let first = 0, last = 0; s.run(30, (q) => ({ x: 0.22 * ease(q, 0.5) }), (q, b) => { if (q > 1 && q < 2) first = Math.max(first, b.steer); if (q > 29) last = Math.max(last, b.steer); });
  assert(first > 0.3 && last > first * 0.75, `steer faded from ${first.toFixed(2)} to ${last.toFixed(2)}`); s.run(2, () => ({ x: 0 })); assert(Math.abs(s.b.steer) < 0.15, `back in the middle steers ${s.b.steer.toFixed(2)}`);
}
console.log('steady steering passed');
