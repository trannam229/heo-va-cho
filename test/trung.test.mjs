import * as trung from '../js/party/trung.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, nobody, typist, masher, seeded, idle, assert, DT } from './party.mjs';
const { Game, RULE, PATH, BRIDGE } = trung, V = process.argv.includes('-v'), MID = -0.5, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, near = (a, b, e, what) => assert.ok(Math.abs(a - b) <= e, `${what}: ${a} is not ${b}`), log = (...a) => V && console.log(...a);
log('basics', basics('trung', trung));

/* ---------- hands and plank ---------- */
const at = (l, r = l, more = {}) => ({ ...idle(), hy: (l + r) / 2, hand: { L: { x: -0.3, y: l }, R: { x: 0.3, y: r } }, ...more }), up = (l, r = l) => at(MID + l * RULE.reach, MID + r * RULE.reach, { mid: MID }), gone = { ...idle(), live: false, arms: null };
const make = (o = {}) => new Game({ solo: false, rand: seeded(3), ...o }), go = (G, sec, a, b = a) => { const ev = []; for (let n = Math.round(sec / DT); n-- > 0; ) { G.update(DT, [typeof a === 'function' ? a(G) : a, typeof b === 'function' ? b(G) : b]); ev.push(...G.take()); } return ev; }, jump = (G, t) => Object.assign(G, { t, left: G.time - t }), has = (ev, k) => ev.filter((e) => e.k === k);
{ const G = make(); go(G, 1, up(1), up(-1)); near(G.h[0], 1, 0.02, '0.55 SW above the middle is all the way up'); near(G.h[1], -1, 0.02, 'and below it all the way down'); near(G.slope, 1, 0.02, 'full tilt to the right'); near(RULE.tilt * 57.2958, 14, 1e-3, 'fourteen degrees at most'); }
{ // everybody's own comfortable height, learnt in the countdown
  for (const y of [-0.9, -0.4, 0.2]) { const G = make(); for (let i = 0; i < 180; i++) for (const k of [0, 1]) G.feel(k, at(y), DT); near(G.ends[0].mid, y, 0.01, 'the middle'); go(G, 0.5, at(y)); near(G.h[0], 0, 0.02, 'level'); }
  const G = make(); let r = seeded(9), out = []; go(G, 0.5, at(MID)); go(G, 3, () => at(MID + (r() - 0.5) * 2 * RULE.slack), at(MID)); for (let i = 0; i < 120; i++) { go(G, DT, at(MID + (r() - 0.5) * 2 * RULE.slack), at(MID)); out.push(G.h[0]); } assert.ok(Math.max(...out) - Math.min(...out) < 0.02, 'trembling hands do not shake the plank');
}
{ // the middle follows slowly, and never while the egg is on its way or an obstacle is near
  const G = make(); go(G, 1.3, at(MID)); G.ends[0].fresh = 0; const m = G.ends[0].mid; G.chick = null; G.next = 99; go(G, 6, () => { G.egg.v = 0; G.egg.p = 0; return at(MID + 0.2); }); near((G.ends[0].mid - m) / 0.2, 0.62, 0.12, 'two thirds of the way in six seconds');
  const m2 = G.ends[0].mid; go(G, 2, () => { G.egg.v = 0.3; G.egg.p = 0; return at(MID + 0.5); }); assert.equal(G.ends[0].mid, m2, 'the egg is rolling: the middle stays');
  jump(G, PATH[0][1] - 3); go(G, 0.1, at(MID)); assert.ok(G.ahead); const m3 = G.ends[0].mid; go(G, 2, () => { G.egg.v = 0; G.egg.p = 0; return at(MID + 0.5); }); assert.equal(G.ends[0].mid, m3, 'a branch is near: the middle stays');
}
{ // out of the picture: that end goes level by itself, and the player's new height is learnt afterwards
  const G = make(); go(G, 2, up(1), up(0)); go(G, 2.5, gone, up(0)); near(G.h[0], 0, 0.05, 'level without a player'); const low = at(-1); go(G, 2, low, up(0)); near(G.ends[0].mid, -1, 0.05, 'a new middle'); near(G.h[0], 0, 0.1, 'and level again');
  const H = make(); H.next = 99; go(H, 1, up(0)); go(H, 6, at(-1.4)); near(H.h[0], 0, 0.02, 'tired hands that hang make no tilt'); assert.equal(H.cue(0).icon, 'hold', 'and the player is told');
  const S = make({ solo: true }), sunk = { ...up(-0.9, 0) }; go(S, 1.5, up(0)); go(S, 0.4, sunk); sunk.hand.L.seen = false; go(S, 1.5, sunk); assert.ok(S.h[0] < -0.8, 'a hand that sank out of the bottom of the picture is still low'); go(S, 2.5, sunk); near(S.h[0], 0, 0.05, 'but not for ever'); near(S.h[1], 0, 0.05, 'nobody carries with one hand');
  const mid = S.ends[0].mid; go(S, 1, up(0)); near(S.ends[0].mid, mid, 0.05, 'a hand that only sank out of sight has still its old middle'); near(S.h[0], 0, 0.1, 'and carries on level');
  const W = make(); let jolt = 0; W.next = 99; go(W, 3, up(0)); go(W, 2, gone, up(0)); go(W, 2, (g) => { jolt = Math.max(jolt, Math.abs(g.h[0])); return at(MID + 0.4); }, up(0)); assert.ok(jolt < 0.1 && W.egg.state === 'on', `whoever comes back does not jerk the plank (${jolt.toFixed(2)})`);
  const J = make(), one = up(0, 0); go(J, 1.5, up(0)); one.hy = 0.3; one.hand.L.seen = false; go(J, 0.5, one, up(0)); near(J.h[0], 0, 0.05, 'the average does not jump when one hand is lost');
}

