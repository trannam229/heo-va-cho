// Simulated tennis and pickleball players for tennis.test.mjs and pick.test.mjs: they stand before the simulated camera, wait for the ball and swing at it the way people do.
import { people, seeded, play, bot, typist, nobody, assert, idle, DT } from './party.mjs';
import { strokeOf } from '../js/moves.js';
import { aimAt } from '../js/party/vot.js';
import { prize } from '../js/party/list.js';
import { ROOMS, wait, forehand, backhand, backhandOne, volley, dink, smash, serve } from './acts.mjs';
export { ROOMS };
// sigma: how far off their timing is, s; hand: the racket hand; amp: how big they swing; one: one-handed backhand
export function swinger(G0, { seed = 1, sigma = 0.05, hand = 'R', amp = 1, one = false, soft = false, stats = {} } = {}) {
  const r = seeded(seed * 77 + 3), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()); let m = null, last = null, idleSince = 0;
  return (G, i) => {
    if (m) { const s = G.t - m.t0; if (s < m.len) return m.fn(s, m.o); m = null; }
    if (G.phase === 'serve' && G.server === i && G.wait > 0.5 && !G.toss && G.t - idleSince > 0.4) { m = { t0: G.t, o: { hand, amp: G.sport.toss ? 1 : 0.6 }, fn: G.sport.toss ? serve : forehand, len: G.sport.toss ? 2.6 : 1.6 }; return m.fn(0, m.o); }
    const P = G.plan;
    if (G.phase === 'rally' && P && P.j === i && P.at !== last) {
      const fn = P.overhead ? smash : soft ? dink : P.volley ? volley : P.side === 'back' ? (one ? backhandOne : backhand) : forehand, o = { hand, amp }, lead = fn.at(o) + gauss() * sigma;
      if (P.T - G.t <= lead) { last = P.at; stats.tried = (stats.tried ?? 0) + 1; stats[fn === dink ? 'dink' : P.name] = (stats[fn === dink ? 'dink' : P.name] ?? 0) + 1; m = { t0: G.t, o, fn, len: fn.at(o) + 0.55 }; return m.fn(0, o); }
    }
    return wait();
  };
}
// plays games before the camera and counts: swings at the ball that counted, their timing error, serves struck, rally lengths
export function trial(mod, { fps = 24, room = {}, seeds = [1, 2], solo = true, players = [{}, {}], botSkill = 0.4 } = {}) {
  const T = { tried: 0, hit: 0, err: [], rallies: [], words: {}, serves: 0, faults: 0, games: [], miss: 0, bad: {} };
  for (const seed of seeds) {
    const stats = players.map(() => ({})), acts = players.map((o, i) => swinger(null, { seed: seed + i * 5, stats: stats[i], ...o })), N = solo ? 1 : 2;
    const q = people(mod, acts.slice(0, N), { room: { ...room, fps, fine: true }, solo, seed, botSkill });
    for (const e of q.log) { if (e.k === 'hit' && e.who < N) { if (e.serve) T.serves++; else { T.hit++; T.err.push(e.err); T.words[e.word] = (T.words[e.word] ?? 0) + 1; } } if (e.k === 'point') { T.rallies.push(e.rally); T.bad[e.why] = (T.bad[e.why] ?? 0) + 1; } if (e.k === 'fault' && e.who < N) T.faults++; }
    for (let i = 0; i < N; i++) T.tried += stats[i].tried ?? 0; T.games.push(q);
  }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  T.share = T.hit / (T.tried || 1); T.off = avg(T.err.map(Math.abs)); T.lean = avg(T.err); T.rally = avg(T.rallies); return T;
}

