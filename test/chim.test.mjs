// node test/chim.test.mjs [-v]
import * as chim from '../js/party/chim.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, typist, seeded, idle, assert, DT } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE, THINGS, Game, deal } = chim, eq = assert.equal;
say('basics', basics('chim', chim));

// the deck: 400 rounds
let finale = 0;
for (let s = 1; s <= 400; s++) {
  const d = deal(seeded(s)), f = d.map((k) => (THINGS[k].yes ? 1 : 0)), share = f.reduce((a, b) => a + b) / d.length; eq(d.length, RULE.cards); assert.ok(d.every((k) => THINGS[k])); assert.ok(share >= 0.55 && share <= 0.6, `${share} can fly`); assert.ok(!/(.)\1\1\1/.test(f.join('')), 'never four alike in a row');
  eq(d[0], 'co', 'starts with a bird'); eq(d[f.indexOf(0)], 'trau', 'the first one that cannot is an honest buffalo'); assert.ok(f.indexOf(0) < RULE.free, 'and it is free'); for (const k of ['canh', 'bong', 'ga', 'vali']) { eq(d.filter((x) => x === k).length, 1, `${k} once`); assert.ok(d.indexOf(k) >= RULE.trick && RULE.trick > RULE.cards / 3, 'jokes after the first third'); }
  assert.ok(new Set(f.slice(-RULE.double)).size === 2, 'the last cards are not all alike'); eq(f.at(-1), 1, 'the round ends in a race'); finale += d.at(-1) === 'canh'; d.forEach((k, i) => assert.ok(!d.slice(Math.max(0, i - 3), i).includes(k), `${k} comes back too soon`));
}
assert.ok(finale > 100 && finale < 180, `the last card is now and then the buffalo, so it cannot be answered blindly: ${finale} of 400`);

