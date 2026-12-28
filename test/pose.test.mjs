// node test/pose.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { PoseTracker } from '../js/pose.js';
import { Session, ease, REST, project, rand } from './human.mjs';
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
{ // two players in one picture: each keeps their own body, whatever order the model lists them in
  const T = new PoseTracker(); T.duo = true; const two = (a, b) => (s, n = Math.round(s * 30)) => { const l = [person({ cx: 0.28, ...a }), person({ cx: 0.72, ...b })]; return n % 2 ? l : l.reverse(); };
  run(T, 2, two({}, {})); T.calibrating = false; assert(T.body.present && T.mate.present && T.body.x < T.mate.x, 'left is the first player');
  run(T, 0.6, two({ dx: 0.6 }, { dx: -0.6 })); assert(T.body.steer > 0.25 && T.mate.steer < -0.25, 'each steers alone');
  run(T, 0.6, two({ arms: 'up' }, {})); assert(T.body.handsUp && !T.mate.handsUp);
  run(T, 1, () => [person({ cx: 0.72 })]); assert(!T.body.present && T.mate.present, 'one leaving does not hand over the other'); run(T, 0.5, two({}, {})); assert(T.body.present && T.body.x < T.mate.x, 'and they can come back'); }
{ // somebody on the sofa behind is listed for two pictures instead of a player: nobody becomes them, alone or side by side
  const P = (x, z = 2.2, more = {}) => project({ x, z, ...more }, { aspect: A }, R3), R3 = rand(5);
  for (const duo of [false, true]) for (const behind of [-1.3, 0, 1.3]) { const T = new PoseTracker(); T.duo = duo; const all = duo ? [-0.42, 0.42] : [0]; let far = 0, home;
    run(T, 3, () => all.map((x) => P(x))); T.calibrating = false; const B = [T.body, T.mate].slice(0, all.length); home = B.map((b) => b.x);
    run(T, 4, (s) => { const l = all.map((x) => P(x)); if (s % 0.8 < 0.08) l[l.length - 1] = P(behind, 3.6); B.forEach((b, i) => (far = Math.max(far, Math.abs(b.x - home[i])))); return l; }); assert(far < 0.06, `a third person at ${behind} moves a player by ${far.toFixed(2)}`); assert(B.every((b) => b.present)); }
  // but a player who turns away quickly, leans in or steps aside stays the same player
  for (const [what, f] of [['turning', (k) => ({ yaw: 1.4 * k })], ['leaning in', (k) => ({ z: 2.2 - 0.45 * k })], ['stepping', (k) => ({ x: 0.7 * k })]]) { const T = new PoseTracker(); run(T, 3, () => [P(0)]); T.calibrating = false; let miss = 0; run(T, 3, (s) => { if (T.body.lastSeen < t - 0.05) miss++; const { x = 0, z = 2.2, ...m } = f(ease(s % 1.5, 0.35) - ease((s % 1.5) - 0.8, 0.35)); return [P(x, z, m)]; }); assert(miss <= 1, `${what}: lost ${miss} times`); }
  // a small child beside a parent who leans in is still the second player
  const T = new PoseTracker(); T.duo = true; run(T, 3, () => [P(-0.42), P(0.42, 2.2, { tall: 0.6 })]); T.calibrating = false; let seen = 0, n = 0; run(T, 2, () => { n++; seen += T.mate.present; return [P(-0.42, 1.9), P(0.42, 2.25, { tall: 0.58, yaw: 0.5 })]; }); assert(seen === n, `small child seen ${seen} of ${n}`);
  // and the lobby can tell who sits too close for elbows and hands
  for (const [z, low] of [[0.6, true], [1.25, false], [2.2, false]]) { const s = new Session({ cam: { height: 1.08, tilt: 0.1 }, body: { z, seat: z > 2 ? 0 : 0.45 } }); assert.equal(s.b.low, low, `low at ${z} m`); } }
{ // three side by side in a wide picture. f(s): where they are and what the model lists; `body` says who every hero follows in the end
  const W = 16 / 9, HOME = [-0.85, 0, 0.85], wait = { arms: { L: { a: -0.5, b: 0.9 }, R: { a: 0.5, b: -0.9 } } }, trio = (seed) => {
    const T = new PoseTracker(), R = rand(seed); T.count = 3; let now = 10; const P = (x, z = 2.8, more = {}) => project({ ...wait, x, z, ...more }, { aspect: W }, R), at = (x, z = 2.8) => W / 2 + (1.0723 * x) / z;
    const go = (sec, f, fps = 20) => { for (let i = 0; i < sec * fps; i++) { now += 1 / fps; const l = f(i / fps).filter(Boolean); T.update(R.u() < 0.5 ? l : l.reverse(), W, now); } }, all = (xs) => () => xs.map((x) => P(x)); return { T, P, at, go, all, body: () => T.bodies.map((b) => (b.present ? b.x : NaN)) }; };
  const same = (got, want, what) => want.forEach((x, i) => assert(Math.abs(got[i] - x) < 0.12, `${what}: hero ${i + 1} follows ${got[i].toFixed(2)}, expected ${x.toFixed(2)}`));
  for (let seed = 1; seed < 9; seed++) { const S = trio(seed); S.go(3, S.all(HOME)); S.T.calibrating = false;
    for (const front of [1, 0]) { // two of them change places; whoever is behind the other cannot be seen meanwhile
      const [a, b] = front ? [0, 1] : [1, 0], k = (s) => ease(s, 1.4); S.go(2, (s) => { const xs = HOME.slice(), d = HOME[1] - HOME[0], hump = Math.sin(Math.PI * k(s)); xs[a] = HOME[0] + d * k(s); xs[b] = HOME[1] - d * k(s); const near = [a, b].map((i) => S.at(xs[i], i === 0 ? 2.8 - 0.4 * hump : 2.8 + 0.2 * hump)); return xs.map((x, i) => (i === 1 && Math.abs(near[0] - near[1]) < 0.09 ? null : S.P(x, i === 0 ? 2.8 - 0.4 * hump : i === 1 ? 2.8 + 0.2 * hump : 2.8))); });
      same(S.body(), (front ? [HOME[1], HOME[0], HOME[2]] : HOME).map((x) => S.at(x)), 'passing each other'); }
    // the middle one is away while the model lists a neighbour twice: nobody drives two heroes, and nobody is counted twice before the start
    S.go(1.6, () => [S.P(HOME[0]), S.P(HOME[0]), S.P(HOME[2])]); assert(!S.T.mate.present, 'a neighbour found twice is not the one who is away'); S.go(1, S.all(HOME)); same(S.body(), HOME.map((x) => S.at(x)), 'back again');
    { const D = trio(seed); D.go(3, () => [D.P(-0.5), D.P(0.4), D.P(0.4)]); assert(D.T.bodies.filter((b) => b.present).length === 2, 'two people are not three'); }
    // they stand to one side, and one of them is out of sight at the very moment it starts, or comes back later than the others after a pause: nobody moves over by one hero, not even when somebody on the sofa is listed instead
    for (const side of [-0.75, 0.75]) for (const who of [0, 1, 2]) for (const why of ['start', 'pause', 'sofa']) { const D = trio(seed), xs = HOME.map((x) => x * 0.85 + side), some = () => [...xs.map((x, i) => (i === who ? null : D.P(x))), why === 'sofa' && D.P(-2.6 * Math.sign(side), 4.3)]; D.go(3, D.all(xs)); if (why === 'pause') { D.go(1.5, () => []); D.go(2, some); } else D.go(0.4, some); D.T.calibrating = false; D.go(0.5, some); D.go(1.5, D.all(xs)); same(D.body(), xs.map((x) => D.at(x)), `${why}, group at ${side}, ${who + 1} late`); }
    // one bad picture (an arm across the face makes the head look far up) does not make the next good ones somebody else
    S.go(0.05, () => HOME.map((x, i) => { const p = S.P(x); if (i === 1) p[0] = { ...p[0], y: p[0].y - 0.035 }; return p; })); let miss = 0; for (let i = 0; i < 12; i++) { S.go(0.05, S.all(HOME)); miss += S.T.mate.lastSeen < S.T.body.lastSeen; } assert(miss < 2, `lost for ${miss} pictures after a bad one`);
    // the middle one runs at the camera, with few pictures a second: still the same person
    { const D = trio(seed); D.go(3, D.all(HOME)); D.T.calibrating = false; let gone = 0; for (let i = 0; i < 14; i++) { D.go(0.14, () => HOME.map((x, k) => D.P(x, k === 1 ? 2.8 - 1.2 * ease(i / 7, 0.8) : 2.8)), 7); gone += D.T.mate.lastSeen < D.T.body.lastSeen; } assert(gone < 2, `who comes closer quickly is lost for ${gone} pictures`); }
    // a leg that the model takes from a runner beside is nobody's own: standing is standing, and frozen is frozen
    const step = (s) => [Math.max(0, Math.sin(s * 10)), Math.max(0, -Math.sin(s * 10))], stolen = (s) => { const l = HOME.map((x, i) => S.P(x, 2.8, i ? {} : { step: step(s) })); if (s % 0.8 < 0.4) for (const i of [26, 28]) l[1][i] = { ...l[0][i], visibility: 0.8 }; return l; }, m = S.T.mate.moves; let legs = 0, stray = 0; S.go(1, S.all(HOME)); m.mark(); for (let q = 0; q < 60; q++) { S.go(0.05, () => stolen(q / 20)); legs = Math.max(legs, m.legs ?? 0); stray = Math.max(stray, m.stray); } assert(legs < 1.2 && stray < 0.15, `a neighbour's leg: ${legs.toFixed(1)} SW/s, ${stray.toFixed(2)} SW away`);
  }
}
{ // two lines of game.js, taken out of the page: after a pause nobody is blamed for the pose they came back in, and whoever is through the finish may walk off while the others still race
  const src = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8'), line = (re) => { const m = src.match(re); assert(m, `game.js has no ${re}`); return m[1]; }, R = rand(5), T = new PoseTracker(); let now = 10; T.count = 3;
  const go = (sec, a) => { for (let i = 0; i < sec * 20; i++) T.update([-0.85, 0, 0.85].map((x) => project({ x, z: 2.8, arms: { L: { a: -a, b: 0.9 }, R: { a, b: -0.9 } } }, { aspect: 16 / 9 }, R)), 16 / 9, (now += 0.05)); return Math.min(...T.bodies.map((b) => b.moves.drift)); };
  go(3, 0.5); T.bodies.forEach((b) => b.moves.mark()); go(1, 0.5); T.calibrating = true; assert(go(1, 1.6) > 0.3, 'another pose is seen'); new Function('tracker', `return ${line(/const fresh = (.*?); \/\//)}`)(T)(); go(1, 1.6); assert(!T.calibrating && T.bodies.every((b) => b.moves.drift < 0.15), 'a new pose after a pause');
  const gone = new Function('party', 'tracker', `return ${line(/const gone = (!party.*?);/)}`), who = (here, done) => gone({ G: { over: false, p: done.map((d) => ({ done: d })) } }, { bodies: here.map((present) => ({ present })) });
  assert(!who([false, true, true], [40, null, null]) && who([true, false, true], [40, null, null]) && who([false, true], [undefined, undefined]) && !who([true, true, true], [null, null, null]), 'only who still plays is waited for');
}
{ // every fourth picture the model takes the player for somebody seen from behind and calls everything left right: the controls must not notice
  const twin = (p) => p.map((_, i) => p[i === 0 ? 0 : i < 7 ? (i < 4 ? i + 3 : i - 3) : i % 2 ? i + 1 : i - 1]), play = (flip) => { const T = start(); let n = 0; const said = []; run(T, 2, (s) => { const p = person({ cx: 0.4, dx: 0.5 * ease(s, 0.5), arms: s > 1 ? 'one' : 'down' }); return [flip && n++ % 4 === 0 ? twin(p) : p]; }); said.push(T.body.steer, T.body.arms.L.a, T.body.arms.R.a, T.body.pose === 'one' ? 1 : 0); return said; };
  const a = play(false), b = play(true); assert(a.every((v, i) => Math.abs(v - b[i]) < 0.02), `flipped pictures change the controls: ${a.map((v) => v.toFixed(2))} and ${b.map((v) => v.toFixed(2))}`); assert.equal(a[3], 1); }
console.log('pose tests passed');
{ // holding a step to the side for half a minute keeps steering the same amount
  const s = new Session({ seed: 3 }); let first = 0, last = 0; s.run(30, (q) => ({ x: 0.22 * ease(q, 0.5) }), (q, b) => { if (q > 1 && q < 2) first = Math.max(first, b.steer); if (q > 29) last = Math.max(last, b.steer); });
  assert(first > 0.3 && last > first * 0.75, `steer faded from ${first.toFixed(2)} to ${last.toFixed(2)}`); s.run(2, () => ({ x: 0 })); assert(Math.abs(s.b.steer) < 0.15, `back in the middle steers ${s.b.steer.toFixed(2)}`);
}
console.log('steady steering passed');