/* ---------- the egg ---------- */
const quiet = (G) => { G.next = 99; for (const o of G.path) o.done = true; return G; }, onto = (G, p = 0, v = 0) => { Object.assign(G.egg, { state: 'on', p, v, safe: 0 }); return G; }, tilt = (G, s) => { G.ends[0].h = s; G.ends[1].h = -s; G.ends.forEach((e) => (e.mid = MID)); return G; };
{ // at least 2.5 s from the middle to the end, whatever the second, the bridge and the circus chick do
  const cross = [2, 10, 18, 21, 24, 30, 36, 39, 42, 45].map((t) => { const G = quiet(make()); go(G, 0.1, up(0)); jump(G, t); tilt(onto(G), 1); let n = 0; while (G.egg.state === 'on' && n < 400) { go(G, DT, up(1), up(-1)); n++; } return n * DT; }); log('from the middle to the end at full tilt', cross.map((x) => x.toFixed(2)).join(' ')); assert.ok(Math.min(...cross) >= 2.3 && Math.max(...cross) < 3.4, `crossing takes ${cross.map((x) => x.toFixed(2))}`);
  const G = quiet(make()); go(G, 0.1, up(0)); onto(G, 0.05); go(G, 6, up(0)); near(G.egg.p, 0, 0.06, 'a level plank keeps the egg in its hollow');
  const L = quiet(make()); go(L, 0.1, up(0)); jump(L, 41); onto(L); let far = 0; go(L, 8, () => { far = Math.max(far, Math.abs(L.egg.p)); return up(0); }); assert.ok(far > 0.1, `the circus chick makes the egg lively (${far.toFixed(2)})`);
  let turns = 0; L.runner = { dir: -1, t: 0.1 }; for (let i = 0; i < 90; i++) { onto(L, 0.6); L.roll(DT); turns += has(L.take(), 'turn').length; } assert.equal(turns, 0, 'it does not dither near an end');
}
const edge = (v = 0.2, more = {}) => { const G = quiet(make()); go(G, 0.1, up(0)); jump(G, 10); G.score = 1000; Object.assign(G, more); onto(G, 0.999, v); tilt(G, 0.5); const ev = go(G, 2 * DT, up(0.5), up(-0.5)); assert.equal(has(ev, 'edge').length, 1); return G; };
{ // saved in the last tenth of a second, or not
  const need = edge().egg.need, back = (k) => (G) => tilt(G, -need * k); near(need, RULE.light + 0.2 * RULE.heavy, 0.02, 'the faster it came, the steeper the way back'); assert.ok(edge(0.5).egg.need > need + 0.3);
  const run = (wait, k, sec) => { const G = edge(), ev = []; for (let t = 0; t < 1.2; t += DT) { back(t >= wait && t < wait + sec ? k : -0.5)(G); G.roll(DT); ev.push(...G.take()); } return [has(ev, 'save').length, has(ev, 'fall').length]; };
  assert.deepEqual(run(0.2, 1.1, 0.3), [1, 0], 'steep enough for long enough'); assert.deepEqual(run(0.2, 0.9, 0.9), [0, 1], 'not steep enough'); assert.deepEqual(run(0.2, 1.1, RULE.hold - 0.04), [0, 1], 'not long enough'); assert.deepEqual(run(RULE.edge - RULE.hold - 0.05, 1.1, 0.5), [1, 0], 'just in time'); assert.deepEqual(run(RULE.edge - RULE.hold + 0.04, 1.1, 0.5), [0, 1], 'too late');
}
{ // a fall costs points, not the game
  const G = edge(0.2, { streak: 4 }), ev = go(G, 0.75, up(0.5), up(-0.5)); assert.equal(has(ev, 'fall')[0].pts, RULE.first); assert.equal(G.score, 1000 - RULE.first); assert.equal(G.streak, 0); assert.equal(G.falls, 1);
  const e2 = go(G, RULE.away + 0.05, up(0)); assert.equal(has(e2, 'back').length, 1); near(G.egg.p, 0, 1e-6, 'back in the middle'); assert.equal(G.egg.state, 'on'); onto(G, 0.999, 0.2); go(G, 0.8, up(1), up(-1)); assert.equal(G.score, 1000 - RULE.first - RULE.drop, 'the second one costs more'); const P = edge(0.2, { score: 30 }); go(P, 0.8, up(0.5), up(-0.5)); assert.equal(P.score, 0, 'never below nothing');
  const N = edge(); go(N, 0.6, gone, up(-0.5)); assert.equal(has(go(N, 0.3, gone, up(-0.5)), 'fall')[0].pts, 0, 'nobody at that end: a fall costs nothing');
  const Z = edge(); go(Z, 0.8, up(0.5), up(-0.5)); assert.equal(Z.egg.state, 'fall'); Z.t = 39.9; Z.left = 10.1; const e3 = go(Z, 0.5, up(0)); assert.equal(has(e3, 'hatch').length, 0, 'it does not hatch in the air'); assert.equal(has(go(Z, 1.2, up(0)), 'hatch').length, 1);
  const Y = edge(); go(Y, 0.8, up(0.5), up(-0.5)); Y.left = 0.1; go(Y, 0.2, up(0)); assert.ok(Y.over && Y.egg.state === 'on' && Y.egg.p === 0, 'the last whistle finds the egg on the plank');
}

