// Ném còn: node test/con.test.mjs (-v prints the numbers)
import { RULE, Game, Bot, keys, flight, launch, ringY, judge, needed } from '../js/party/con.js';
import * as con from '../js/party/con.js';
import { fineOf, strokeOf } from '../js/moves.js';
import { SKILL } from '../js/party/list.js';
import { seeded, idle, play, bot, typist, people, basics, assert } from './party.mjs';
import { ROOMS, hands, stance, wait } from './acts.mjs';

const V = process.argv.includes('-v'), say = (...a) => V && console.log(...a), avg = (l) => l.reduce((a, b) => a + b, 0) / l.length, part = (l, q) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * q)];
say('basics', basics('con', con));

/* ---------- the flight and the ring ---------- */
for (const deg of [66, 72]) for (const wind of [-2, 0, 2]) { const s = needed(deg, wind, RULE.ring), c = flight(launch(s, 1), deg, wind).cross; assert.ok(Math.abs(c.y - RULE.ring) < 0.05, `${deg}° wind ${wind}: a right swing goes through the middle (${c.y.toFixed(2)})`); }
assert.ok(flight(launch(RULE.pace, 0), 68).cross === null || flight(launch(RULE.pace, 0), 68).cross.y < RULE.ring - RULE.R, 'without a whirl a good swing falls short');
assert.ok(flight(launch(10, 1), 68).cross === null || flight(launch(10, 1), 68).cross.y < flight(launch(14, 1), 68).cross.y, 'a gentler swing has less power');
const calm = flight(launch(14, 1), 68).cross.y, head = flight(launch(14, 1), 68, -2.5).cross.y; assert.ok(calm - head > 0.4, `a head wind drops the còn (${(calm - head).toFixed(2)} m)`);
assert.deepEqual([0, RULE.red + 0.02, RULE.R, RULE.R + 0.3].map((d) => judge(10 + d, 10)), ['red', 'through', 'rim', 'miss']); assert.equal(judge(10 + RULE.R + 0.3, 10, 1), 'rim', 'help widens the ring');
assert.ok(ringY(0) === RULE.ring && ringY(20) === RULE.ring && ringY(52) < RULE.ring - 0.5, 'the ring comes down and rocks at the end');

