// node test/tennis.test.mjs [-v]
import * as tennis from '../js/party/tennis.js';
import { strokeOf } from '../js/moves.js';
import { basics, assert } from './party.mjs';
import { rig, common, bots, keyboard, cameras } from './vot.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), R = tennis.RULE;
say('basics', basics('tennis', tennis));
common('tennis', tennis);

// the serve: a hand up tosses, the other hits from above; no blow and it is tossed again; two faults give the point away
{ const q = rig(tennis); q.serve(); const h = q.of('hit')[0]; assert.ok(h.serve && h.name === 'serve' && h.y > 1.9, 'struck overhead'); const b = q.G.ball.f.bounces[0]; assert.ok(b.z < 0 && -b.z <= R.box, `into the service box: ${b.z.toFixed(1)}`); }
{ const q = rig(tennis); q.until((G) => G.wait > 0.6); q.send(0, strokeOf({ hand: 'R', toss: true, dy: 1 })); assert.equal(q.G.p[0].hand, 'R'); q.until(() => q.of('retoss').length, 4); assert.equal(q.of('fault').length, 0); }
{ const q = rig(tennis); q.until((G) => G.wait > 0.6); q.send(0, strokeOf({ hand: 'L', dy: 1, dx: 0, from: { x: -0.6, y: -0.6 } })); assert.ok(q.G.toss && q.G.p[0].hand === 'R', 'the hand that goes up tosses, the other holds the racket'); }
{ const q = rig(tennis); for (let k = 0; k < 2; k++) { q.until((G) => G.phase === 'serve' && G.wait > 0.6); q.send(0, strokeOf({ toss: true, dy: 1 })); q.until((G) => G.t >= G.toss.from); q.until((G) => G.toss.t - G.t < 0.4); q.send(0, strokeOf({ dy: -1, speed: 30 })); q.until((G) => G.phase !== 'rally', 5); } const p = q.of('point')[0]; assert.deepEqual([q.of('fault').length, p?.who, p?.why], [2, 1, 'double'], 'two bad serves'); }
// 15, 30, 40; at forty all the next point wins
{ assert.deepEqual([0, 1, 2, 3, 4].map(R.show), ['0', '15', '30', '40', 'Game']); const q = rig(tennis); q.G.p[0].points = q.G.p[1].points = 3; q.G.point(1, 'miss'); assert.ok(q.G.decided()); assert.equal(q.G.score(), '40 : Game'); }

say('bots', bots('tennis', tennis));
say('keys', keyboard(tennis));
cameras('tennis', tennis, say);
console.log('tennis: ok');