/* ---------- chicks ---------- */
{ const G = quiet(make()); go(G, 0.1, up(0)); jump(G, 5); const put = (d, gold = false) => { onto(G); G.chick = { p: d, gold, t: 1, n: 1, down: true }; return go(G, DT, up(0)); };
  assert.equal(has(put(RULE.touch + 0.02), 'hop').length, 0, 'not there yet'); const a = has(put(RULE.touch - 0.01), 'hop')[0]; assert.equal(a.pts, RULE.chick); G.next = 99; assert.equal(has(put(0.1), 'hop')[0].pts, RULE.chick + RULE.more, 'the second in a row is worth more'); assert.equal(has(put(0.1, true), 'hop')[0].pts, RULE.chick + 2 * RULE.more + RULE.gold, 'a chick with a hat'); assert.equal(G.chicks, 3); assert.equal(G.best, 3);
  jump(G, 41); put(0.9); assert.equal(has(put(0.1), 'hop')[0].pts, 2 * (RULE.chick + 3 * RULE.more), 'double in the last ten seconds'); jump(G, 20); G.runner = null;
  onto(G); G.chick = { p: 0.6, gold: false, t: RULE.stay + 0.65, n: 1, down: true }; const s = G.score; assert.equal(has(go(G, 0.1, up(0)), 'leave').length, 1, 'it does not wait for ever'); assert.equal(G.score, s, 'that costs nothing'); }

