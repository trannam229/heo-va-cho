// node test/chay.test.mjs [-v]
import * as chay from '../js/party/chay.js';
import { fineOf, strokeOf } from '../js/moves.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, nobody, masher, typist, seeded, assert, idle, DT } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE, field, pitchAt } = chay;
say('basics', basics('chay', chay));

// one pitch at a time: player 1 throws as told, player 0 answers `off` seconds from the moment the ball is over the plate
const hands = { L: { x: 0.6, y: 0 }, R: { x: 0.8, y: 0.1 } };
function pitch({ aim = { x: 0, y: 0.95, v: 0.5, curve: 0 }, off = 0, swing = {}, seen = 0.1, aid } = {}) {
  const G = new chay.Game({ rand: seeded(1), aid }), log = []; let told = false, thrown = false;
  while (G.p[0].swings + log.filter((e) => ['strike', 'ball'].includes(e.k)).length === 0 && G.t < 8) {
    const q = G.pitch, pit = { ...idle(), ev: !thrown && G.phase === 'wind' ? [strokeOf({ aim, dx: -0.6, dy: -0.8 })] : [] }, bat = { ...idle(), fine: fineOf(hands), ev: [] }; thrown ||= pit.ev.length > 0;
    if (off !== null && !told && q && G.t + DT >= q.t0 + q.tc + off + seen) { told = true; bat.ev.push(strokeOf({ two: true, age: G.t + DT - (q.t0 + q.tc + off), dx: -1, dy: 0, y: (q.h - 1.15) / 0.55, speed: 18, from: { x: 0.8, y: 0 }, ...swing })); }
    G.update(DT, [bat, pit]); log.push(...G.take());
  }
  return { G, log, e: log.find((x) => ['hit', 'miss', 'strike', 'ball'].includes(x.k)), hit: G.hit };
}
// the moment: early pulls (a right-hander to the left), late pushes it the other way, both further out of the middle the further off; outside the window it is a miss
{ const mid = pitch(), early = pitch({ off: -0.1 }), late = pitch({ off: 0.1 }); assert.ok(mid.e.sweet && Math.abs(mid.hit.az) < 4, 'the middle'); assert.ok(early.hit.az < -20 && late.hit.az > 20, `${early.hit.az} ${late.hit.az}`); assert.ok(mid.hit.v > early.hit.v);
  for (const [off, why] of [[-0.22, 'early'], [0.22, 'late']]) assert.equal(pitch({ off }).e.why, why); assert.equal(pitch({ off: -0.6 }).e.k, 'strike', 'long before the ball is not a swing at it');
  assert.equal(pitch({ off: 0.2, aid: [1, 0] }).e.k, 'hit', 'help widens the window'); assert.equal(pitch({ off: 0.02, seen: 0.3 }).e.k, 'hit', 'a camera tells late, the age says when it happened'); }