/* ---------- the rules, with hands put exactly where the test wants them ---------- */
const circle = (t, side = 1, hand = 'R', rate = 1.6) => { const a = t * rate * 2 * Math.PI, p = { x: side * (1 + 0.14 * Math.sin(a)), y: -0.45 + 0.45 * Math.cos(a) }; return { [hand]: p }; };
const swingUp = (deg, speed, hand = 'R', dx = -1) => strokeOf({ hand, speed, dx: dx * Math.cos((deg * Math.PI) / 180), dy: Math.sin((deg * Math.PI) / 180) });
const give = (h, ev = []) => ({ ...idle(), fine: fineOf(h), ev });
// run a game; act(t) => [input of player 0, input of player 1]
const rig = (act, { seed = 5, secs = 4, aid } = {}) => { const G = new Game({ rand: seeded(seed), aid }), log = []; while (G.t < secs && !G.over) { G.update(1 / 60, act(G.t, G)); log.push(...G.take()); } return { G, log, of: (k, who) => log.filter((e) => e.k === k && (who === undefined || e.who === who)) }; };
const after = (at, ev) => { let done = false; return (t) => (t >= at && !done ? ((done = true), [ev]) : []); };
const one = (ev, { hand = 'R', whirl = true, side = 1, at = 1.5, who = 0, secs = 4 } = {}) => { const e = after(at, ev); return rig((t) => { const q = give(whirl && t < at ? circle(t, side, hand) : {}, e(t)); return who ? [idle(), q] : [q, idle()]; }, { secs }); };
const w = one(swingUp(68, 14)); assert.equal(w.of('throw').length, 1); assert.ok(w.of('throw')[0].f.weight > 0.95, `a second and a half of whirl gives all the weight (${w.of('throw')[0].f.weight})`);
assert.ok(Math.abs(w.of('throw')[0].f.deg - 68) < 0.01 && w.of('throw')[0].f.speed === 14, 'the còn leaves at the angle and the speed of the hand'); assert.equal(w.of('result').length, 1);
assert.equal(one(swingUp(68, 14), { whirl: false }).of('throw').length, 0, 'a hand that has not whirled the còn throws nothing');
for (const o of [{ hand: 'L', side: -1 }, { who: 1 }, { hand: 'L', side: -1, who: 1 }]) { const q = one(swingUp(68, 14, o.hand ?? 'R', o.who ? 1 : -1), o); assert.ok(q.of('throw', o.who ?? 0)[0]?.f.weight > 0.95, `either hand, either end: ${JSON.stringify(o)}`); }
assert.equal(one(swingUp(68, 14, 'R', 1)).of('throw')[0].f.deg.toFixed(0), '68', 'swinging the other way across the body throws towards the pole all the same');
assert.equal(one(strokeOf({ dx: -0.3, dy: -0.95, speed: 15 })).of('throw').length, 0, 'the way down is not a throw');
assert.equal(one(swingUp(10, 15)).of('throw').length, 0, 'nor is a flat sweep');
assert.equal(one(swingUp(70, 5)).of('throw').length, 0, 'nor a slow lift');
// the next còn is in the hand in less than a second and a half
const twice = rig((t) => [give(circle(t), [...(Math.abs(t - 1.5) < 0.008 ? [swingUp(68, 14)] : []), ...(Math.abs(t - 2) < 0.008 ? [swingUp(68, 14)] : []), ...(Math.abs(t - 1.5 - RULE.reload - 0.05) < 0.008 ? [swingUp(68, 14)] : [])]), idle()]); assert.equal(twice.of('throw').length, 2); assert.ok(RULE.reload < 1.5);
// a late stroke is flown from when it was made
const late = one({ ...swingUp(68, 14), age: 0.12 }).of('throw')[0].f, on = one(swingUp(68, 14)).of('throw')[0].f; assert.ok(Math.abs(on.t0 - late.t0 - 0.12) < 0.02);
// time runs out: nothing more is thrown, and what is in the air still counts
const last = rig((t) => [give(circle(t), Math.abs(t - 59.7) < 0.008 || Math.abs(t - 60.3) < 0.008 ? [swingUp(68, 14)] : []), idle()], { secs: 70 }); assert.equal(last.of('throw').length, 1); assert.equal(last.of('result').length, 1); assert.ok(last.G.over && last.G.t > 60.5, `the last còn lands first (${last.G.t})`);
assert.equal(new Game({ rand: seeded(1) }).gusts.filter((g) => g > 0).length >= 4, true, 'the wind changes sides');

/* ---------- keys ---------- */
// hold ↑, let go when the meter is near the middle
const holder = (aim = 0.5) => { let held = 0; return (G, i, dt) => { if (G.p[i].cool > 0) { held = 0; return ''; } held += dt; const k = 0.5 - 0.5 * Math.cos(held * 2 * Math.PI / 1.8); return held > 1.2 && Math.abs(k - aim) < 0.06 ? '' : 'u'; }; };
const typed = [1, 2, 3, 4].map((seed) => play(con, { solo: true, seed, who: [typist(con, holder()), bot(con, 0.6, seed)] }));
say('keys: points', typed.map((q) => q.G.p[0].pts), 'thrown', typed.map((q) => q.G.p[0].thrown));
assert.ok(avg(typed.map((q) => q.G.p[0].pts)) >= 15, 'arrows alone can put a còn through');
{ const mem = {}; let m; for (let i = 0; i < 60; i++) m = keys({ u: 1 }, 1 / 60, mem); assert.ok(m.meter >= 0 && m.meter <= 1 && m.ev.length === 0); m = keys({ r: 1 }, 1 / 60, mem); assert.ok(m.ev[0]?.k === 'stroke' && m.nudge === 1, 'letting go of ↑ throws, ← → push it'); }

/* ---------- the computer ---------- */
const match = (a, b, n = 16) => { const q = Array.from({ length: n }, (_, s) => play(con, { solo: true, seed: s + 1, who: [bot(con, a, s * 3 + 1), bot(con, b, s * 5 + 2)] })); return { won: q.filter((x) => x.r.winner === 1).length / n, pts: avg(q.map((x) => x.G.p[1].pts)) }; };
const rows = SKILL.map((s) => match(0.6, s)); say('computer against a 0.6 player', SKILL.map((s, i) => `${s}: wins ${rows[i].won}, ${rows[i].pts.toFixed(1)} pts`));
assert.ok(rows[0].pts < rows[1].pts && rows[1].pts < rows[2].pts && rows[2].pts < rows[3].pts, 'each level scores more');
assert.ok(rows[3].won >= 0.75 && rows[0].won <= 0.2);

