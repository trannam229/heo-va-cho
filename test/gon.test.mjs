// Bắt luân lưu: node test/gon.test.mjs (-v prints the numbers)
import { RULE, REST, Game, Bot, keys, shot, glove, verdict, stretch } from '../js/party/gon.js';
import * as gon from '../js/party/gon.js';
import { fineOf } from '../js/moves.js';
import { SKILL } from '../js/party/list.js';
import { seeded, idle, play, bot, typist, people, basics, assert } from './party.mjs';
import { Room, ROOMS, reach, dive, stance, keeperReady } from './acts.mjs';

const V = process.argv.includes('-v'), say = (...a) => V && console.log(...a), avg = (l) => l.reduce((a, b) => a + b, 0) / l.length, part = (l, q) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * q)];
say('basics', basics('gon', gon));

/* ---------- the pieces ---------- */
for (const [x, y, T, o] of [[1.9, 2.0, 0.5, {}], [-2, 0.2, 1.1, { curl: 4 }], [0.3, 1.2, 0.7, { knuckle: 5, phase: 2 }]]) { const p = shot(x, y, T, o).at(T); assert.ok(Math.hypot(p[0] - x, p[1] - y, p[2]) < 0.02, `the ball crosses the line where it was aimed (${p.map((v) => v.toFixed(3))})`); }
const bent = shot(1, 1, 0.8, { curl: 5 }); assert.ok(Math.abs(bent.at(0.4)[0] - 0.5) > 0.2, 'a curling ball does not fly straight');
assert.equal(verdict([0, 1], [0.3, 1], 0.15, 1), 3, 'two hands around it: held');
assert.equal(verdict([0, 1], [1.5, 1], 0.1, 1), 2, 'one hand: pushed away');
assert.equal(verdict([0, 1], [1.5, 1], -(RULE.glove + RULE.ball + RULE.tip - 0.01), 1), 1, 'fingertips');
assert.equal(verdict([0, 1], [1.5, 1], -(RULE.glove + RULE.ball + RULE.tip + 0.01), 1), 0, 'past them');
assert.equal(verdict([-0.3, 1], [0.35, 1], 0, 1), 2, 'hands held wide do not hold a ball');
assert.equal(verdict([0, 1], [0, 1], -(RULE.glove + RULE.ball + RULE.tip + 0.05), 1, 1), 1, 'help makes the gloves bigger');
assert.ok(stretch(-1) === 0 && stretch(RULE.dive.rise) === 1 && stretch(RULE.dive.end) === 0);
assert.ok(glove(1.2, 0.5, 1.3, 0, 1)[0] > 1.9, 'a dive reaches the corner');
assert.ok(glove(2, 0.5, 0, 0, 0)[0] < 1.3, 'and standing does not');