// rules, by the exact moment. plan: [card, player, seconds after the leap (or after the wings), how late the camera is, kind of move]
const Y = 'co', N = 'ot', fill = (o) => Array.from({ length: RULE.cards }, (_, i) => o[i] ?? (i % 2 ? N : Y));
function round(deck, plan, stop = 99, o) {
  const G = new Game({ rand: seeded(3), ...o }); G.deck = fill(deck); const log = [], todo = plan.map(([n, who, rt, lag = 0, k = 'raise', wings = false]) => ({ n, who, rt, lag, k, wings }));
  while (!G.over && G.n <= stop) { const inputs = [idle(), idle()], t = G.t + DT, c = G.card; for (const p of todo) { if (p.done || !c || c.n !== p.n || (p.wings && !c.wings)) continue; const at = (p.wings ? c.wings : c.at) + p.rt; if (t >= at + p.lag) { p.done = true; inputs[p.who].ev.push({ k: p.k, age: t - at }); } } G.update(DT, inputs); for (const e of G.take()) log.push({ ...e, t: G.t }); }
  return { G, log, n: (k) => log.filter((e) => e.k === k).length, score: G.score.join(':') };
}
{ const q = round({}, [[0, 0, 0.5], [0, 1, 0.584]], 1); eq(q.score, '2:2', '84 ms apart is a tie'); eq(q.log.find((e) => e.k === 'fast').who, null); }
{ const q = round({}, [[0, 0, 0.5], [0, 1, 0.587]], 1); eq(q.score, '2:1', '87 ms apart is not'); eq(q.log.find((e) => e.k === 'fast').who, 0); }
{ const q = round({}, [[0, 0, 0.5, 0.35], [0, 1, 0.65]], 1); eq(q.score, '2:1', 'the slower camera belongs to the faster hands'); assert.ok(q.log.find((e) => e.k === 'right').t < q.log.find((e) => e.k === 'fast').t, 'but the first to be seen still flies at once'); }
{ const q = round({}, [[0, 0, 0.5]], 1); eq(q.score, '2:0', 'alone is faster than nobody'); }
{ const q = round({}, [[0, 0, 0.14], [0, 1, 0.16]], 1); eq(q.score, '0:2', 'a guess before anything can be seen does not count'); eq(q.n('early'), 1); eq(q.n('wrong'), 0); }
{ const q = round({}, [[0, 0, RULE.win[0] - 0.01, 0.3], [0, 1, RULE.win[0] + 0.01]], 1); eq(q.score, '2:0', 'the window closes by the moment of the move, however late the news'); }
{ const q = round({}, [[1, 0, 0.5], [2, 0, 0.5], [3, 0, 0.5], [5, 0, 0.5], [7, 0, 0.5], [7, 1, 0.5]], 9); const w = q.log.filter((e) => e.k === 'wrong'); assert.deepEqual(w.map((e) => [e.who, e.lost, e.free]), [[0, 0, true], [0, 1, false], [0, 1, false], [0, 0, false], [1, 0, false]], 'the first three are free, then one each, never below nothing'); eq(q.score, '0:0'); eq(q.n('gift'), 0, 'whoever never raised a hand gets no presents'); }
{ const q = round({}, [[0, 1, 0.5], [2, 0, 0.5], [3, 0, 0.5]], 4); eq(q.score, '1:3', 'a lost feather blows over to the one who kept still'); eq(q.n('gift'), 1); }
{ const q = round({}, [[2, 0, 0.5], [2, 1, 0.5], [3, 0, 0.5], [3, 1, 0.7]], 4); eq(q.score, '1:1', 'both fell: nobody gets anything'); eq(q.n('gift'), 0); }
{ const q = round({}, [[0, 0, 0.5, 0, 'one'], [1, 0, 0.5, 0, 'one'], [3, 0, 0.5, 0, 'one']], 4); eq(q.score, '0:0', 'one hand is only a bluff'); eq(q.n('one'), 3); eq(q.n('wrong') + q.n('right'), 0); }
{ const q = round({}, [[0, 0, 0.5], [0, 0, 1.2], [3, 1, 0.4], [3, 1, 1]], 4); eq(q.n('right'), 1, 'one answer a card'); eq(q.n('wrong'), 1); }
// far behind, a right answer in time takes the race point; between two people only, and the results still know who was quicker
{ const far = [[0, 0, 0.5], [2, 0, 0.5], [4, 0, 0.5], [4, 1, 0.8]], q = round({}, far, 5); eq(q.score, '5:2', 'four behind: the race point goes to the slower one'); assert.deepEqual(q.G.first, [3, 0]); const e = q.log.filter((e) => e.k === 'fast').at(-1); assert.deepEqual([e.who, e.given], [1, true]); eq(round({}, far, 5, { solo: true }).score, '6:1', 'the computer neither gets nor gives'); }
{ const q = round({}, [[0, 0, 0.5], [2, 0, 0.5], [2, 1, 0.8]], 3); eq(q.score, '4:1', 'two behind is a race like any other'); eq(round({}, [[0, 0, 0.5], [2, 0, 0.5], [4, 0, 0.5]], 5).score, '6:0', 'nothing for who does not answer'); }
{ const q = round({}, [[0, 1, 0.5], [2, 1, 0.5]], 99, { solo: true }); eq(q.score, '0:4'); eq(q.G.result().stats[0][0], 0, 'alone, the postcard shows the feathers of the player and not of the computer'); }
// with help: a head start in the race (all of it at aid 1), more time, and a raise that stays half way up counts. The host gives aid only between two people
{ const race = (late, aid, o = {}) => { const q = round({}, [[0, 0, 0.5], [0, 1, 0.5 + late]], 1, { aid: [0, aid], ...o }), e = q.log.find((e) => e.k === 'fast'); return `${q.score} ${e.who} ${!!e.given} ${q.G.first}`; };
  eq(race(0.95, 0), '2:1 0 false 1,0'); eq(race(0.95, 1), '1:2 1 true 1,0', 'a second slower is still first, and the results know who was quicker'); eq(race(1.05, 1), '2:1 0 false 1,0', 'more than that is not'); eq(race(0.45, 0.5), '1:2 1 true 1,0'); eq(race(0.55, 0.5), '2:1 0 false 1,0', 'half the help, half the time');
  eq(round({}, [[0, 1, 0.5], [2, 1, 0.5], [2, 0, 0.4]], 3, { aid: [0, 1] }).score, '2:3', 'who is ahead races like anybody else');
  const names = (aid) => play(chim, { seed: 3, aid, who: [1, 2].map((s) => bot(chim, 0.6, s)) }).r.rows.map((r) => r[0]); assert.ok(names([0, 0]).includes('Điểm')); assert.ok(!names([0, 1]).includes('Điểm'), 'points for speed would often be higher for the one who lost');
  const [w] = RULE.win, slow = (rt, aid) => round({}, [[0, 1, rt]], 1, { aid }).score; eq(slow(w + 0.1, [0, 0]), '0:0'); for (const aid of [[0, 1], [1, 0]]) { eq(slow(w + RULE.more - 0.02, aid), '0:2', 'more time for both'); eq(slow(w + RULE.more + 0.02, aid), '0:0'); }
  const half = (y, aid, kind = 'co') => { const G = new Game({ rand: seeded(1), aid: [aid, 0] }); G.n = 5; G.deck[5] = kind; let t = 0; while (!G.card || t < 0.6) { const up = G.card && (t += DT) > 0.2; G.update(DT, [{ ...idle(), hand: { L: { x: -0.4, y: up ? y : -0.8 }, R: { x: 0.4, y: up ? y : -0.8 } } }, idle()]); } return [G.right[0], G.wrong[0], G.cue(0)?.word]; };
  assert.deepEqual(half(-0.2, 0), [0, 0, 'Chưa đủ cao!']); assert.deepEqual(half(-0.2, 1), [1, 0, undefined], 'half way up is enough'); assert.deepEqual(half(-0.2, 0.5), [0, 0, 'Chưa đủ cao!']); assert.deepEqual(half(0.1, 0.5), [1, 0, undefined]); assert.deepEqual(half(-0.3, 1), [0, 0, undefined], 'hands in front of the chest are down'); assert.deepEqual(half(-0.2, 1, 'ot'), [0, 1, undefined], 'and it counts for the wrong things too'); }