/* ---------- people in front of a camera ---------- */
const jerk = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
// somebody who whirls, then swings up and lets go. They judge the wind and the ring, and their arm is a little off each time. hand: 'L' mirrors them
const thrower = ({ hand = 'R', size = 1, seed = 1, rate = 1.6 } = {}) => {
  const R = seeded(seed * 77), side = hand === 'L' ? -1 : 1, made = [];
  let plan = null;
  const xy = (s, p) => {
    const round = (u) => { const a = u * rate * 2 * Math.PI + Math.PI; return [1 + 0.15 * Math.sin(a), -0.45 + 0.45 * size * Math.cos(a)]; };
    if (s < p.lead) return round(s);
    const from = [1.5, -0.85];
    if (s < p.lead + 0.2) { const k = jerk((s - p.lead) / 0.2), a = round(p.lead); return [a[0] + (from[0] - a[0]) * k, a[1] + (from[1] - a[1]) * k]; }
    const k = jerk((s - p.lead - 0.2) / p.T) * (s > p.lead + 0.2 + p.T + 0.25 ? 1 - jerk((s - p.lead - p.T - 0.45) / 0.5) : 1);
    return [from[0] - Math.cos(p.a) * p.D * k, from[1] + Math.sin(p.a) * p.D * k];
  };
  const pose = (t) => { const [x, y] = plan ? xy(t - plan.t0, plan) : [0.4, -0.8]; return hand === 'L' ? hands(-x, y, 0.35, -0.75) : hands(-0.35, -0.75, x, y); };
  const act = (G, i, t) => {
    if ((!plan || t > plan.t0 + plan.lead + 1.3) && G.left > 4 && t > 0.3) {
      const lead = 1.5 + R() * 0.5, deg = 66 + R() * 10, T = 0.24 + R() * 0.06, speed = needed(deg, G.wind() * (i ? -1 : 1), ringY(G.t + lead + 1.6)) * (1 + (R() - 0.5) * 0.08) * size;
      plan = { t0: t, lead, T, a: (deg * Math.PI) / 180, D: (speed * T) / 1.875, deg, speed, out: null }; made.push(plan);
    }
    return pose(t);
  };
  // what the hand really did as it let go: fastest speed (SW/s) and the angle it had there
  act.truth = (p) => { let best = 0, deg = 0, at = 0; for (let s = p.lead + 0.2; s < p.lead + 0.2 + p.T; s += 0.002) { const a = xy(s - 0.002, p), b = xy(s + 0.002, p), vx = (b[0] - a[0]) / 0.004, vy = (b[1] - a[1]) / 0.004, v = Math.hypot(vx, vy); if (v > best) { best = v; deg = (Math.atan2(vy, Math.abs(vx)) * 180) / Math.PI; at = p.t0 + s; } } return { speed: best, deg, at }; };
  act.made = made; return act;
};
const session = (acts, fps, room = {}, seed = 3) => {
  const throws = [], got = [], lag = room.lag ?? 0.07;
  const q = people(con, acts, { solo: acts.length === 1, seed, room: { ...room, fps, fine: true }, watch: (G, t) => { for (const f of G.flights) if (!f.seen) { f.seen = true; if (!G.solo || f.who === 0) got.push({ f, at: t - (G.t - f.t0) }); } } });
  acts.forEach((a, i) => a.made.forEach((p) => { if (p.t0 + p.lead + 1 > q.t) return; const real = a.truth(p), hit = got.find((g) => g.f.who === i && !g.used && Math.abs(g.at + lag - real.at) < 0.3); if (hit) hit.used = true; throws.push({ real, hit }); }));
  const counted = throws.filter((x) => x.hit);
  return { q, throws, counted: counted.length / throws.length, extra: got.filter((g) => !g.used).length,
    speed: counted.map((x) => Math.abs(x.hit.f.speed - x.real.speed) / x.real.speed), deg: counted.map((x) => Math.abs(x.hit.f.deg - x.real.deg)), when: counted.map((x) => Math.abs(x.hit.at + lag - x.real.at)) };
};
for (const fps of [60, 30, 15]) {
  const all = [1, 2, 3].map((s) => session([thrower({ seed: s })], fps, {}, s)), join = (k) => all.flatMap((a) => a[k]), n = all.reduce((a, b) => a + b.throws.length, 0), counted = all.reduce((a, b) => a + b.counted * b.throws.length, 0) / n, pts = all.map((a) => a.q.G.p[0].pts);
  say(`${fps} fps: ${(100 * counted).toFixed(0)}% of ${n} throws count, ${all.reduce((a, b) => a + b.extra, 0)} throws nobody meant; speed off by ${(100 * part(join('speed'), 0.5)).toFixed(0)}% (90% under ${(100 * part(join('speed'), 0.9)).toFixed(0)}%), angle by ${part(join('deg'), 0.5).toFixed(1)}° (${part(join('deg'), 0.9).toFixed(1)}°), moment by ${(1000 * part(join('when'), 0.5)).toFixed(0)} ms (${(1000 * part(join('when'), 0.9)).toFixed(0)}); points ${pts}`);
  assert.ok(counted >= (fps === 15 ? 0.7 : 0.9), `${fps} fps: ${counted}`); assert.ok(all.reduce((a, b) => a + b.extra, 0) <= n * 0.1, 'the whirl and the wind-up throw nothing');
  assert.ok(part(join('speed'), 0.5) < 0.12 && part(join('deg'), 0.5) < 4, `${fps} fps`); assert.ok(avg(pts) >= 10, `${fps} fps: a good arm scores (${pts})`);
}
const both = (fps) => { const a = session([thrower({ seed: 4 }), thrower({ seed: 5, hand: 'L' })], fps); return a; };
for (const fps of [60, 30, 15]) { const a = both(fps); say(`two, ${fps} fps (one left-handed): ${(100 * a.counted).toFixed(0)}% count, points ${a.q.G.p.map((c) => c.pts)}`); assert.ok(a.counted >= 0.65 && a.q.G.p.every((c) => c.thrown >= 10 && c.pts >= 3), `${fps}: ${a.counted} ${a.q.G.p.map((c) => [c.thrown, c.pts])}`); }
for (const [name, room] of Object.entries({ seated: ROOMS.seated, far: ROOMS.far, child: ROOMS.child, noisy: ROOMS.noisy })) { const a = session([thrower({ seed: 2 })], 30, room); say(`${name}: ${(100 * a.counted).toFixed(0)}% count, ${a.q.G.p[0].pts} points, speed ${(100 * part(a.speed, 0.5)).toFixed(0)}%, angle ${part(a.deg, 0.5).toFixed(1)}°`); assert.ok(a.counted >= 0.7, `${name}: ${a.counted}`); }
// a small gentle swing still throws, shorter
const small = session([thrower({ seed: 6, size: 0.65 })], 30); say(`small swings: ${(100 * small.counted).toFixed(0)}% count, mean hand speed ${avg(small.q.log.filter((e) => e.k === 'throw' && e.who === 0).map((e) => e.f.speed)).toFixed(1)} SW/s`); assert.ok(small.counted >= 0.8, `small swings count (${small.counted})`);
// standing still, scratching a nose, or whirling and never letting go: nothing
const nose = () => (G, i, t) => stance({ R: t % 6 < 2 ? [0.1, 0.55, 0.3] : undefined }), only = () => (G, i, t) => { const a = t * 1.6 * 2 * Math.PI; return hands(-0.35, -0.75, 1 + 0.14 * Math.sin(a), -0.45 + 0.45 * Math.cos(a)); };
for (const fps of [30, 15]) { const still = people(con, [() => wait()], { solo: true, room: { fps, fine: true } }); assert.equal(still.G.p[0].thrown, 0); const n = people(con, [nose()], { solo: true, room: { fps, fine: true } }); assert.ok(n.G.p[0].pts === 0, `scratching: ${n.G.p[0].pts} points, ${n.G.p[0].thrown} thrown`); const o = people(con, [only()], { solo: true, room: { fps, fine: true } }); say(`${fps} fps: whirling a whole minute without letting go threw ${o.G.p[0].thrown}`); assert.ok(o.G.p[0].thrown <= 1, `the whirl alone: ${o.G.p[0].thrown}`); }
console.log('con: ok');
