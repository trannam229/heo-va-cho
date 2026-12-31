// node test/khang.test.mjs [-v]
import * as khang from '../js/party/khang.js';
import { fineOf, strokeOf } from '../js/moves.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, nobody, typist, seeded, assert, idle, DT } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE, airY } = khang;
say('basics', basics('khang', khang));

// one turn of a stage, player 0 striking: list(G) gives this frame's events and hands for the striker, field(G) for the one in the field
function turn(stage, list, field, { aid } = {}) {
  const G = new khang.Game({ rand: seeded(3), aid }), log = []; G.n = ['cay', 'mam', 'ga'].indexOf(stage) * RULE.turns * 2; G.begin(); G.take();
  while (G.t < 12 && G.phase !== 'measure') { G.update(DT, [{ ...idle(), ...list(G) }, { ...idle(), ...(field?.(G) ?? {}) }]); log.push(...G.take()); }
  return { G, log, hit: G.hit, of: (k) => log.filter((e) => e.k === k) };
}
const low = fineOf({ L: { x: -0.2, y: -1.2 }, R: { x: 0.2, y: -1.2 } });
const scoop = (o = {}) => (G) => ({ fine: low, ev: G.phase === 'act' && G.pt >= 0.5 && G.pt < 0.5 + DT ? [strokeOf({ two: true, dx: 0, dy: 1, speed: 12, y: -0.6, from: { x: 0, y: -1.2 }, ...o })] : [] });
// cầy: only from under the con, only upwards; faster goes further
{ const soft = turn('cay', scoop({ speed: 5 })), hard = turn('cay', scoop({ speed: 17 })); assert.ok(hard.G.dist > soft.G.dist * 1.8, `${soft.G.dist} ${hard.G.dist}`); assert.ok(hard.G.pts > soft.G.pts);
  for (const o of [{ dy: 0.2, dx: 1 }, { speed: 3 }, { from: { x: 0, y: 0.3 } }]) { const q = turn('cay', scoop(o)); assert.equal(q.G.note, 'slow', JSON.stringify(o)); }
  assert.equal(turn('cay', (G) => ({ ...scoop()(G), fine: fineOf({ L: { x: -0.2, y: 0 }, R: { x: 0.2, y: 0 } }) })).G.note, 'slow', 'hands that were never down'); }