/* ---------- what both sports must do ---------- */
export const rig = (mod, o = {}) => {
  const G = new mod.Game({ rand: seeded(o.seed ?? 1), ...o }), log = [];
  const step = (a = [], b = []) => { G.update(DT, [a, b].map((ev) => ({ ...idle(), ev }))); log.push(...G.take()); };
  const until = (f, max = 20) => { for (let t = 0; !f(G) && t < max && !G.over; t += DT) step(); assert.ok(f(G), 'it comes to that'); };
  const send = (i, e) => step(...(i ? [[], [e]] : [[e], []]));
  // the server serves the way the camera tells it
  const serve = () => { until(() => G.phase === 'serve' && G.wait > 0.55); const i = G.server; if (G.sport.toss) { send(i, strokeOf({ hand: 'L', toss: true, dy: 1, dx: 0 })); until(() => G.t >= G.toss.t - DT); send(i, strokeOf({ dy: -0.9, dx: -0.4, speed: 18, from: { x: 0.5, y: 0.8 } })); } else { send(i, strokeOf({ dy: 0.8, dx: -0.5, speed: 14, from: { x: 1, y: -1 } })); } assert.equal(G.phase, 'rally'); };
  // swing at the ball `err` seconds after its best moment (what the camera sees is 0.04 s early, and the rules know it)
  const swing = (err, o = {}) => { const P = G.plan, i = P.j; until(() => G.t >= P.T + err - 0.04 - DT / 2); const h = G.p[i].hand === 'L' ? -1 : 1, back = P.side === 'back' && !P.overhead; send(i, strokeOf({ hand: G.p[i].hand, dx: back ? h : -h, side: back ? 'back' : 'fore', from: { x: back ? -h : 1.2 * h, y: 0 }, dy: P.overhead ? -0.9 : 0.3, speed: 16, ...o, age: Math.max(0, G.t + DT - (P.T + err - 0.04)) })); };
  return { G, log, step, until, send, serve, swing, of: (k) => log.filter((e) => e.k === k) };
};
// played on until the other side's answer is known
const answered = (q, n) => q.until((G) => q.of('hit').length > n || q.of('point').length > 0, 6);
export function common(id, mod) {
  const S = new mod.Game({ rand: seeded(1) }).sport;
  // judging a swing: perfect, good, early, late
  for (const [err, word] of [[0, 'perfect'], [0.04, 'perfect'], [-0.11, 'good'], [0.11, 'good'], [-0.2, 'early'], [0.2, 'late']]) { const q = rig(mod); q.serve(); q.swing(err, { speed: 9 }); answered(q, 1); assert.equal(q.of('hit')[1].word, word, `${id}: a swing ${err} s off is ${word}`); }
  // outside the window nothing at all happens: not a hit, not a fault; a ball let through is kept a moment, then it is the other's point
  { const q = rig(mod); q.serve(); const T = q.G.plan.T; q.swing(-0.6); q.step(); assert.equal(q.of('hit').length, 1, 'a swing long before the ball'); assert.ok(q.G.plan, 'and the ball still comes'); q.until(() => q.of('point').length, 6); const p = q.of('point')[0]; assert.deepEqual([p.who, p.why], [q.of('serve')[0].who, 'ace']); assert.ok(q.of('miss').length === 1 && q.G.t >= T + 0.37 && q.G.t < T + 0.5, `missed ${(q.G.t - T).toFixed(2)} s after`); }
  // told late: a swing made in time counts, though the news comes 0.2 s after
  { const q = rig(mod); q.serve(); const P = q.G.plan; q.until((G) => G.t >= P.T + 0.2); q.send(P.j, strokeOf({ speed: 9, dx: P.side === 'back' ? 1 : -1, side: P.side === 'back' ? 'back' : 'fore', from: { x: P.side === 'back' ? -1 : 1.2, y: 0 }, age: 0.2 + 0.04 })); answered(q, 1); assert.equal(q.of('hit')[1].word, 'perfect'); }
  // early goes across the court, late down the line; hard and badly timed goes out or into the net
  { const land = (err, side) => { const q = rig(mod); q.serve(); q.G.plan.side = side; const j = q.G.plan.j; q.swing(err, { speed: 9 }); answered(q, 1); return q.G.ball.f.bounces[0].x * (j ? -1 : 1) * (side === 'back' ? -1 : 1); }; for (const side of ['fore', 'back']) assert.ok(land(-0.11, side) < land(0.11, side) - 1, `${id}: early ${side}hand across, late down the line`);
    const q = rig(mod); q.serve(); q.swing(0.24, { speed: 30 }); q.until(() => q.of('point').length, 6); assert.ok(['net', 'out'].includes(q.of('point')[0].why), `hard and late: ${q.of('point')[0].why}`); }
  // the path of the hand: low to high is topspin, high to low is slice; two hands on the racket are a backhand
  { const hit = (o) => { const q = rig(mod); q.serve(); q.swing(0, { speed: 9, ...o }); answered(q, 1); return q.of('hit')[1]; }; assert.ok(hit({ dy: 0.8 }).spin > 0.4 && hit({ dy: -0.8 }).spin < -0.4 && hit({ dy: 0.05 }).spin === 0, 'spin'); assert.equal(hit({ two: true, dx: 1, side: 'back' }).name, 'backhand'); assert.ok(hit({ speed: 30, dy: 0.3 }).power > hit({ speed: 9 }).power + 0.25, 'a faster hand hits harder'); }
  // lifted gently from below it is a lob; a high ball that falls is smashed
  { const q = rig(mod); q.serve(); q.swing(0, { speed: (S.lob[0] + S.lob[1]) / 2 * (S.power[1] - S.power[0]) * 0.9 + S.power[0], dy: 0.95, dx: 0.1 }); answered(q, 1); assert.ok(q.of('hit')[1].lob, `${id}: a lob`);
    const s = rig(mod), G = s.G; G.phase = 'rally'; G.rally = 4; G.p[1].x = 0; G.p[1].z = -(S.half - 1); G.launch(0, aimAt([0, 1, S.half * 0.6], 0, -S.half * 0.72, S.lobTime, 0, S), G.t, { power: 0.3, spin: 0, err: 0, name: 'forehand', at: { x: 0, y: 1, z: S.half * 0.6 } }); assert.ok(G.plan?.overhead, `${id}: a high ball is met overhead`); G.take(); s.swing(0, { speed: 25 }); answered(s, 0); assert.equal(s.of('hit')[0].name, 'smash'); }
  // swinging wildly: the fourth swing in a second does not go in
  { const q = rig(mod); q.serve(); const P = q.G.plan; for (const at of [-0.95, -0.7, -0.45]) { q.until((G) => G.t >= P.T + at); q.send(P.j, strokeOf({ speed: 20 })); } q.swing(0, { speed: 20 }); q.until(() => q.of('point').length, 8); assert.equal(q.of('point')[0].who, 1 - P.j, 'flailing loses'); }
  // the score, the change of server every two points, the end; time runs out: the leader wins
  { const q = rig(mod), seen = []; while (!q.G.decided()) { q.until(() => q.G.phase === 'serve', 8); seen.push(q.G.server); q.G.point(0, 'miss'); q.log.push(...q.G.take()); } q.until(() => q.G.over, 8); assert.equal(seen.length, S.to); assert.deepEqual(seen.slice(0, 6), [0, 0, 1, 1, 0, 0].slice(0, Math.min(6, S.to))); assert.equal(q.G.result().winner, 0);
    const r = rig(mod); r.G.point(1, 'miss'); r.G.left = 0.05; r.until(() => r.G.over, 2); assert.equal(r.G.result().winner, 1); }
  // nobody does anything: the server's ball goes up by itself and the game still ends
  { const q = play(mod, { who: [nobody, nobody] }); assert.ok(q.t < 110 && q.n('fault') > 0, `an idle game ends after ${q.t.toFixed(0)} s`); }
}