/* ---------- branches and lanterns ---------- */
for (const [n, [what, when, need]] of PATH.entries()) {
  const branch = what === 'branch', pass = (h, dip = 0) => { const G = make(); go(G, 0.1, up(0)); G.next = 99; jump(G, when - 2.4); G.path.forEach((o) => (o.done = o.n !== n)); G.score = 500; onto(G); const ev = []; for (let t = 0; t < 4.4; t += DT) { G.ends.forEach((e) => (e.h = Math.abs(G.t - when) < dip / 2 ? 0 : h)); G.egg.p = G.egg.v = 0; G.t += DT; G.walk(DT); ev.push(...G.take()); } return [has(ev, 'clear').length, has(ev, 'bump').length, G.score - 500, has(ev, 'brush').length]; }, s = branch ? 1 : -1;
  assert.deepEqual(pass(need + s * 0.02).slice(0, 2), [1, 0], `${what} ${n}: high or low enough`); assert.deepEqual(pass(0), [0, 1, 0, 1], `${what} ${n}: a level plank bumps, and that costs no points`); assert.equal(pass(need + s * 0.02)[2], RULE.pass);
  const slack = RULE.brush[+(n > 0)]; assert.deepEqual(pass(s, slack - 0.05).slice(0, 2), [1, 0], `${what} ${n}: a short brush is forgiven`); assert.deepEqual(pass(s, slack + (branch ? 0.05 : 0.1)).slice(0, 2), branch || slack + 0.1 < 0.5 ? [0, 1] : [1, 0], `${what} ${n}: a longer one is not`);
  const G = make(); G.path.forEach((o) => (o.done = o.n !== n)); jump(G, when - 4); const w = has(go(G, 1, up(0)), 'warn'); assert.equal(w.length, 1); assert.ok(G.path[n].x > 3.4, 'a warning more than two seconds ahead'); G.egg.state = 'on'; assert.equal(G.cue(0).icon, branch ? 'up' : 'low'); assert.equal(G.cue(0).kind, 'now');
}
{ // lanterns mind the egg only: what falls before them earns nothing, what falls after them keeps the points
  const run = (n, off, h) => { const G = make(); go(G, 0.1, up(0)); G.next = 99; jump(G, PATH[n][1] - 2.4); G.path.forEach((o) => (o.done = o.n !== n)); onto(G); let ev = []; for (let t = 0; t < 4.4; t += DT) { if (Math.abs(G.t - PATH[n][1] - off) < DT / 2) Object.assign(G.egg, { state: 'fall', p: 1, t: RULE.away }); G.ends.forEach((e) => (e.h = h)); if (G.egg.state === 'on') G.egg.p = G.egg.v = 0; G.t += DT; G.walk(DT); G.roll(DT); ev.push(...G.take()); } return has(ev, 'clear').length; };
  for (const n of [1, 3]) { for (const off of [-1.4, -1, -0.5]) assert.equal(run(n, off, 0), 0, `no egg, no points (${off})`); assert.equal(run(n, 0.4, -0.8), 1, 'past the lanterns is past'); }
}
{ // which end to lower is said until a chick has been met once, however long that takes; later only in the first seconds
  const words = (chicks, t) => { const G = make(); G.path.forEach((o) => (o.done = true)); onto(jump(G, t)); G.chicks = chicks; G.chick = { p: 0.6, t: 1 }; G.ends.forEach((e) => (e.idle = false)); return [0, 1].map((i) => G.cue(i)?.word ?? ''); };
  assert.deepEqual(words(0, 40), ['Nâng đầu ván!', 'Hạ đầu ván!']); assert.deepEqual(words(1, 10), ['Nâng đầu ván!', 'Hạ đầu ván!']); assert.deepEqual(words(1, 20), ['', '']); assert.deepEqual(words(2, 10), ['', '']);
}
{ // whatever is held while no cue is on the screen gets past, wherever the egg is
  const r = seeded(5); let quiet = 0; for (let i = 0; i < 400; i++) { const n = i % 4, G = make(), h = [r() * 2 - 1, r() * 2 - 1], p = r() * 1.8 - 0.9; Object.assign(G.egg, { state: 'on', p, v: 0 }); G.ends.forEach((e, k) => Object.assign(e, { h: h[k], idle: false })); const o = G.path[n]; G.path.forEach((q) => (q.done = q !== o)); o.warned = true; o.x = 2.5; if (!G.fits(o)) continue; quiet++; assert.equal(G.cue(0), null); jump(G, o.at - 2); for (let t = 0; t < 4.5; t += DT) { G.t += DT; G.walk(DT); } const ev = G.take(); assert.equal(has(ev, 'brush').length + has(ev, 'bump').length, 0, `${o.k} ${h} ${p}`); assert.equal(has(ev, 'clear').length, 1); } assert.ok(quiet > 60);
}
assert.ok(BRIDGE[0] < PATH[1][1] && PATH[1][1] < BRIDGE[1], 'the first lanterns hang over the bridge');

