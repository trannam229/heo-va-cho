// node test/im.test.mjs [-v]
import * as im from '../js/party/im.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, typist, seeded, idle, assert } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE } = im, FREEZES = RULE.stare.length, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not ${b}`);
say('basics', basics('im', im));

// the night: eight freezes of 1.5 to 3 s, warnings of 0.6 s or more, never awake in the last seconds, always awake once while presents count double
for (let seed = 1; seed <= 30; seed++) {
  const q = play(im, { seed, who: [bot(im, 0.7, seed), bot(im, 0.7, seed + 40)] }), of = (k) => q.log.filter((e) => e.k === k).map((e) => e.at), [nap, warn, open, watch] = ['nap', 'warn', 'open', 'watch'].map(of);
  assert.equal(watch.length, FREEZES); assert.ok(open[0] > 4 && open[0] < 7, `the first freeze comes at ${open[0]}`); assert.ok(open.some((t) => t > RULE.time - 10), 'one freeze while presents count double'); near(RULE.time - nap.at(-1), RULE.dash, 0.3, 'the last dash');
  open.forEach((t, i) => { assert.ok(t - warn[i] >= RULE.warn - 0.02, 'warned in time'); near(watch[i] - t, RULE.lid + RULE.grace, 0.04, 'grace'); const len = nap[i + 1] - watch[i]; assert.ok(len > 1.45 && len < 3.05, `a freeze of ${len} s`); });
  const gaps = open.slice(1).map((t, i) => t - open[i]); assert.ok(gaps.slice(-3).reduce((a, b) => a + b) < gaps.slice(0, 3).reduce((a, b) => a + b), 'freezes come more often towards the end');
}