// the buffalo: nothing at first, then it grows wings
{ const q = round({ 8: 'canh' }, [[6, 0, 0.5], [6, 1, 0.5], [8, 0, 0.5], [8, 1, 0.5, 0, 'raise', true]], 9); eq(q.n('wings'), 1); eq(q.score, '1:5', 'too early costs one, after the wings it pays'); }
{ const q = round({ 8: 'canh' }, [[8, 0, 0.3], [8, 0, 0.7, 0, 'raise', true]], 9); eq(q.n('wrong'), 1); eq(q.n('right'), 1, 'who fell for it may still fly'); }
{ const q = round({ 8: 'canh' }, [[6, 0, 0.5], [8, 0, -0.05, 0.3, 'raise', true]], 9); eq(q.n('wrong'), 1, 'judged by what could be seen when the hands went up'); const open = q.log.find((e) => e.k === 'open' && e.kind === 'canh'), w = q.log.find((e) => e.k === 'wings'), end = q.log.find((e) => e.t > w.t && e.k === 'close'); assert.ok(w.t - open.t >= 0.84 && w.t - open.t <= 1.2); assert.ok(end.t - w.t > 1.2, 'a full window after the wings'); }
{ const last = RULE.cards - 1, q = round({}, [[last, 0, 0.5], [last, 1, 0.7]]); eq(q.score, '4:2', 'the last cards count double'); eq(q.n('double'), 1); eq(q.n('close'), RULE.cards); }
// hands that are not down yet: the basket waits a little, and says why
const held = (y, more) => ({ ...idle(), hy: y, hand: { L: { x: -0.4, y }, R: { x: 0.4, y } }, ...more }), opens = (inp) => { let s = 0; const G = new Game({ rand: seeded(1) }); while (!G.card) { G.update(DT, [inp, idle()]); s += DT; } return s - RULE.first; };
assert.ok(Math.abs(opens(held(0.9)) - RULE.wait) < 0.05, 'a little, not for ever'); assert.ok(opens(held(-0.1)) > RULE.wait - 0.05, 'hands at the chest cannot start a raise either'); assert.ok(opens(held(0.9, { live: false })) < 0.05, 'nobody waits for hands that have left the picture');
{ const G = new Game({ rand: seeded(1) }), step = (sec, inp, ev = []) => { for (let t = 0; t < sec; t += DT) { G.update(DT, [{ ...inp, ev }, idle()]); ev = []; } }; while (!G.card) step(DT, idle()); step(0.05, held(0.9), [{ k: 'raise', age: 0 }]); eq(G.cue(0).icon, 'low', 'too soon: hands down first'); step(0.4, held(0.9)); eq(G.cue(0).icon, 'low'); step(0.1, held(-0.8)); eq(G.cue(0).icon, 'up', 'and then it says what to do'); step(0.1, held(0.9), [{ k: 'raise', age: 0 }]); eq(G.right[0], 1, 'the second try counts'); }
// arms that move and do not count are told why, but not before the other hand had its chance
{ const G = new Game({ rand: seeded(1) }), step = (sec, inp, ev = []) => { for (let t = 0; t < sec - 1e-9; t += DT) { G.update(DT, [{ ...inp, ev }, idle()]); ev = []; } }, word = () => G.cue(0)?.word, left = { L: { x: -0.5, y: 0.9 }, R: { x: 0.5, y: -0.9 } }; G.n = 5; G.deck[5] = 'co'; while (!G.card) step(DT, idle());
  step(0.2, held(0)); eq(word(), undefined, 'on the way up'); step(0.2, held(0)); eq(word(), 'Chưa đủ cao!'); step(0.1, idle()); eq(word(), undefined); step(0.15, { ...idle(), hand: left }, [{ k: 'one', age: 0 }]); eq(word(), undefined, 'the other hand may be coming'); step(0.15, { ...idle(), hand: left }); eq(word(), 'Một tay chưa tính!');
  step(0.05, held(0.9, { up: true })); eq(word(), 'Hạ tay xuống!', 'both up without an answer: once more from below'); step(0.05, held(0.9, { up: true, live: false })); eq(word(), undefined, 'nobody there to be told'); step(0.05, held(0.9, { up: true }), [{ k: 'raise', age: 0 }]); eq(G.right[0], 1); eq(word(), undefined); }