/* ---------- a whole round ---------- */
{ const q = play(trung, { who: [bot(trung, 0.9, 1), bot(trung, 0.9, 2)], seed: 4 }); near(q.t, 50, 0.1, 'fifty seconds'); assert.equal(q.n('hatch'), 1); near(q.log.find((e) => e.k === 'hatch').at, 40, 0.1, 'ten seconds before the end it hatches'); assert.ok(q.log.find((e) => e.k === 'land').at < 1.5 && q.log.find((e) => e.k === 'chick').at < 3, 'something happens at once'); assert.equal(q.r.winner, null); }
const table = (name, n, run) => { const q = Array.from({ length: n }, (_, i) => run(i + 1)), v = q.map((x) => x.r.value).sort((a, b) => a - b), m = (f) => avg(q.map(f)).toFixed(1); log(name.padEnd(22), String(Math.round(avg(v))).padStart(6), `[${v[0]} ${v[n >> 1]} ${v[n - 1]}]`.padEnd(20), 'chicks', m((x) => x.G.chicks), 'falls', m((x) => x.G.falls), 'saves', m((x) => x.G.saves), 'passed', m((x) => x.G.cleared)); return { mean: avg(v), falls: +m((x) => x.G.falls), chicks: +m((x) => x.G.chicks), max: v[n - 1] }; };
{ // computer pairs over 30 rounds: better pairs earn more, one good porter cannot carry the egg alone
  const pair = (a, b) => (s) => play(trung, { seed: s, who: [a === null ? nobody : bot(trung, a, s), b === null ? nobody : bot(trung, b, s + 50)] }), alone = (a) => (s) => play(trung, { solo: true, seed: s, who: [bot(trung, a, s), bot(trung, 0.6, s + 50)] });
  const best = table('bots .95 .95', 30, pair(0.95, 0.95)), mixed = table('bots .95 .3', 30, pair(0.95, 0.3)), weak = table('bots 0 0', 30, pair(0, 0)), half = table('bot .95, nobody', 30, pair(0.95, null)); assert.ok(best.mean > mixed.mean * 1.1 && mixed.mean > weak.mean * 1.3 && weak.mean > half.mean, 'better pairs earn more');
  const a = table('alone .95', 30, alone(0.95)), b = table('alone .3', 30, alone(0.3)), c = table('alone 0', 30, alone(0)); assert.ok(a.mean > b.mean * 1.1 && b.mean > c.mean * 1.3, 'and so do better players'); const mash = table('masher alone', 30, (s) => play(trung, { solo: true, seed: s, who: [masher(trung, s), bot(trung, 0.6)] })); assert.ok(mash.mean < a.mean * 0.15, 'random keys earn next to nothing');
  assert.equal(table('nobody', 5, pair(null, null)).max, 0);
}
{ // keys: up and down for two, left and right as well for one. A finger sees late, and only presses or lets go
  const finger = (seed) => { const seen = [], r = seeded(seed); let t = 0; return typist(trung, (G, i, dt) => { t += dt; seen.push({ t, p: G.egg.p, v: G.egg.v, c: G.chick?.p ?? 0, o: G.ahead && G.ahead.x < 2.8 ? G.ahead.k : '' }); while (seen[1]?.t <= t - 0.24 - r() * 0.03) seen.shift(); const s = seen[0], w = clamp((s.c - s.p) * 1.1, -0.4, 0.4) - s.v; let k = s.o === 'branch' ? 'u' : s.o ? 'd' : ''; if (Math.abs(w) > 0.1) { if (G.solo) k += w > 0 ? 'r' : 'l'; else if (!k) k = (w > 0) === (i === 0) ? 'u' : 'd'; } return k; }); };
  const two = table('keys for two', 10, (s) => play(trung, { seed: s, who: [finger(s), finger(s + 9)] })), one = table('keys alone', 10, (s) => play(trung, { solo: true, seed: s, who: [finger(s), bot(trung, 0.6, s)] })); assert.ok(two.mean > 5000, `two at the keyboard get ${two.mean}`); assert.ok(one.mean > 5000, `one gets ${one.mean}`);
}