// one scripted player: shakes with `energy` in naps; drift(G, t) is what the camera says t seconds into a freeze. mark() works as in moves.js: old readings for a moment, then zero until three new ones agree
const actor = ({ energy = 4, drift = () => 0, live = () => true, marks = [] } = {}) => { let base = 0.9, at = 0; return (G) => { const w = G.phase === 'watch' && marks.length > G.n; return { live: live(G), energy: G.phase === 'nap' ? energy : 0, drift: !w || G.t - at < 0.05 ? base : G.t - at < 0.15 ? 0 : drift(G, G.pt), mark: () => { marks.push(G.t); at = G.t; } }; }; };
const run = (a, b, o) => play(im, { who: [actor(a), actor(b)], ...o });
{ const got = (energy) => run({ energy }).G.p[0].sack, full = got(4); assert.equal(got(RULE.dead), 0, 'camera noise fills no sack'); near(got(9), full, 2, 'flailing harder pays nothing'); const half = got((RULE.dead + RULE.cap) / 2); assert.ok(half < full * 0.75 && half > full * 0.45, `half speed ${half}, full ${full}`); }
{ const marks = [], q = run({ marks }, {}); assert.equal(marks.length, FREEZES, 'the pose is remembered once in each freeze'); q.log.filter((e) => e.k === 'watch').forEach((e, i) => near(marks[i], e.at + 1 / 60, 0.02, 'marked when the grace is over')); assert.equal(q.n('caught') + q.n('wink'), 0, 'an old reading never catches anyone'); assert.equal(q.G.p[0].still, FREEZES); }
{ const q = run({ drift: () => 0.5 }); assert.equal(q.n('wink'), 1, 'the first freeze is a rehearsal'); assert.equal(q.n('caught'), FREEZES - 1, 'caught once in each freeze'); assert.equal(q.r.winner, 1); }
{ const q = run({ drift: () => RULE.limit }, { drift: () => RULE.sweat - 0.01 }); assert.equal(q.n('caught') + q.n('wink'), 0, 'exactly at the limit is safe'); assert.equal(q.G.p[0].still, 0, 'but not perfect'); assert.equal(q.G.p[1].still, FREEZES); }
{ let before; const q = run({ drift: (G) => (G.n === 3 ? RULE.limit + 0.001 : 0) }, {}, { watch: (G) => { if (G.phase === 'watch' && G.n === 3 && !G.p[0].caught) before = G.p.map((p) => p.sack); else if (G.p[0].caught && !before.done) { const n = Math.round(before[0] * RULE.lose); assert.deepEqual(G.p.map((p) => p.sack), [before[0] - n, before[1] + n], 'a quarter rolls across'); before.done = true; } } }); assert.equal(q.n('caught'), 1); assert.ok(before.done); }
{ const slip = { drift: (G) => (G.n === 4 ? 0.6 : 0) }, q = run(slip, slip), [a, b] = q.log.filter((e) => e.k === 'caught'); assert.equal(a.at, b.at); near(a.n, b.n, 1, 'both moved: both lose from what they had'); near(q.G.p[0].sack, q.G.p[1].sack, 2, 'and it evens out'); }
{ const q = run({ drift: (G) => (G.n === 4 ? 0.6 : 0) }, { energy: 0.5 }); assert.equal(q.log.find((e) => e.k === 'caught').to, null, 'nobody there to pick them up'); assert.equal(q.r.big.split(' : ')[1], '0', 'who does nothing gets nothing'); }
{ const q = run({ energy: 0, drift: () => 0.6 }); assert.equal(q.n('caught'), 0, 'an empty sack has nothing to lose'); }
{ const q = run({ live: () => false, drift: () => 0.9 }); assert.equal(q.G.p[0].sack + q.n('caught') + q.n('wink'), 0, 'out of the picture: nothing gained, never caught'); }
{ const q = run({ live: (G) => !(G.phase === 'watch' && G.pt > 0.3 && G.pt < 0.8), drift: (G, t) => (t > 0.3 ? 0.9 : 0) }); assert.equal(q.n('caught') + q.n('wink') + q.G.p[0].still, 0, 'lost in the middle of a freeze: no punishment and no bonus'); }
// somebody walks out in the middle of a stare, the host stops the round, and the one who waited does not stand like a statue
{ const G = new im.Game({ rand: seeded(4) }), step = (sec, a = {}, b = {}) => { for (let t = 0; t < sec - 1e-9; t += 1 / 60) G.update(1 / 60, [a, b].map((q) => ({ ...idle(), energy: G.phase === 'nap' ? 4 : 0, ...q }))); }, stare = (n) => { while (!(G.n === n && G.phase === 'watch')) step(1 / 60); }, sacks = () => G.p.map((p) => p.sack);
  stare(3); step(0.3); const was = sacks(); step(0.5, {}, { live: false }); step(0.2, { drift: 0.7 }); assert.deepEqual(sacks(), was, 'the one who stayed is not caught'); stare(4); step(0.1); step(0.2, { drift: 0.7 }); assert.equal(G.p[0].caught, 1, 'the next stare is for everybody again');
  while (!(G.n === 5 && G.phase === 'open' && G.pt > 0.5)) step(1 / 60); step(0.1, {}, { live: false }); step(0.6, { drift: 0.7 }); assert.equal(G.phase, 'watch'); assert.equal(G.p[0].caught, 1, 'nor when they walked out just before it opened its eye'); }
{ const q = run({ live: (G) => !(G.phase === 'warn' || (G.phase === 'open' && G.pt < 0.5)), drift: () => 0.9 }); assert.equal(q.n('caught') + q.n('wink') + q.G.p[0].still, 0, 'who walks back in during the grace is still moving: not watched this time'); }
{ const one = (G) => ({ energy: G.phase === 'nap' && !G.p[0].got ? 2.2 : 0 }), q = play(im, { who: [one, () => ({})] }); assert.equal(q.G.p[0].still, FREEZES - 1, 'one present in each nap: slow, but playing'); }
{ let red = 0; run({ drift: () => 0.9 }, {}, { watch: (G) => (red += !G.p[0].judged && G.p[0].drift > 0) }); assert.equal(red, 0, 'once caught, the buffalo is done with you and looks at the other one'); }
for (const dt of [1 / 20, 1 / 144]) { const G = new im.Game({ rand: seeded(3) }), who = [bot(im, 0.7, 1), bot(im, 0.7, 2)]; let dash = 0; while (!G.over) { G.update(dt, who.map((f, i) => ({ live: true, ...f(G, i, dt) }))); for (const e of G.take()) if (e.k === 'nap') dash = G.left; } near(dash, RULE.dash, 0.11, `the last dash is as long at ${Math.round(1 / dt)} frames a second`); }
{ const q = run(), s = q.log.filter((e) => e.k === 'stuff'); assert.ok(s.every((e) => e.n === (e.at < RULE.time - 10 - 0.02 ? 1 : 2)), 'double in the last ten seconds'); }