// the height of the bat against the ball: under it lifts, over it drives it down, far off misses
{ const h = pitch().G.pitch.h, at = (d) => pitch({ swing: { y: (h - d - 1.15) / 0.55 } }); assert.ok(at(0.4).hit.el > at(0).hit.el + 20 && at(-0.3).hit.el < 0, 'fly and grounder'); assert.equal(at(-0.75).e.why, 'over'); }
// the speed of the hands sends it far, a gentle swing still counts
{ const y = (pitch().G.pitch.h - 0.25 - 1.15) / 0.55, soft = pitch({ swing: { speed: 4, arc: 0.55, y } }), hard = pitch({ swing: { speed: 20, y } }); assert.equal(soft.e.k, 'hit'); assert.ok(hard.hit.far > soft.hit.far * 1.6, `${soft.hit.far} ${hard.hit.far}`); assert.equal(hard.hit.out, 'homer'); assert.equal(hard.G.p[0].runs, 4); }
// a swing that is stopped half way, one the wrong way (the way back), and a little stir are none: the ball is judged by the zone
for (const swing of [{ from: { x: 0.85, y: 0 }, dx: -0.86, dy: -0.5, arc: 0.46, speed: 4 }, { dx: 1, from: { x: 0.2, y: 0 }, arc: 1 }, { arc: 0.3 }, { speed: 3 }]) { const q = pitch({ swing }); assert.equal(q.G.p[0].swings, 0, JSON.stringify(swing)); assert.equal(q.e.k, 'strike'); }
// not swinging: a strike in the zone, a point for a bad ball
{ const good = pitch({ off: null }), wide = pitch({ off: null, aim: { x: 0.55, y: 0.95, v: 0.5, curve: 0 } }); assert.deepEqual([good.e.k, good.G.p[1].strikes, good.G.p[0].runs], ['strike', 1, 0]); assert.deepEqual([wide.e.k, wide.G.p[0].runs], ['ball', 1]); }
// a harder throw is a faster ball, a curve breaks late
{ const slow = pitch({ aim: { x: 0, y: 0.95, v: 0, curve: 0 }, off: null }).G.pitch, fast = pitch({ aim: { x: 0, y: 0.95, v: 1, curve: 0 }, off: null }).G.pitch, bend = pitch({ aim: { x: 0, y: 0.95, v: 0.5, curve: 1 }, off: null }).G.pitch; assert.ok(fast.v > slow.v * 1.5); const straight = pitch({ off: null }).G.pitch, half = pitchAt(bend, bend.T / 2).x - pitchAt(straight, straight.T / 2).x, end = pitchAt(bend, bend.T).x; assert.ok(Math.abs(half) > 0.12 && Math.abs(end) < 0.01, `swings out and comes back: ${half} ${end}`); }
// the field: a fly to a snowman is caught, a ball between them is a hit, over the fence a home run, far to the side foul, a soft grounder thrown out
{ const { flight } = await import('../js/party/stick.js'), go = (az, v, el) => { const d = Math.PI / 180, path = flight({ x: 0, y: 1, z: 0 }, { x: v * Math.cos(el * d) * Math.sin(az * d), y: v * Math.sin(el * d), z: -v * Math.cos(el * d) * Math.cos(az * d) }, { k: 0.012, bounce: 0.38, fence: RULE.fence, wall: RULE.wall }); return field(path, az); };
  assert.equal(go(0, 22, 35).out, 'caught'); assert.equal(go(0, 33, 32).out, 'homer'); assert.equal(go(60, 20, 30).out, 'foul'); assert.equal(go(0, 8, -5).out, 'stopped'); assert.ok(go(9, 24, 12).bases >= 1); }
// five pitches each, four half innings, the last pitch of a turn counts double, and an idle pair still finishes
{ const q = play(chay, { who: [nobody, nobody] }); assert.equal(q.n('pitch'), 20); assert.equal(q.n('swap'), 3); assert.equal(q.r.value, 0); assert.ok(q.t <= 110, `${q.t}`); assert.deepEqual([q.r.winner, q.r.big], [null, '0 : 0']); }
{ const q = play(chay, { who: [nobody, (G, i) => ({ ev: G.phase === 'wind' && i === G.pit && G.pt < 0.02 ? [strokeOf({ aim: { x: 0.55, y: 0.95, v: 0.5, curve: 0 } })] : [] })] }); assert.equal(q.G.p[0].runs, 12, 'ten bad balls, two of them doubled'); }
// keys: an arrow swings at once, holding winds the throw up (longer is harder, ← → place it, both curve it)
{ const one = (held, sec) => typist(chay, (G, i) => (i === G.bat ? (G.phase === 'fly' && G.pitch && G.t >= G.pitch.t0 + G.pitch.tc - 0.02 && G.t < G.pitch.t0 + G.pitch.tc + 0.05 ? 'u' : '') : G.phase === 'wind' && G.pt < sec ? held : ''));
  const q = play(chay, { who: [one('l', 0.5), one('lr', 0.9)] }); assert.ok(q.n('hit') >= 14, `keys hit ${q.n('hit')}`); const p = q.log.filter((e) => e.k === 'pitch' && e.own); assert.ok(p.length >= 18, `${p.length} thrown`); assert.ok(p.some((e) => e.curve) && p.some((e) => !e.curve)); assert.ok(Math.max(...p.map((e) => e.v)) > Math.min(...p.map((e) => e.v)) + 1.5); }

// the computer: the strongest beats a fair one, a fair one beats the beginner
const wins = (a, b, n = 16) => { let w = 0, l = 0; for (let s = 1; s <= n; s++) { const q = play(chay, { solo: true, seed: s, who: [bot(chay, a, s * 3 + 1), bot(chay, b, s * 5 + 2)] }); w += q.r.winner === 0; l += q.r.winner === 1; } return [w, l]; };
{ const top = wins(1.2, 0.6), low = wins(0.6, 0.15), mid = wins(0.95, 0.6); say('1.2 v .6', top, '.6 v .15', low, '.95 v .6', mid); assert.ok(top[0] >= 12, `${top}`); assert.ok(low[0] >= 11, `${low}`); }