/* ---------- people in front of a camera ---------- */
// Closed loop: sees the egg `react` seconds late, wants a speed towards the chick, forgets obstacles now and then, moves the hands until the plank looks right.
const human = ({ react = 0.25, brave = 0.42, brake = 1, err = 0.2, lapse = 0, seed = 1 } = {}) => {
  const r = seeded(seed), seen = []; let was = 0, y = [MID, MID], I = [0, 0], e = 0, wait = 0, n = -1, forget = false;
  return (G, i, t) => {
    const dt = t - was; was = t; if (dt < 0) return A.carry(MID); seen.push({ t, p: G.egg.p, v: G.egg.v, on: ['on', 'edge'].includes(G.egg.state), c: G.chick?.p ?? 0, o: G.ahead, x: G.ahead?.x, h: G.h }); while (seen[1]?.t <= t - react) seen.shift(); const s = seen[0];
    if ((wait -= dt) <= 0) { wait = 0.5 + r() * 0.8; e = (r() - 0.5) * 2 * err; } if (s.o && s.o.n !== n) { n = s.o.n; forget = r() < lapse; }
    const lift = s.o && !forget && s.x < 3 && s.x > -1.9 ? (s.o.k === 'branch' ? 0.75 : -0.75) : 0, v = clamp((s.c - s.p) * 1.1, -brave, brave), lean = s.on ? clamp(v * 1.3 + (v - s.v * brake) * 2.4 + e, -1, 1) * (lift ? 0.4 : 0.85) : 0, want = [-1, 1].map((q) => clamp(lift - q * lean, -1, 1));
    I = I.map((q, k) => clamp(q + (want[k] - s.h[k]) * 0.44 * dt, -0.4, 0.4)); y = y.map((q, k) => q + (MID + want[k] * RULE.reach + I[k] - q) * (1 - Math.exp(-9 * dt))); return G.solo ? A.hands(-0.35, y[0], 0.35, y[1]) : A.carry(y[i]);
  };
};
const GOOD = { react: 0.2, err: 0.1, brave: 0.46 }, NORMAL = { react: 0.28, err: 0.3, lapse: 0.12, brake: 0.75 }, NEW = { react: 0.42, err: 0.5, lapse: 0.35, brake: 0.35, brave: 0.4 }, two = (a, b, solo, room) => (s) => people(trung, [human({ ...a, seed: s }), human({ ...b, seed: s + 40 })], { solo, seed: s, room });
for (const solo of [true, false]) {
  const w = solo ? ' alone' : ' pair', g = table('good' + w, 12, two(GOOD, GOOD, solo)), a = table('normal' + w, 12, two(NORMAL, NORMAL, solo)), b = table('beginner' + w, 12, two(NEW, NEW, solo));
  assert.ok(g.mean > 7800 && g.mean < 14000, `good${w}: ${g.mean}`); assert.ok(g.mean > a.mean * 1.05 && a.mean > b.mean * 1.25, `skill shows${w}`); assert.ok(b.mean > 2800 && b.mean < 6500, `beginner${w}: ${b.mean}`); assert.ok(b.falls > a.falls && b.falls < 5, `beginners drop it, but not all the time${w}`);
}
for (const [name, room] of Object.entries(A.ROOMS)) for (const solo of [true, false]) { const q = table(`${name}${solo ? ' alone' : ' pair'}`, 4, two({}, {}, solo, room)); assert.ok(q.mean > 7000, `${name}: playable (${q.mean})`); }
// Whoever does not play neither earns nor loses, in any room
const scratch = (G, i, t) => A.hands(-0.5, -1.2, 0.2, 0.3 + 0.2 * Math.sin(t * 9)), calm = { still: () => A.still(), wait: () => A.wait(), scratch, gone: () => null, 'in and out': (G, i, t) => (t % 9 < 4 ? A.carry(MID) : null) };
for (const [name, f] of Object.entries(calm)) { const v = []; for (const room of Object.values(A.ROOMS)) for (const solo of [true, false]) { const { r, G } = people(trung, [f, f], { room, solo, seed: 1 }); v.push(r.value); assert.ok(r.value <= 500 && G.falls <= 1, `${name}: ${r.value} points, ${G.falls} falls`); } log(name.padEnd(22), v.join(' ')); }
{ // walking out in the middle of a good round takes nothing away
  const f = human(GOOD), g = human({ ...GOOD, seed: 41 }); let at20 = 0; const q = people(trung, [(G, i, t) => (t > 20 ? null : f(G, i, t)), (G, i, t) => (t > 20 ? null : g(G, i, t))], { seed: 2, watch: (G, t) => { if (t < 21.5) at20 = G.score; } }); assert.ok(at20 > 500 && q.r.value >= at20 - RULE.first, `kept ${q.r.value} of ${at20}`);
}
console.log('trung tests passed');