// with help the buffalo overlooks a few short slips, and stillness pays more to who is behind. The host gives aid only between two people
{ const moves = (sec) => ({ drift: (G, t) => (t < sec ? 0.5 : 0) }), slips = (sec, aid) => { const q = run(moves(sec), {}, { aid: [aid, 0] }), p = q.G.p[0]; return [q.log.filter((e) => e.free).length, p.caught, p.still]; }, N = FREEZES - 1; // the first freeze is free for everybody
  assert.deepEqual(slips(0.85, 0), [0, N, 0]); assert.deepEqual(slips(0.85, 0.5), [RULE.spare, N - RULE.spare, RULE.spare], 'two slips forgiven, as if nothing had happened'); assert.deepEqual(slips(0.85, 1), slips(0.85, 0.5), 'with any help'); assert.deepEqual(slips(1, 1), [RULE.spare, N, 0], 'who still moves when it looks again is caught');
  const late = (left) => run({ drift: (G, t) => (G.n && G.len - t < left && G.len - t > left - 0.1 ? 0.5 : 0) }, {}, { aid: [1, 0] }).G.p[0].still; assert.equal(late(1.35) - late(1.1), RULE.spare, 'a slip in the last moment: forgiven, but no perfect freeze');
  assert.equal(run({ drift: () => RULE.limit }, {}, { aid: [1, 0] }).log.filter((e) => e.free).length, 0, 'a wobble within the limit costs no wink');
  const pay = (a, b, aid) => run(a, b, { aid }).log.filter((e) => e.k === 'still' && e.who === 0).map((e) => e.n / (e.at > RULE.time - 10 ? 2 : 1)); assert.ok(pay({ energy: 2.2 }, {}, [1, 0])[0] > RULE.bonus, 'behind'); assert.ok(pay({ energy: 2.2 }, {}, [0, 0]).every((n) => n === RULE.bonus)); assert.ok(pay({}, { energy: 2.2 }, [1, 0]).every((n) => n === RULE.bonus), 'ahead, stillness pays what it always pays');
  const extra = (all, aid, gap = 20) => { const G = new im.Game({ rand: seeded(1), aid: [aid, 0] }); G.p[1].sack = gap; G.p[1].all = 40; G.p[0].all = all; return G.bonus(0) - RULE.bonus; }; assert.deepEqual([0, 10, 20, 40, 60].map((n) => extra(n, 1)), [0, 2, 4, 7, 7], 'as far as they shake as much as the other one'); assert.deepEqual([0, 20, 40].map((n) => extra(n, 0.5)), [0, 2, 4]); assert.equal(extra(40, 1, RULE.bonus - 1), 0, 'and only a whole bonus behind');
  let told = 0; run(moves(0.3), {}, { aid: [1, 0], watch: (G) => (told += G.p[0].pause > 0 && G.cue(0)?.word === 'Đứng im!') }); assert.ok(told > 60, 'the moment to stand still again is announced'); }