// mắm: the toss, then a level swing when the con falls to the right height; off the window or the wrong way is no hit
const toss = (G) => G.phase === 'act' && G.pt >= 0.3 && G.pt < 0.3 + DT ? [strokeOf({ hand: 'L', dx: 0, dy: 1, speed: 9, from: { x: -0.3, y: -0.7 } })] : [];
const swing = (G, off, o = {}) => { const a = G.air; if (!a || a.done || G.t + DT < a.t0 + a.ideal + off) return []; a.done = true; const h = airY(a, a.ideal + off); return [strokeOf({ age: G.t + DT - (a.t0 + a.ideal + off), dx: -a.s, dy: 0, y: (h - 0.15 - 1.15) / 0.55, speed: 16, from: { x: 0.9 * a.s, y: 0 }, ...o })]; };
const mam = (off, o) => turn('mam', (G) => ({ ev: [...toss(G), ...swing(G, off, o)] }));
{ const mid = mam(0), early = mam(-0.12), late = mam(0.12); assert.ok(mid.hit.sweet && Math.abs(mid.hit.az) < 3); assert.ok(early.hit.az < -15 && late.hit.az > 15, `${early.hit.az} ${late.hit.az}`); assert.ok(mid.hit.v > early.hit.v);
  assert.equal(mam(-0.3).G.note, 'early'); assert.equal(mam(0.3).G.note, 'late'); assert.equal(mam(0, { dx: 1, from: { x: 0.2, y: 0 } }).G.note, 'none', 'the way back is no swing'); assert.equal(mam(0, { from: { x: 0.9, y: 0 }, arc: 0.3 }).G.note, 'none', 'stopped half way');
  const lefty = turn('mam', (G) => ({ ev: [...(toss(G).length ? [strokeOf({ hand: 'R', dx: 0, dy: 1, speed: 9 })] : []), ...swing(G, 0)] })); assert.ok(lefty.hit, 'the mirror image'); assert.equal(lefty.G.p[0].hand, -1); }
{ const none = turn('mam', () => ({ ev: [] })); assert.equal(none.of('toss')[0].own, false, 'a hand that does not toss gets help'); assert.equal(none.G.pts, 0); }
// gà: a tap pops it, the swing comes down on it; the tap alone, or a swing with no tap, is nothing
const tap = (G) => G.phase === 'act' && G.pt >= 0.5 && G.pt < 0.5 + DT ? [strokeOf({ dx: 0, dy: -1, speed: 6, from: { x: 0.6, y: -0.4 } })] : [];
{ const q = turn('ga', (G) => ({ ev: [...tap(G), ...swing(G, 0)] })); assert.ok(q.hit && q.G.pts > 0); assert.equal(q.of('measure')[0].pts, Math.max(1, Math.round(q.G.dist / RULE.con)), 'measured in lengths of the con'); assert.equal(turn('ga', (G) => ({ ev: tap(G) })).G.note, 'none'); assert.equal(turn('ga', (G) => ({ ev: G.pt > 0.5 && G.pt < 0.5 + DT && G.phase === 'act' ? [strokeOf({ dx: -1, dy: 0, speed: 15 })] : [] })).G.note, 'slow'); }
// catching: both hands where it comes down, at that moment, wipes out the hit; one hand, the wrong place or too early does not
{ const at = (dx = 0, { apart = 0.44, early = false, speed = 6 } = {}) => turn('mam', (G) => ({ ev: [...toss(G), ...swing(G, 0, { speed })] }), (G) => { const s = G.spot, t = G.hit && G.t - G.hit.t0; const on = s && (!early || t < s.t - 0.4); return { fine: on ? fineOf({ L: { x: s.u + dx - apart / 2, y: s.v }, R: { x: s.u + dx + apart / 2, y: s.v } }) : fineOf() }; });
  const c = at(0); assert.equal(c.G.note, 'caught'); assert.equal(c.G.pts, 0); assert.equal(c.G.p[1].catches, 1); assert.equal(at(0.3).G.note, 'caught', 'near enough'); assert.ok(at(0.8).G.pts > 0); assert.ok(at(0, { apart: 1.6 }).G.pts > 0, 'hands too far apart'); assert.ok(at(0, { early: true }).G.pts > 0, 'up and down again before it got there'); const hard = at(0, { speed: 17 }); assert.ok(!hard.G.spot && hard.G.pts > 0, 'a hard one flies over whoever stands out there'); }
// three stages, both players twice each, the points added up
{ const q = play(khang, { who: [nobody, nobody] }); assert.equal(q.n('turn'), 12); assert.equal(q.r.value, 0); assert.ok(q.t <= 110, `${q.t}`); assert.deepEqual([q.r.winner, q.r.big], [null, '0 : 0']); }
// keys: cầy hold and let go, mắm press and press, gà press and press; arrows put the hands up to catch
{ const one = () => { let wait = 0; return typist(khang, (G, i) => {
    if (i !== G.bat) return G.phase === 'fly' && G.spot && G.t - G.hit.t0 > G.spot.t - 0.25 ? (G.spot.u < -0.4 ? 'l' : G.spot.u > 0.4 ? 'r' : 'u') : '';
    if (G.phase === 'act') return G.stage === 'cay' ? (G.pt > 0.2 && G.pt < 0.9 ? 'u' : '') : G.pt > 0.3 && G.pt < 0.35 ? 'u' : '';
    if (G.phase === 'air') return G.t - G.air.t0 > G.air.ideal - 0.02 && G.t - G.air.t0 < G.air.ideal + 0.05 ? 'l' : ''; return ''; }); };
  const q = play(khang, { who: [one(), one()] }); say('keys', q.r.big, q.r.rows.map((x) => x.join(' ')).join(', ')); assert.ok(q.n('hit') >= 11, `${q.n('hit')} hits`); assert.ok(q.n('catch') >= 2, `${q.n('catch')} catches`); assert.ok(q.n('measure') === 12 - q.n('foul')); }

// the computer
const wins = (a, b, n = 16) => { let w = 0, l = 0; for (let s = 1; s <= n; s++) { const q = play(khang, { solo: true, seed: s, who: [bot(khang, a, s * 3 + 1), bot(khang, b, s * 5 + 2)] }); w += q.r.winner === 0; l += q.r.winner === 1; } return [w, l]; };
{ const top = wins(1.2, 0.6), low2 = wins(0.6, 0.15), mid = wins(0.95, 0.6); say('1.2 v .6', top, '.6 v .15', low2, '.95 v .6', mid); assert.ok(top[0] >= 12, `${top}`); assert.ok(low2[0] >= 12, `${low2}`); }