// People in front of a camera: they swing when the ball is there, give or take `sigma`, and throw when it is their turn
function human({ amp = 1, hand = 'R', lag = 0.07, throwAmp = 1, check = false, sigma = 0.02, seed = 1 } = {}) {
  const r = seeded(seed * 13), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()), act = check ? A.checkedSwing : A.batSwing; let q = null, plan = 0, w = null, at = 0;
  return (G, i) => {
    if (i === G.bat) { if (G.phase === 'fly' && G.pitch !== q) { q = G.pitch; plan = q.t0 + q.tc + lag - (check ? 0.5 : act.at()) + gauss() * sigma; } return act(q && G.pitch === q ? Math.max(0, G.t - plan) : 0, { amp, hand }); }
    if (G.phase === 'wind') { const id = G.half * 10 + G.k; if (w !== id) { w = id; at = G.t + 0.4; } } if (w !== null && G.t >= at && G.t < at + 2) return A.pitch(G.t - at, { hand, amp: throwAmp }); return A.pitch(0, { hand });
  };
}
const room = async (name, opt, roomOpt, fps, solo) => {
  const errs = [], seen = new Set(), mk = (i) => human({ ...opt, seed: i + 1 }), q = people(chay, solo ? [mk(0)] : [mk(0), mk(1)], { solo, seed: 2, room: { ...roomOpt, fps, fine: true }, watch: (G) => { if (G.swing && !seen.has(G.swing)) { seen.add(G.swing); if (!solo || G.bat === 0) errs.push(G.swing.err); } } });
  const who = solo ? [0] : [0, 1], swings = who.reduce((n, i) => n + q.G.p[i].swings, 0), own = q.log.filter((e) => e.k === 'pitch' && who.includes(e.who)), thrown = own.filter((e) => e.own).length, m = errs.reduce((a, b) => a + b, 0) / (errs.length || 1), sd = Math.sqrt(errs.reduce((a, b) => a + (b - m) ** 2, 0) / (errs.length || 1));
  assert.ok(q.t <= 112, `${name} ${fps}: the round lasts ${q.t.toFixed(0)} s`);
  say(`${fps} ${solo ? 'solo' : 'duo '} ${name.padEnd(8)} swings ${swings}/${who.length * 10} throws ${thrown}/${own.length} error ${(m * 1000).toFixed(0)}±${(sd * 1000).toFixed(0)} ms  ${q.r.big} ${q.t.toFixed(0)} s`);
  return { swings: swings / (who.length * 10), thrown: thrown / own.length, sd, m, q };
};
for (const fps of [60, 30, 15]) for (const solo of [true, false]) for (const [name, opt, r] of [['usual', {}, {}], ['small', { amp: 0.4, throwAmp: 0.5 }, {}], ['lefty', { hand: 'L' }, {}], ['child', {}, A.ROOMS.child], ['seated', {}, A.ROOMS.seated]]) {
  const o = await room(name, opt, r, fps, solo); assert.ok(o.swings >= (fps === 15 && !solo ? 0.8 : 0.9), `${name} ${fps}: ${o.swings} of the swings count`); assert.ok(o.sd < 0.06 && Math.abs(o.m) < 0.06, `${name} ${fps}: the moment ${o.m} ± ${o.sd}`); assert.ok(o.thrown >= (fps === 15 && !solo ? 0.5 : 0.8), `${name} ${fps}: ${o.thrown} of the throws are their own`);
}
// through the camera a swing stopped half way is none, and somebody who only stands there does nothing
for (const fps of [30, 15]) { const q = people(chay, [human({ check: true })], { solo: true, seed: 2, room: { fps, fine: true } }); assert.ok(q.G.p[0].swings <= 1, `${fps}: ${q.G.p[0].swings} checked swings counted`); const s = people(chay, [() => A.still(), () => A.still()], { seed: 3, room: { fps, fine: true } }); assert.deepEqual([s.G.p[0].swings + s.G.p[1].swings, s.G.p[0].thrown + s.G.p[1].thrown, s.r.value], [0, 0, 0], 'standing still'); }
console.log('chay tests passed');
