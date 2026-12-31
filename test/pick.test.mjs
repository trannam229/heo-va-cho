// node test/pick.test.mjs [-v]
import * as pick from '../js/party/pick.js';
import { aimAt } from '../js/party/vot.js';
import { strokeOf } from '../js/moves.js';
import { basics, play, bot, seeded, idle, DT, assert } from './party.mjs';
import { rig, common, bots, keyboard, cameras } from './vot.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), R = pick.RULE;
say('basics', basics('pick', pick));
common('pick', pick);

// the serve goes from below: a blow from overhead is only told off, the upward one goes beyond the kitchen
{ const q = rig(pick); q.until((G) => G.wait > 0.6); q.send(0, strokeOf({ dy: -0.9, from: { x: 1, y: 0.8 }, speed: 18 })); assert.deepEqual([q.G.phase, q.of('under').length, q.of('fault').length], ['serve', 1, 0]); q.send(0, strokeOf({ dy: 0.8, from: { x: 1, y: -1 }, speed: 14 })); assert.equal(q.G.phase, 'rally'); const h = q.of('hit')[0], b = q.G.ball.f.bounces[0]; assert.ok(h.y < 1.1, 'below the hip'); assert.ok(-b.z > R.kitchen && -b.z < R.half, `past the kitchen: ${b.z.toFixed(1)}`); }
// a slow swing may only be the wind-up: the serve waits for the faster one that follows
{ const q = rig(pick); q.until((G) => G.wait > 0.6); q.send(0, strokeOf({ dy: 0.3, dx: 1, speed: 5, from: { x: 0.3, y: -0.6 } })); assert.equal(q.G.phase, 'serve'); q.send(0, strokeOf({ dy: 0.5, dx: -1, speed: 18, from: { x: 1.2, y: -0.6 } })); assert.equal(q.G.phase, 'rally'); assert.ok(q.of('hit')[0].speed > 3); }
// the ball has holes: it slows quickly and bounces low
{ const f = aimAt([0, 1, 6], 0, -5, 0.9, 0, R), sp = (i) => Math.hypot(...[0, 1, 2].map((k) => f.at[(i + 1) * 3 + k] - f.at[i * 3 + k])) * 120; assert.ok(sp(90) < sp(0) * 0.7, `from ${sp(0).toFixed(1)} to ${sp(90).toFixed(1)} m/s`); }
// two bounces: the return and the third shot are played off the ground; nobody volleys from the kitchen
{ let volleys = 0, dinks = 0; for (let seed = 1; seed <= 20; seed++) play(pick, { seed, who: [bot(pick, 0.9, seed), bot(pick, 0.9, seed + 50)], watch: (G) => { const P = G.plan; if (!P) return; if (P.volley) { volleys++; assert.ok(G.rally >= 3, `a volley as shot ${G.rally + 1}`); assert.ok(Math.abs(G.p[P.j].to.z) >= R.kitchen, `volley from ${G.p[P.j].to.z.toFixed(2)} m`); } } }).log.forEach((e) => e.k === 'hit' && e.name === 'dink' && dinks++); say('volleys seen', volleys, 'dinks', dinks); assert.ok(volleys > 0 && dinks > 20); }
// at the net the soft hand beats the hard one: a low ball at the kitchen line, dinked or driven
{ const tryit = (speed) => { let faults = 0, n = 40, lands = []; for (let seed = 1; seed <= n; seed++) { const q = rig(pick, { seed }), G = q.G; G.phase = 'rally'; G.rally = 4; G.p[1].x = 0; G.p[1].z = -2.6; G.launch(0, aimAt([0, 0.9, 2.9], 0.3, -1.6, 0.9, 0, R), G.t, { power: 0.1, spin: 0, err: 0, name: 'dink', at: { x: 0, y: 0.9, z: 2.9 } }); G.take(); assert.ok(G.plan && G.plan.y < R.net - R.lowUnder + 0.1); q.swing(0, { speed }); q.until(() => q.of('hit').length || q.of('point').length, 4); const f = G.ball.f; if (f.net || !G.good(f, 1, false)) faults++; else lands.push(Math.abs(f.bounces[0].z)); } return { faults: faults / n, deep: lands.reduce((a, b) => a + b, 0) / (lands.length || 1) }; };
  const soft = tryit(5.5), softer = tryit(4.9), hard = tryit(24); say('dink', soft, 'drive', hard); assert.ok(soft.faults < 0.05 && hard.faults > soft.faults + 0.12, `faults: dink ${soft.faults}, drive ${hard.faults}`); assert.ok(soft.deep < R.kitchen && softer.deep < soft.deep, `a soft hand is a short ball, a softer one shorter: ${softer.deep.toFixed(2)} < ${soft.deep.toFixed(2)}`); }

say('bots', bots('pick', pick));
say('keys', keyboard(pick));
cameras('pick', pick, say);
// a ball that flies out may be let go near the net: it is called out, not missed
{ let outs = 0; for (let seed = 1; seed <= 25; seed++) { const G = new pick.Game({ solo: false, rand: seeded(seed) }), b = [bot(pick, 0.5, seed), bot(pick, 0.5, seed + 99)]; let left = null; for (let t = 0; !G.over && t < 200; t += DT) { const P = G.plan, B = G.ball, skip = P && B && G.phase === 'rally' && !B.serve && !B.f.net && !G.good(B.f, B.by, false) ? P.j : -1; if (skip >= 0) left = B; G.update(DT, [0, 1].map((i) => { const q = { ...idle(), ...b[i](G, i, DT) }; return i === skip ? { ...q, ev: [] } : q; })); for (const e of G.take()) if (e.k === 'point') { if (left && G.ball === left) { outs++; assert.equal(e.why, 'out'); assert.equal(e.who, 1 - left.by); } left = null; } } } assert.ok(outs > 2, `${outs} balls let go`); }
console.log('pick: ok');