// nothing on the screen may give the answer away: the bar and the hint for one hand look the same whatever is on the lid
{ const look = (kind, one) => { const G = new Game({ rand: seeded(1) }), out = []; G.deck[6] = kind; let sent = false; while (G.n < 7 || G.card) { const c = G.card, now = one && c?.n === 6 && !sent; sent ||= now; G.update(DT, [{ ...idle(), ev: now ? [{ k: 'one', age: 0 }] : [] }, idle()]); if (G.card?.n === 6 && !G.card.grown && G.t - G.card.at < 0.8) out.push([G.hud().bar.toFixed(2), G.cue(0)?.word]); } return out; }; for (const one of [false, true]) assert.deepEqual(look('canh', one), look('trau', one)); assert.deepEqual(look('co', true).map((x) => x[1]), look('ot', true).map((x) => x[1])); }
{ const q = round({ 4: 'co', 5: 'ot', 8: 'canh', 9: 'ga' }, [[3, 0, 0.5], [8, 0, 0.02, 0, 'raise', true]]), calm = q.log.filter((e) => e.k === 'calm').map((e) => [e.kind, e.told]); assert.deepEqual(calm.slice(0, 3), [['ot', true], ['ot', false], ['ot', false]], 'keeping still is answered too, except where somebody fell'); assert.ok(calm.some((x) => x[0] === 'ga' && x[1])); eq(q.n('last'), 1, 'the last card is announced'); assert.ok(q.log.find((e) => e.k === 'right').rt >= RULE.soon, 'nobody is credited with an impossible reaction'); }