// balance
const wins = (a, b, N = 30) => { let w = 0; for (let s = 1; s <= N; s++) { const r = play(im, { seed: s, who: [bot(im, a, s * 3 + 1), bot(im, b, s * 5 + 2)] }).r.winner; w += r === 0 ? 1 : r === null ? 0.5 : 0; } return w / N; };
{ const top = wins(0.95, 0.5), even = wins(0.6, 0.6, 60), high = wins(0.95, 0.95, 60); say('wins: 0.95 against 0.5', top.toFixed(2), ' 0.6 against 0.6', even.toFixed(2), ' 0.95 against 0.95', high.toFixed(2)); assert.ok(top >= 0.75); for (const x of [even, high]) assert.ok(x > 0.35 && x < 0.65, `equal players win half each: ${x}`); }
{ const N = 40; let w = 0; for (let s = 1; s <= N; s++) { const a = () => bot(im, 0.6, s * 3 + 1), b = () => bot(im, 0.6, s * 5 + 2), sacks = (aid, who) => play(im, { seed: s, aid, who }).G.p.map((p) => p.sack), x = sacks([1, 0], [a(), b()]); assert.deepEqual(sacks([0, 1], [b(), a()]), [x[1], x[0]], 'the same help on both sides: an exact mirror image'); w += (x[0] > x[1]) / N; } say('0.6 against 0.6 with help', w.toFixed(2)); assert.ok(w > 0.6 && w < 0.95, `helped, an equal player wins ${w}`);
  for (let s = 1; s <= 6; s++) for (const lazy of [{ energy: 0 }, { drift: () => 0.9 }]) { const [a0, a1] = [0, 1].map((a) => play(im, { seed: s, aid: [a, 0], who: [actor(lazy), bot(im, 0.6, s)] })); assert.equal(a1.r.winner, 1, 'help does not play for anybody'); assert.ok(a1.G.p[0].sack <= a0.G.p[0].sack + 5, 'nor for somebody who never stands still'); }
  const wiggle = (G) => ({ energy: G.phase === 'nap' && G.pt < 0.45 ? 4 : 0 }), lazy = [0, 1].map((a) => { let x = 0, y = 0; for (let s = 1; s <= 12; s++) { const { p } = play(im, { seed: s, aid: [a, 0], who: [wiggle, bot(im, 0.6, s)] }).G; x += p[0].sack; y += p[1].sack; } return [x, y]; }); say('half a second of shaking a nap, without and with help', lazy.join(' | ')); assert.ok(lazy[1][0] < lazy[0][0] * 1.25 && lazy[1][0] < lazy[1][1] * 0.95, `standing still well and hardly shaking is not enough: ${lazy}`); }

// keys: two people, about five presses a second, hands off when they see the warning
{ const type = (react, more) => { let off = 0; return typist(im, (G, i, dt) => { off = G.phase === 'nap' ? 0 : off + dt; const slot = Math.floor(G.t * 10); return more?.(G) ?? (off > react || slot % 2 ? '' : 'lrud'[(slot / 2) % 4]); }); };
  const q = play(im, { who: [type(0.3), type(0.45)] }); say('keys', q.r.big, q.r.rows.join(' | ')); assert.equal(q.n('caught'), 0); assert.ok(q.r.value > 9000 && q.r.value < 14000, `typing pays like shaking: ${q.r.value}`);
  const press = (n) => play(im, { who: [type(0.3, (G) => (G.phase === 'watch' && G.n === 3 ? (G.pt > 0.5 && G.pt < 0.5 + n * 0.2 && Math.floor((G.pt - 0.5) * 10) % 2 === 0 ? 'u' : '') : null)), type(0.3)] }).G.p[0]; assert.equal(press(1).caught, 0, 'one slip of the finger'); assert.equal(press(1).still, FREEZES - 1); assert.equal(press(2).caught, 1, 'the second press is caught'); }