// the computer: 1.2 cannot be beaten, and a good player beats the easiest; prizes go up with the level
export function bots(id, mod) {
  const versus = (a, b, n = 8) => { let won = 0, pay = 0; for (let seed = 1; seed <= n; seed++) { const q = play(mod, { solo: true, seed, who: [bot(mod, a, seed * 3 + 1), bot(mod, b, seed * 3 + 2)] }); won += q.r.winner === 0; pay += prize(id, q.r, b).value; } return { won, pay: pay / n }; };
  const top = versus(1.2, 0.6).won, easy = versus(0.6, 0.15).won; assert.ok(top >= 7, `impossible wins ${top}/8`); assert.ok(easy >= 6, `easy is beaten: ${easy}/8`); const paid = [0.15, 0.4, 0.7].map((level) => prize(id, play(mod, { solo: true, who: [bot(mod, 0.9), bot(mod, 0.6)] }).r, level).value); assert.ok(paid[1] > paid[0] && paid[2] > paid[1], `a harder level pays more: ${paid}`); return { impossible: `${top}/8`, beatsEasy: `${easy}/8`, paid: paid.join(' ') };
}

// the whole game is playable with four keys: a player who presses at the right moment beats the medium computer
export function keyboard(mod) {
  let held = '', t = 0, turn = 0;
  const player = typist(mod, (G, i, dt) => {
    t += dt; const P = G.plan; let due = null;
    if (G.phase === 'serve' && G.server === i && G.wait > 0.6) due = !G.sport.toss ? G.t : !G.toss ? G.t : G.toss.t - 0.1; else if (P && P.j === i) due = P.T;
    if (held) { if (t > 0.1) { held = ''; } return held; }
    if (due !== null && G.t >= due - 0.1 && t > 0.3) { held = 'udlr'[[0, 2, 0, 3][turn++ % 4]]; t = 0; }
    return held;
  });
  let won = 0, hits = 0; for (let seed = 1; seed <= 4; seed++) { const q = play(mod, { solo: true, seed, who: [player, bot(mod, 0.4, seed)] }); won += q.r.winner === 0; hits += q.log.filter((e) => e.k === 'hit' && e.who === 0).length; held = ''; }
  assert.ok(hits >= 12 && won >= 2, `with keys: ${hits} strokes, ${won}/4 won`); return { hits, won };
}