// fair between two people: the better one wins, equals share, and thinking beats throwing your hands up at everything
const duel = (a, b, n = 30) => { const w = [0, 0, 0]; let secs = 0, led = 0, turned = 0; for (let s = 1; s <= n; s++) { let mid = null; const A1 = a(s * 7919 + 13), B1 = b(s * 104729 + 77), q = play(chim, { seed: s, who: s % 2 ? [A1, B1] : [B1, A1], watch: (G) => { if (!mid && G.n > RULE.cards - RULE.double) mid = [...G.score]; } }); const me = s % 2 ? 0 : 1, win = q.r.winner; w[win === null ? 2 : win === me ? 0 : 1]++; secs += q.t / n; if (mid[0] !== mid[1]) { led++; turned += win !== (mid[0] > mid[1] ? 0 : 1); } } return { w, secs, turned: turned / led }; };
const B = (skill) => (seed) => bot(chim, skill, seed), blind = () => { let seen = null, go = null; return (G) => { const n = G.card?.n ?? null; if (n !== seen) { seen = n; go = n === null ? null : G.t + 0.3; } if (go !== null && G.t >= go) { go = null; return { ev: [{ k: 'raise', age: 0 }] }; } return {}; }; };
{ const q = duel(B(0.95), B(0.5)); say('0.95 against 0.5', q); assert.ok(q.w[0] >= 23, `the better player wins ${q.w}`); assert.ok(q.secs > 44 && q.secs < 51, `${q.secs} s`); }
{ const q = duel(B(0.6), B(0.6), 120), k = q.w[0] / (q.w[0] + q.w[1]); say('equals', q); assert.ok(k > 0.38 && k < 0.62, `equals share: ${q.w}`); assert.ok(q.turned > 0.12, `the last cards can turn a round: ${q.turned}`); assert.ok(q.w[2] < 20, 'draws are rare'); }
{ const q = duel(blind, B(0.6)); say('hands up at everything against 0.6', q); assert.ok(q.w[0] <= 9, `never thinking must not pay: ${q.w}`); }
{ const mean = (f) => { let v = 0; for (let s = 1; s <= 30; s++) v += play(chim, { solo: true, seed: s, who: [f(s * 17), B(0.6)(s * 31)] }).r.value / 30; return Math.round(v); }, m = { blind: mean(blind), low: mean(B(0.3)), mid: mean(B(0.6)), high: mean(B(0.95)) }; say('solo score', m); assert.ok(m.blind < m.mid * 0.6, `hands up at everything stays off the leaderboard: ${JSON.stringify(m)}`); assert.ok(m.low < m.mid && m.mid < m.high); }

// help is worth the same on both sides, and nothing to those who do not play
{ const N = 36; let won = 0; for (let s = 1; s <= N; s++) { const a = () => B(0.6)(s * 7919 + 13), b = () => B(0.6)(s * 104729 + 77), score = (aid, who) => play(chim, { seed: s, aid, who }).G.score, x = score([1, 0], [a(), b()]); assert.deepEqual(score([0, 1], [b(), a()]), [x[1], x[0]], 'the same help on both sides: an exact mirror image'); won += (x[0] > x[1] ? 1 : x[0] === x[1] ? 0.5 : 0) / N; } say('0.6 against 0.6 with help', won.toFixed(2)); assert.ok(won > 0.6 && won < 0.95, `helped, an equal player wins ${won}`);
  let w = 0; for (let s = 1; s <= 6; s++) { const q = play(chim, { seed: s, aid: [1, 0], who: [() => ({}), B(0.6)(s)] }); eq(q.G.score[0], 0, 'help does not play for anybody'); eq(q.r.winner, 1); w += play(chim, { seed: s, aid: [1, 0], who: [blind(), B(0.6)(s)] }).r.winner === 0; } assert.ok(w <= 2, `nor for hands thrown up at everything: ${w} of 6`); }

// keys: two people at one keyboard
{ const k = (react) => typist(chim, (G) => { const c = G.card; return c && G.flies && G.t > (c.wings ?? c.at) + react && c.up.every((x) => x === null || G.t - x < 0.3) ? 'u' : ''; }), q = play(chim, { who: [k(0.4), k(0.55)] }); say('keys', q.r.big, q.r.value); eq(q.r.winner, 0); eq(q.n('wrong'), 0); assert.ok(q.G.right[0] === RULE.flyers && q.G.right[1] >= RULE.flyers - 1); }