// real bodies: shake, see the buffalo stir 0.2 to 0.35 s late, stop wherever the arms happen to be, and sway a little. giggle: how often somebody cannot hold it
const human = ({ react = 0.25, v = 1, giggle = 0, late = 0, sway = 0.03, seed = 1 } = {}) => {
  const r = seeded(seed * 31 + 7); let s = 0, was = 0, go = true, next = true, at = 0, seen = 'nap', oops = Infinity;
  return (G, i, t) => {
    const dt = t - was; was = t; if (G.phase !== seen) { seen = G.phase; if (seen === 'warn') { next = false; at = t + react + r() * 0.1 + (r() < late ? 0.6 + r() * 0.8 : 0); } if (seen === 'nap') { next = true; at = t + react + 0.1; } if (seen === 'watch') oops = r() < giggle ? t + 0.2 + r() * 1.2 : Infinity; }
    if (t >= at) go = next; if (go || (t > oops && t < oops + 0.3)) s += dt; const p = A.shake(s, v); if (!go) p.x += sway * 0.35 * Math.sin(t * 2.2 + i); return p;
  };
};
const GOOD = { v: 1.1, react: 0.22 }, AVERAGE = { v: 0.75, react: 0.3, giggle: 0.15, late: 0.12, sway: 0.05 }, SHY = { v: 0.45, react: 0.35, giggle: 0.3, late: 0.25, sway: 0.08 };
const scratch = (t) => A.hands(-0.62, -1.35, 0.3 + 0.07 * Math.sin(t * 22), 0.55 + 0.05 * Math.sin(t * 25));
for (const [name, room] of Object.entries(A.ROOMS)) {
  const line = [], solo = (o, seed) => people(im, [human({ ...o, seed })], { room, solo: true, seed }), mean = (o, N) => { let v = 0, c = 0, w = 0; for (let s = 1; s <= N; s++) { const q = solo(o, s); v += q.r.value / N; c += q.G.p[0].caught / N; w += (q.r.winner === 0) / N; } return { v: Math.round(v), c, w }; };
  const g = mean(GOOD, 3), m = mean(AVERAGE, 5), y = mean(SHY, 3); line.push(`good ${g.v}`, `average ${m.v} (caught ${m.c.toFixed(1)}, wins ${m.w.toFixed(2)})`, `shy ${y.v} (caught ${y.c.toFixed(1)})`);
  assert.equal(g.c, 0, `${name}: who really stops is never caught`); assert.ok(g.v > 9000 && g.v < 15000, `${name}: good ${g.v}`); assert.ok(m.v > 5500 && m.v < g.v, `${name}: average ${m.v}`); assert.ok(y.v > 1500 && y.v < m.v, `${name}: shy ${y.v}`);
  const duo = people(im, [human({ ...GOOD, seed: 3 }), human({ ...AVERAGE, seed: 4 })], { room, seed: 2 }); line.push(`two people ${duo.r.big}`); assert.equal(duo.G.p[0].caught, 0, `${name}: two people`); assert.equal(duo.r.winner, 0);
  for (const [what, act] of [['still', () => A.still()], ['waiting', () => A.wait()], ['scratching the head', (G, i, t) => scratch(t)], ['away', () => null], ['walks off and comes back', (G, i, t) => (t % 6 < 3 ? null : A.wait())]]) { // beside somebody who plays, so that presents could roll over
    const q = people(im, [act, human({ ...SHY, seed: 5 })], { room, seed: 4 }), p = q.G.p[0]; assert.equal(p.sack, 0, `${name}: ${what} scores nothing`); assert.equal(p.caught, 0, `${name}: ${what} is not punished`); }
  say(name.padEnd(7), line.join('  '));
}
{ let w = 0; const N = 36; for (let s = 1; s <= N; s++) w += people(im, [human({ ...AVERAGE, seed: s })], { solo: true, seed: s }).r.winner === 0; say('an average person wins', (w / N).toFixed(2), 'of the rounds against the computer'); assert.ok(w / N > 0.45 && w / N < 0.75); }
console.log('im tests passed');
