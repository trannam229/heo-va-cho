// node test/archery.test.mjs
import assert from 'node:assert/strict';
import { Archer, readHand, TUNE } from '../js/hands.js';
import { Range, launch, along, EYE, TIME, RINGS } from '../js/range.js';

/* ---------- a made-up hand, in metres, seen by a made-up webcam ---------- */
const A = 4 / 3, seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const noise = seeded(7), jitter = (a) => (noise() - 0.5) * 2 * a;
function shape(open) { // wrist at 0, fingers up; open 0 = fist with thumb on index, 1 = spread hand
  const w = [{ x: 0, y: 0, z: 0 }]; for (const k of [0.3, 0.55, 0.8, 1]) w.push({ x: -0.055 * k * (0.5 + open), y: -0.075 * k, z: -0.02 * k * (1 - open) });
  for (const x of [-0.028, -0.008, 0.012, 0.03]) for (const k of [0, 0.4, 0.7, 1]) w.push({ x, y: -0.09 - 0.08 * k * open + 0.045 * k * (1 - open), z: -0.035 * Math.sin(k * 3) * (1 - open) }); return w;
}
// px, py, pz: metres from the camera axis; px > 0 is the player's right on the mirrored picture
const see = (px, py, pz, open, n = 0) => { const w = shape(open); return { world: w, lm: w.map((q) => ({ x: 1 - (A / 2 + ((px + q.x) * TUNE.focal) / pz + jitter(n)) / A, y: 0.5 + ((py + q.y) * TUNE.focal) / pz + jitter(n) })) }; };
const play = (a, frames, t0 = 0) => { let t = t0; const shots = []; for (const f of frames) { t += 1 / 24; const l = f.filter(Boolean); a.feed(l.map((h) => h.lm), l.map((h) => h.world), A, t); const s = a.take(); if (s) shots.push(s); } return { t, shots }; };
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

const depth = readHand(see(0.1, 0, 0.8, 0).lm, see(0.1, 0, 0.8, 0).world, A); assert(Math.abs(TUNE.focal / depth.s - 0.8) < 0.02, 'distance from apparent size');
assert(readHand(see(0, 0, 0.7, 1).lm, shape(1), A).gap > TUNE.open && readHand(see(0, 0, 0.7, 0).lm, shape(0), A).gap < TUNE.shut, 'open and closed hands differ');

for (const n of [0, 0.004]) for (const [name, path] of [['sideways', (k) => [0.12 + 0.42 * k, 0, 0.75]], ['back towards the cheek', (k) => [0.12 + 0.1 * k, 0, 0.55 + 0.4 * k]]]) {
  const a = new Archer(), bow = () => see(-0.02, 0, 0.55, 0, n), str = (k, o) => see(...path(k), o, n);
  let r = play(a, seq(20, () => [bow(), str(0, 0)])); a.center(); assert(a.held && a.draw < 0.25, `${name}: nocked, not drawn (${a.draw})`);
  r = play(a, seq(20, (k) => [str(k, 0), bow()]), r.t); assert(a.draw > 0.85, `${name}: fully drawn (${a.draw})`); assert.equal(r.shots.length, 0, `${name}: nothing shot while holding`);
  r = play(a, seq(48, () => [bow(), str(1, 0)]), r.t); assert.equal(r.shots.length, 0, `${name}: a long hold never shoots`);
  r = play(a, seq(6, () => [bow(), str(1, 1)]), r.t); assert.equal(r.shots.length, 1, `${name}: opening the hand shoots once`); assert(r.shots[0].draw > 0.85 && Math.abs(r.shots[0].yaw) < 0.06, `${name}: ${JSON.stringify(r.shots[0])}`); assert(!a.held);
}
{ // a flicker of one frame, a lost hand, a weak pull: no shot
  const a = new Archer(), bow = () => see(-0.05, 0, 0.6, 0), far = (o) => see(0.45, 0, 0.7, o); let r = play(a, seq(12, () => [bow(), see(0.08, 0, 0.6, 0)])); a.center(); r = play(a, seq(16, (k) => [bow(), see(0.08 + 0.37 * k, 0, 0.6 + 0.1 * k, 0)]), r.t);
  r = play(a, [[bow(), far(0.72)], ...seq(8, () => [bow(), far(0)])], r.t); assert.equal(r.shots.length, 0, 'flicker'); assert(a.draw > 0.8);
  r = play(a, seq(10, () => [bow()]), r.t); assert(a.held, 'a short loss keeps the string'); r = play(a, seq(20, () => [bow()]), r.t); assert(!a.held && !r.shots.length, 'a long loss lets it down');
  r = play(a, [...seq(10, () => [bow(), see(0.1, 0, 0.6, 0)]), ...seq(4, () => [bow(), see(0.13, 0, 0.6, 1)])], r.t); assert.equal(r.shots.length, 0, 'weak pull');
}
{ // the shot keeps the aim from before the release jolt; left and right handed both work; aim follows the bow hand
  for (const left of [true, false]) { const a = new Archer(), s = left ? 1 : -1, bow = (x = 0, y = 0) => see(-0.05 * s + x, y, 0.6, 0), str = (d, o = 0) => see(s * d, 0, 0.6, o); a.left = left;
    let r = play(a, seq(12, () => [str(0.1), bow()])); a.center(); r = play(a, seq(16, (k) => [bow(), str(0.1 + 0.4 * k)]), r.t); r = play(a, seq(20, (k) => [bow(0.1 * Math.min(1, k * 2), -0.05 * Math.min(1, k * 2)), str(0.5)]), r.t);
    const held = a.aim; assert(held.yaw > 0.2 && held.pitch > 0.08, 'right and up on screen'); r = play(a, [[bow(0.16, 0.05), str(0.5, 1)], [bow(0.2, 0.1), str(0.5, 1)]], r.t);
    assert.equal(r.shots.length, 1); assert(Math.abs(r.shots[0].yaw - held.yaw) < 0.03 && Math.abs(r.shots[0].pitch - held.pitch) < 0.03, 'jolt ignored'); }
}