// people in front of the camera, fast and slow ones, alone and two side by side, small swings, a child, somebody sitting close, a left-hander
export function cameras(id, mod, say) {
  const rows = [['60 fps', { fps: 60 }], ['30 fps', { fps: 30 }], ['15 fps', { fps: 15 }], ['two of them', { fps: 30, solo: false, players: [{ sigma: 0.08 }, { sigma: 0.08, hand: 'L' }] }], ['small swings', { fps: 30, players: [{ amp: 0.4, soft: id === 'pick' }] }], ['a child', { fps: 30, room: ROOMS.child }], ['sitting close', { fps: 30, room: ROOMS.seated }], ['left-handed', { fps: 30, players: [{ hand: 'L', one: true }] }]];
  for (const [name, o] of rows) { const T = trial(mod, { seeds: [1, 2, 3], ...o }); say(name, `counted ${(T.share * 100).toFixed(0)}% of ${T.tried}, off by ${(T.off * 1000) | 0} ms, rally ${T.rally.toFixed(1)}`); assert.ok(T.tried >= 20 && T.share >= 0.9, `${id} ${name}: ${(T.share * 100).toFixed(0)}% of ${T.tried} swings count`); assert.ok(T.off < 0.11, `${id} ${name}: off by ${(T.off * 1000) | 0} ms`); if (name !== 'two of them') assert.ok(T.serves >= 3, `${name}: serves ${T.serves}`); }
  // an average player at the medium level: rallies of four to eight strokes
  const T = trial(mod, { fps: 30, seeds: [1, 2, 3, 4, 5, 6], players: [{ sigma: 0.11, amp: 0.8 }], botSkill: 0.4 }); say('average against medium', `rally ${T.rally.toFixed(1)}, won ${T.games.filter((q) => q.r.winner === 0).length}/6`); assert.ok(T.rally >= 4 && T.rally <= 9, `rallies of ${T.rally.toFixed(1)}`);
  // somebody who only stands there hits nothing
  const still = people(mod, [() => wait()], { room: { fps: 30, fine: true }, solo: true }); const lucky = still.log.filter((e) => e.k === 'hit' && e.who === 0 && !e.serve).length; assert.ok(lucky <= 1, `standing still hits ${lucky} balls`); // the camera's shake may pass for a soft hand once in a game
}