// real bodies: sit with the hands low, see the thing, decide, throw both hands up, hold them a moment, let them fall
const human = ({ react = 0.24, vary = 0.08, err = 0, fast = 0.18, seed = 1, rest = A.wait } = {}) => {
  const r = seeded(seed * 31 + 7); let seen = null, go = null, up = -9, down = -9;
  return (G, i, t) => { const c = G.card, key = c ? c.n + (c.grown ? 0.5 : 0) : null; if (key !== seen) { seen = key; go = c && G.flies !== r() < err ? t + react + r() * vary : null; } if (go !== null && t >= go && t - up > 1.1) { up = t; go = null; down = up + 0.55; } return t - up < 0.55 ? A.raise(t - up, { fast }) : t - down < 0.3 ? A.drop(t - down) : rest(); };
};
for (const [name, room] of Object.entries(A.ROOMS)) for (const solo of [false, true]) {
  const q = people(chim, [human({ seed: 1 }), human({ seed: 2, react: 0.36 })], { room, solo, seed: 2 }), G = q.G, me = solo ? [0] : [0, 1]; say(name.padEnd(7), solo ? 'solo' : 'duo ', `${q.t.toFixed(0)} s`, q.r.big, `right ${G.right} of ${RULE.flyers}, wrong ${G.wrong}, best ${G.times.map((x) => Math.min(...x).toFixed(2))}, value ${G.value.map(Math.round)}`);
  for (const i of me) { assert.ok(G.right[i] >= RULE.flyers - 1, `${name}: player ${i} sees ${G.right[i]} raises`); assert.ok(G.wrong[i] === 0, `${name}: no raise out of nothing`); } if (solo) assert.ok(q.r.value > 7000, `${name}: ${q.r.value}`);
}
// an ordinary person, slower and sometimes fooled, against the everyday computer hero
{ let won = 0, value = 0; const n = 100; for (let s = 1; s <= n; s++) { const q = people(chim, [human({ react: 0.34, vary: 0.24, err: 0.06, fast: 0.24, seed: s })], { solo: true, seed: s }); won += q.r.winner === 0 ? 1 : q.r.winner === null ? 0.5 : 0; value += q.r.value / n; } say('ordinary person against the computer', won / n, Math.round(value)); assert.ok(won / n >= 0.45 && won / n <= 0.8, `wins ${won / n}`); }
// after a few tries: still slow and often fooled, but so is the first computer
{ let won = 0; const n = 60; for (let s = 1; s <= n; s++) { const { winner } = people(chim, [human({ react: 0.45, vary: 0.3, err: 0.12, fast: 0.24, seed: s })], { solo: true, seed: s, botSkill: 0.4 }).r; won += winner === 0 ? 1 : winner === null ? 0.5 : 0; } say('a few tries, first computer', won / n); assert.ok(won / n > 0.55, `wins ${won / n}`); }
// nothing comes from nothing: standing, scratching the head, waving one hand, leaving the picture
const calm = { still: () => A.still(), wait: () => A.wait(), scratch: (G, i, t) => A.hands(-0.5, -1, 0.2, -1 + 1.5 * Math.max(0, Math.sin(t * 1.5))), wave: (G, i, t) => A.one(t % 1.5, 'L'), gone: (G, i, t) => (t % 6 < 3 ? null : A.wait()) };
for (const [name, act] of Object.entries(calm)) for (const solo of [true, false]) for (const room of ['laptop', 'seated', 'noisy']) { const q = people(chim, [act, solo ? null : human()], { solo, room: A.ROOMS[room], seed: 4 }); eq(q.G.right[0] + q.G.wrong[0], 0, `${name} in ${room} moves nothing`); eq(q.G.score[0], 0, `${name} scores nothing`); eq(q.r.value, 0); }
// hands up when the camera loses them: no fall, no point
{ const h = human(), q = people(chim, [(G, i, t) => (G.n === 5 && G.card && G.t - G.card.at > 0.5 ? null : h(G, i, t)), human()], { seed: 5 }); eq(q.G.wrong[0], 0, 'being lost costs nothing'); assert.ok(q.G.right[0] >= RULE.flyers - 2); }
console.log('chim tests passed');