/* ---------- the range ---------- */
const run = (skill, seed, every = 1.7) => { // a bot that leads its targets, with an error in radians
  const rnd = seeded(seed), g = new Range({ rnd }), kinds = {}; let next = 1; const err = () => (rnd() + rnd() - 1) * skill;
  for (let i = 0; i < 60 * 200 && !g.over; i++) { g.step(1 / 60); for (const e of g.events.splice(0)) if (e.e === 'hit') kinds[e.T.k] = (kinds[e.T.k] ?? 0) + 1;
    if (g.t > next && g.left > 0) { const T = g.targets.filter((x) => x.at(g.t + 0.5)[1] > 0.6 && Math.abs(x.at(g.t + 0.5)[0]) < 14).at(-1); if (!T) continue; next = g.t + every; let t = 0.4; for (let k = 0; k < 5; k++) t = -T.at(g.t + t)[2] / 68;
      const c = T.at(g.t + t), yaw = Math.atan2(c[0], -c[2]), pitch = Math.atan2(c[1] + 4.9 * t * t - EYE[1], Math.hypot(c[0], c[2])) - 0.02; g.loose(EYE, g.assist(EYE, launch(yaw + err(), pitch + err(), 1), 0.6)); } }
  assert(g.over, 'the run ends'); return { score: g.score, shots: g.shots, hits: g.hits, best: g.best, t: Math.round(g.t), kinds };
};
const good = run(0.01, 3), poor = run(0.09, 3), all = [good, ...[4, 5, 6].map((s) => run(0.01, s))].map((r) => r.kinds); console.log('good', JSON.stringify(good)); console.log('poor', JSON.stringify(poor));
assert(good.hits / good.shots > 0.9 && good.score > poor.score * 1.5); assert(good.t >= TIME && good.score < 100000, 'fits the leaderboard limit'); for (const k of ['straw', 'pot', 'lantern', 'kite', 'carp']) assert(all.some((r) => r[k] > 0), k);
{ const g = new Range({ practice: true }); for (let i = 0; i < 60; i++) g.step(1 / 60); const T = g.targets[0], c = T.at(g.t + 0.35); // sight and flight agree
  const t = 23 / 68, v = [(c[0] - EYE[0]) / t, (c[1] - EYE[1]) / t + 4.9 * t, -23 / t], see = g.predict(EYE, v); assert.equal(see.T, T); g.loose(EYE, v); for (let i = 0; i < 60 && g.arrows.length; i++) g.step(1 / 60); const e = g.events.find((x) => x.e === 'hit'); assert(e?.bull && e.base === RINGS[0][1], 'dead centre'); assert(Math.hypot(...e.p.map((x, i) => x - see.p[i])) < 0.1); assert.equal(g.left, TIME, 'practice has no clock');
  g.loose(EYE, launch(1.2, 0, 1)); for (let i = 0; i < 300; i++) g.step(1 / 60); assert.equal(g.streak, 0, 'a miss ends the streak'); assert(along(EYE, [0, 0, -10], 1)[1] < EYE[1]); }
console.log('archery tests passed');