// People in front of a camera: they flick, toss, tap and swing when the con is there, give or take `sigma`, and put their hands where it comes down
function human({ amp = 1, hand = 'R', lag = 0.05, react = 0.3, sigma = 0.02, seed = 1 } = {}) {
  const r = seeded(seed * 13), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()); let n = -1, at = null, plan = null, fn = -1, ft = 0;
  return (G, i) => {
    if (i === G.bat) {
      if (G.n !== n) { n = G.n; at = plan = null; }
      if (G.phase === 'ready') return G.stage === 'cay' ? A.scoop(0, { hand }) : A.tossHit(0, { hand });
      at ??= G.t + 0.2; const s = Math.max(0, G.t - at), X = G.stage === 'mam' ? A.tossHit : A.tapHit;
      if (G.stage === 'cay') return A.scoop(s, { amp, hand });
      if (G.phase === 'act') return X(Math.min(s, G.stage === 'mam' ? 0.75 : 1), { hand, amp });
      if (G.air && plan === null) plan = G.air.t0 + G.air.ideal + lag + gauss() * sigma;
      return X(plan === null ? 1 : Math.max(G.stage === 'mam' ? 0.74 : 1, X.at() + G.t - plan), { hand, amp });
    }
    if (G.phase === 'fly' && G.spot) { if (fn !== G.n) { fn = G.n; ft = G.t; } return A.reach(Math.max(0, G.t - ft - react), G.spot.u, G.spot.v); }
    return A.reach(0);
  };
}
for (const fps of [60, 30, 15]) for (const solo of [true, false]) for (const [name, opt, room] of [['usual', {}, {}], ['small', { amp: 0.4 }, {}], ['lefty', { hand: 'L' }, {}], ['child', {}, A.ROOMS.child], ['seated', {}, A.ROOMS.seated]]) {
  const errs = []; let seen = null; const mk = (i) => human({ ...opt, seed: i + 1 }), q = people(khang, solo ? [mk(0)] : [mk(0), mk(1)], { solo, seed: 2, room: { ...room, fps, fine: true }, watch: (G) => { if (G.hit && G.hit !== seen) { seen = G.hit; if (G.stage !== 'cay' && (!solo || G.bat === 0)) errs.push(G.hit.t0 - G.air.t0 - G.air.ideal); } } });
  const who = solo ? [0] : [0, 1], n = {}; for (const e of q.log) if (e.k === 'hit' && who.includes(e.who)) n[e.stage] = (n[e.stage] ?? 0) + 1;
  const all = who.length * 6, hits = Object.values(n).reduce((a, b) => a + b, 0), m = errs.reduce((a, b) => a + b, 0) / (errs.length || 1), sd = Math.sqrt(errs.reduce((a, b) => a + (b - m) ** 2, 0) / (errs.length || 1)), c = q.log.filter((e) => e.k === 'catch' && who.includes(e.who)).length, tries = c + q.log.filter((e) => e.k === 'drop' && who.includes(e.who)).length;
  say(`${fps} ${solo ? 'solo' : 'duo '} ${name.padEnd(7)} hits cầy ${n.cay ?? 0} mắm ${n.mam ?? 0} gà ${n.ga ?? 0} of ${who.length * 2} each, error ${(m * 1000).toFixed(0)}±${(sd * 1000).toFixed(0)} ms, catches ${c}/${tries}  ${q.r.big} ${q.t.toFixed(0)} s`);
  assert.ok(hits >= all * 0.8, `${name} ${fps}: ${hits}/${all} hit`); assert.ok((n.cay ?? 0) >= who.length * 2 && (n.mam ?? 0) >= who.length && (n.ga ?? 0) >= who.length, `${name} ${fps}: every stage works ${JSON.stringify(n)}`); assert.ok(sd < 0.06 && Math.abs(m) < 0.06, `${name} ${fps}: the moment ${m} ± ${sd}`); assert.ok(c >= tries * 0.7, `${name} ${fps}: ${c}/${tries} caught`); assert.ok(q.t <= 110);
}
// somebody who only stands there does nothing and catches nothing
for (const fps of [30, 15]) { const q = people(khang, [() => A.still(), () => A.still()], { seed: 3, room: { fps, fine: true } }); assert.deepEqual([q.n('hit'), q.n('catch'), q.n('tap'), q.r.value], [0, 0, 0, 0], 'standing still'); }
console.log('khang tests passed');