/* ---------- the rules, with hands put exactly where the test wants them ---------- */
// hands(G) => [lx, ly, rx, ry, body, crouch] in shoulder widths, for player 0
const at = (mx, my, x, y, more = 0) => [(x / RULE.k) - 0.15 + mx, (y - RULE.y) / RULE.k + my, x / RULE.k + 0.15, (y - RULE.y) / RULE.k, more];
const input = ([lx, ly, rx, ry, body = 0, crouch = 0]) => ({ ...idle(), live: true, lag: 0, crouch, fine: fineOf({ L: { x: lx, y: ly }, R: { x: rx, y: ry }, x: body }) });
const rig = (hands, { seed = 3, aid } = {}) => { const G = new Game({ rand: seeded(seed), aid }), log = []; while (!G.over && G.t < 120) { G.update(1 / 60, [input(hands(G)), idle()]); log.push(...G.take()); } return { G, log, mine: log.filter((e) => (e.k === 'save' || e.k === 'goal') && e.who === 0) }; };
const down = [REST.L[0], REST.L[1], REST.R[0], REST.R[1]], next = (G) => G.balls.find((b) => !b.done);
const hanging = rig(() => down); assert.equal(hanging.G.p[0].pts, 0, 'hands that hang there save nothing'); assert.equal(hanging.mine.length, RULE.shots);
assert.ok(RULE.shots === 16 && hanging.G.plan.flat().length === 16 && hanging.G.plan.some((s) => s.length === 2), 'sixteen shots, some in pairs');
assert.equal(hanging.G.p[1].pts, 0); assert.ok(hanging.G.result().value === 0);
const on = (b) => { const d = Math.abs(b.x) > 1.2 ? Math.sign(b.x) : 0, x = b.x - d * RULE.dive.reach - d * 0.6 * RULE.k, y = b.y - (d ? 0.12 : 0); return at(0, 0, x, y, d * 0.9); };
// there before the ball and gone at once after it: judged by where they were at the line
const exact = rig((G) => { const b = next(G); return b && G.t > b.tk && G.t < b.at + 0.02 ? on(b) : down; });
assert.ok(exact.mine.filter((e) => e.how === 3).length >= 14, `held ${exact.mine.filter((e) => e.how === 3).length}`); assert.ok(exact.mine.every((e) => e.how > 0));
assert.equal(exact.G.p[0].pts, exact.mine.reduce((a, e) => a + RULE.pts[e.how] * e.ball.mult, 0)); assert.equal(exact.mine.at(-1).ball.mult, 2, 'the last one counts double');
// too late: the hands arrive just after the ball has crossed
const late = rig((G) => { const b = next(G); return b && G.t > b.at + 0.05 ? on(b) : down; }); assert.equal(late.G.p[0].pts, 0, 'after the ball is in, nothing saves it');
// judged only once the camera's late pictures are in
const g = new Game({ rand: seeded(1) }); let first; while (g.t < 20 && !first) { g.update(1 / 60, [idle(), idle()]); first = g.take().find((e) => e.k === 'goal' || e.k === 'save'); } assert.ok(Math.abs(g.t - first.ball.at - RULE.late) < 0.02);
// both get the same shots, whatever they do
assert.deepEqual(hanging.mine.map((e) => [e.x, e.y]), exact.mine.map((e) => [e.x, e.y])); assert.deepEqual(new Game({ rand: seeded(9) }).plan, new Game({ rand: seeded(9) }).plan);
assert.ok(hanging.G.plan[0][0].T > 1 && hanging.G.plan.at(-1)[0].T <= 0.51, 'from 1.1 s down to half a second');
assert.ok(hanging.G.plan.flat().some((s) => s.kind === 'f') && hanging.G.plan.flat().some((s) => s.curl) , 'feints and curlers');
// a dive too early the wrong way leaves the other corner open
const wrong = rig((G) => { const b = next(G); if (!b) return down; if (G.t > b.tk - 0.3 && G.t < b.at) { const s = -Math.sign(b.x || 1); return at(0, 0, s * 0.9, b.y, s * 0.9); } return down; });
assert.ok(wrong.G.p[0].dives >= 10 && wrong.G.p[0].pts <= 3, `diving the wrong way: ${wrong.G.p[0].pts}`);
// the shooter is more honest at the easy level
const lies = (level) => { let n = 0, all = 0; for (let s = 1; s <= 30; s++) { const G = new Game({ solo: true, rand: seeded(s) }); G.level = level; while (G.q < G.plan.length) { G.balls.length = 0; G.runUp(); for (const b of G.balls) { all++; if (b.side !== Math.sign(b.x || 1)) n++; } } } return n / all; };
assert.ok(lies(0.15) < 0.08 && lies(1.2) > 0.3, `lies ${lies(0.15).toFixed(2)} ${lies(1.2).toFixed(2)}`);
assert.equal(new Game({ rand: seeded(1) }).hud().mid, '0/16');

/* ---------- keys ---------- */
const arrows = (react) => (G, i) => { const b = G.balls.find((q) => !q.done && G.t > q.tk + react && G.t < q.at + 0.05); if (!b) return ''; const side = Math.abs(b.x) > 1.3 || (Math.abs(b.x) > 0.4 && G.t > b.at - 0.2); // far: held, so it dives. Nearer: tapped as the ball arrives
    return (side ? (b.x < 0 ? 'l' : 'r') : '') + (b.y > 1.45 ? 'u' : b.y < 0.7 ? 'd' : '') || (b.y > 1 ? 'u' : ''); };
const typed = [1, 2, 3, 4, 5, 6].map((seed) => play(gon, { solo: true, seed, who: [typist(gon, arrows(0.1)), bot(gon, 0.6, seed)] }));
say('keys: points', typed.map((q) => q.G.p[0].pts), 'dives', typed.map((q) => q.G.p[0].dives));
assert.ok(avg(typed.map((q) => q.G.p[0].pts)) > 14 && typed.every((q) => q.G.p[0].dives >= 2), 'arrows alone make a keeper');
for (const [K, check] of [[{ l: 1 }, (m) => m.hx < -1.5], [{ r: 1 }, (m) => m.hx > 1.5], [{ u: 1 }, (m) => m.hy > 1.3], [{ d: 1 }, (m) => m.crouch > 0.7]]) { const mem = {}; let m; for (let i = 0; i < 30; i++) m = keys(K, 1 / 60, mem); assert.ok(check(m), JSON.stringify(K)); }

/* ---------- the computer ---------- */
const match = (a, b, n = 16) => { const q = Array.from({ length: n }, (_, s) => play(gon, { solo: true, seed: s + 1, who: [bot(gon, a, s * 3 + 1), bot(gon, b, s * 5 + 2)] })); return { won: q.filter((x) => x.r.winner === 1).length / n, pts: avg(q.map((x) => x.G.p[1].pts)) }; };
const rows = SKILL.map((s) => match(0.6, s)); say('computer against a 0.6 player', SKILL.map((s, i) => `${s}: wins ${rows[i].won}, ${rows[i].pts.toFixed(1)} pts`));
assert.ok(rows[0].pts < rows[1].pts && rows[1].pts < rows[2].pts && rows[2].pts < rows[3].pts, 'each level keeps more out');
assert.ok(rows[3].won >= 0.75 && rows[0].won <= 0.1);

/* ---------- people in front of a camera ---------- */
// a keeper who sees the kick, needs a moment, then reaches, or dives for a far corner
const keeper = (react = 0.24, size = 1) => {
  let plan = null; const seen = new Set();
  const pose = (t) => { if (!plan || t < plan.t0 || t > plan.until) return stance(keeperReady); const { b } = plan, s = t - plan.t0; if (Math.abs(b.x) > 1.2) return dive(s, Math.sign(b.x), { y: Math.max(-1, Math.min(1.1, (b.y - RULE.y - 0.12) / RULE.k)), dur: 0.3 }); return reach(s, b.x / 0.69, Math.max(-1.2, Math.min(1.3, (b.y - RULE.y) / RULE.k)) * size, { dur: 0.22 }); };
  const act = (G, i, t) => { const b = G.balls.find((q) => q.kicked && !q.done && !seen.has(q.n)); if (b) { seen.add(b.n); plan = { b, t0: t + react, until: b.at - G.t + t + 0.15 }; } return pose(t); };
  act.pose = pose; return act;
};
// how far the glove the game judged with is from where the true hand was as the ball crossed
const measure = (fps, seed, room = {}) => {
  const lag = room.lag ?? 0.07, act = keeper(), ideal = new Room({ cam: room.cam, body: room.body, fps: 120, lag: 0, jitter: 0, fine: true, seed }), truth = [], out = []; let done = 0;
  people(gon, [act], { solo: true, seed, room: { ...room, fps, fine: true }, watch: (G, t) => { while (done < t + 1e-9) { done += 1 / 120; ideal.run(1 / 120, () => act.pose(done), (_, q) => truth.push({ t: done, L: q[0].fine.at('L', 0), R: q[0].fine.at('R', 0), x: q[0].fine.x, crouch: q[0].crouch ?? 0 })); }
    for (const b of G.balls) if (b.done && !b.counted) { b.counted = true; const r = b.res[0], s = truth.find((q) => q.t >= b.at + lag); if (Math.abs(b.x) > 0.3 && b.n > 0) for (const h of ['L', 'R']) { const p = glove(s[h].x, s[h].y, s.x, s.crouch, r.dive); out.push({ e: Math.hypot(p[0] - r[h][0], p[1] - r[h][1]) }); } } } });
  return out;
};
for (const fps of [60, 30, 15]) {
  const all = [1, 2, 3].flatMap((s) => measure(fps, s)), e = all.map((q) => q.e);
  say(`${fps} fps: glove against true hand as the ball arrives: median ${(100 * part(e, 0.5)).toFixed(1)} cm, 90% under ${(100 * part(e, 0.9)).toFixed(1)} cm (${e.length} hands)`);
  assert.ok(part(e, 0.5) < 0.05 && part(e, 0.9) < 0.1, `${fps} fps: ${part(e, 0.5)} ${part(e, 0.9)}`);
}
const saves = (q) => q.G.p[0].held + q.G.p[0].pushed + q.G.p[0].tipped;
for (const [name, room] of Object.entries({ '60': { fps: 60 }, '30': { fps: 30 }, '15': { fps: 15 }, seated: ROOMS.seated, far: ROOMS.far, child: ROOMS.child, noisy: { ...ROOMS.noisy, fps: 30 } })) {
  const q = people(gon, [keeper()], { solo: true, seed: 2, room: { ...room, fine: true } }), b = q.G.p[0];
  say(`alone, ${name}: saved ${saves(q)} of 16 (held ${b.held}, pushed ${b.pushed}, tipped ${b.tipped}), dives ${b.dives}, ${b.pts} points`);
  assert.ok(saves(q) >= 10, `${name}: a person keeps most of them out (${saves(q)})`); assert.ok(b.dives >= 3, `${name}: and dives for the corners`);
}
for (const fps of [60, 30, 15]) {
  const q = people(gon, [keeper(0.22), keeper(0.3)], { seed: 4, room: { fps, fine: true } });
  say(`two, ${fps} fps: saved ${q.G.p.map((c) => c.held + c.pushed + c.tipped)}, points ${q.G.p.map((c) => c.pts)}`);
  assert.ok(q.G.p.every((c) => c.held + c.pushed + c.tipped >= 9), 'both can play side by side');
}
// somebody who stands and watches, or scratches their nose, saves nothing to speak of
const nose = () => (G, i, t) => stance({ R: t % 6 < 2 ? [0.1, 0.55, 0.3] : undefined });
const idler = people(gon, [nose()], { solo: true, room: { fps: 30, fine: true } }); assert.ok(idler.G.p[0].pts <= 3 && idler.r.value < 1500, `doing nothing: ${idler.G.p[0].pts}`);
// whatever the gloves touch is heard the moment the ball is there, not when it has been judged; and nearly always it was a save
{ const q = play(gon, { who: [bot(gon, 0.9, 1), bot(gon, 0.9, 2)] }), felt = q.n('touch'), saves = q.log.filter((e) => e.k === 'save' && e.how > 1).length; assert.ok(felt > 8 && Math.abs(felt - saves) <= 3, `${felt} touches, ${saves} saves`); }
console.log('gon: ok');
