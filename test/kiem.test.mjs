// node test/kiem.test.mjs [-v]
import * as kiem from '../js/party/kiem.js';
import { fineOf, strokeOf } from '../js/moves.js';
import * as A from './acts.mjs';
import { basics, play, people, bot, masher, typist, seeded, assert, idle } from './party.mjs';
const V = process.argv.includes('-v'), say = (...x) => V && console.log(...x), { RULE, Game, kindOf, parries, wound } = kiem, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, DT = 1 / 60;
say('basics', basics('kiem', kiem));

// ---- rules, one exchange at a time. script(t, i): t seconds after the salute; returns where the hand is { x, y, lx, ly, ext, bx, crouch } and the events of this frame
const REST = { x: 0.35, y: -0.75, lx: 0.2, ly: 0.98 }, inputs = (q = {}) => { const m = { ...REST, ...q }, l = Math.hypot(m.lx, m.ly); return { ...idle(), fine: fineOf({ R: { x: m.x, y: m.y, line: { x: m.lx / l, y: m.ly / l }, extend: m.ext ?? 0 }, L: { x: -0.45, y: -0.85 }, x: m.bx ?? 0 }), crouch: m.crouch ?? 0, ev: m.ev ?? [] }; };
const CUT = { down: { x: 0.2, y: -0.2, dx: 0, dy: -1, from: { x: 0.3, y: 0.85 } }, left: { x: 0.3, y: 0, dx: -1, dy: 0, from: { x: 1.35, y: 0 } }, right: { x: 0.4, y: -0.6, dx: 1, dy: 0, from: { x: -0.6, y: -0.6 } }, up: { x: 0.35, y: -0.3, dx: 0, dy: 1, from: { x: 0.3, y: -1.3 } } };
const cut = (kind, more) => strokeOf({ ...CUT[kind], speed: 14, ...more });
function rig(script, { secs = 2, aid, solo = false, live = [true, true] } = {}) {
  const G = new Game({ rand: seeded(1), aid, solo }), log = []; while (G.phase === 'salute') G.update(DT, [inputs(), inputs()]); G.take(); const t0 = G.t; let was = -1;
  while (G.t - t0 < secs && !G.over) { const t = G.t - t0; G.update(DT, [0, 1].map((i) => { const q = script(t, i, G) ?? {}; return { ...inputs(q), live: live[i] }; })); for (const e of G.take()) log.push({ ...e, t: G.t - t0 }); was = t; }
  return { G, log, n: (k) => log.filter((e) => e.k === k).length, of: (k) => log.find((e) => e.k === k), score: () => G.p.map((p) => p.score) };
}
const at = (t, when) => t >= when && t < when + DT, one = (when, kind, more) => (t) => (at(t, when) ? { ev: [cut(kind, more)] } : {}), both = (a, b) => (t, i, G) => (i ? b(t, G) : a(t, G)), still = () => ({});
// the salute: nothing hits before the drum
{ const G = new Game({ rand: seeded(1) }); for (let k = 0; k < 60; k++) G.update(DT, [{ ...inputs(), ev: [cut('down')] }, inputs()]); assert.deepEqual(G.p.map((p) => p.score), [0, 0]); }
for (const kind of ['down', 'left', 'right', 'up']) { const q = rig(both(one(0.3, kind), still), { secs: 1.2 }); assert.deepEqual(q.score(), [1, 0], `${kind} hits somebody who does nothing`); const hit = q.of('hit'); assert.ok(Math.abs(hit.t - (0.3 + RULE.travel + RULE.late)) < 0.05, `${kind} counts after the blade has arrived and the late window: ${hit.t}`); }
// a parry is the blade lying across the cut, on the right side, at the right height
const GUARDS = { down: { x: 0.25, y: 0.35, lx: -1, ly: 0.1 }, left: { x: -0.35, y: -0.3, lx: 0, ly: 1 }, right: { x: 0.9, y: -0.7, lx: 0.05, ly: 1 }, up: { x: 0.25, y: -1.05, lx: -1, ly: 0 } };
for (const [kind, g] of Object.entries(GUARDS)) {
  const q = rig(both(one(0.6, kind), () => g), { secs: 1.2 }); assert.equal(q.n('parry'), 1, `${kind} is stopped by its guard`); assert.deepEqual(q.score(), [0, 0]); assert.equal(q.of('parry').who, 1);
  for (const [other, h] of Object.entries(GUARDS)) if (other !== kind && !(kind === 'up' && other === 'right') ) { const w = rig(both(one(0.6, kind), () => h), { secs: 1.2 }); assert.equal(w.n('parry'), 0, `the guard for ${other} does not stop ${kind}`); }
}
{ const slant = (deg) => ({ x: 0.25, y: 0.35, lx: -Math.sin((deg * Math.PI) / 180), ly: Math.cos((deg * Math.PI) / 180) }); assert.equal(rig(both(one(0.6, 'down'), () => slant(48)), { secs: 1.2 }).n('parry'), 1, '48 degrees is across'); assert.equal(rig(both(one(0.6, 'down'), () => slant(30)), { secs: 1.2 }).n('parry'), 0, '30 degrees is not'); }
{ const low = { ...GUARDS.down, y: -0.6 }, a = { kind: 'down', dx: 0, dy: -1, high: true }; assert.ok(!parries({ ...low, lx: -1, ly: 0 }, a), 'too low for a cut from above'); assert.ok(parries({ ...low, lx: -1, ly: 0, y: 0.3 }, a)); assert.ok(parries({ ...low, lx: -1, ly: 0, y: -0.3 }, a, 'R', 1), 'help makes parries easier'); }
// a guard that comes too late, or was let go too early, is told so
{ const late = rig(both(one(0.6, 'down'), (t) => (t > 0.6 + RULE.travel + RULE.after + 0.03 ? GUARDS.down : {})), { secs: 1.3 }); assert.deepEqual(late.score(), [1, 0]); assert.equal(late.n('late'), 1); const early = rig(both(one(0.6, 'down'), (t) => (t < 0.55 ? GUARDS.down : {})), { secs: 1.3 }); assert.deepEqual(early.score(), [1, 0]); assert.equal(early.of('hit').early, true); }
// a cut told late by a slow camera (age) still counts from when it happened, and so does a guard that was in place by then
{ const q = rig(both((t) => (at(t, 0.8) ? { ev: [cut('down', { age: 0.2 })] } : {}), still), { secs: 1.4 }); assert.ok(Math.abs(q.of('hit').t - 0.86) < 0.05, `by its real time: ${q.of('hit').t}`); }
// a good parry opens a riposte: the other one is stuck, the answer arrives sooner and cannot be answered
{ const q = rig(both((t) => (at(t, 0.6) || at(t, 1.0) ? { ev: [cut('down')] } : {}), (t) => (t < 0.9 ? GUARDS.down : at(t, 1.05) ? { ev: [cut('down')] } : GUARDS.down)), { secs: 1.8 }); assert.equal(q.n('parry'), 1); const hit = q.of('hit'); assert.equal(hit.by, 1, 'the riposte lands and the one who was stopped cannot cut'); assert.equal(hit.rip, true); assert.ok(hit.t < 1.05 + RULE.quick + RULE.late + 0.05); }
// stepping aside avoids cuts from above, ducking avoids high level cuts, neither avoids the other kind
{ const step = (kind) => rig(both(one(0.8, kind), (t) => (t > 0.75 ? { bx: 0.7 } : {})), { secs: 1.5 }), duck = (kind) => rig(both(one(0.8, kind), (t) => (t > 0.75 ? { crouch: 0.7, y: -1.4 } : {})), { secs: 1.5 });
  assert.equal(step('down').of('dodge').how, 'step'); assert.equal(step('left').n('dodge'), 0, 'a level cut follows a step'); assert.equal(duck('left').of('dodge').how, 'duck'); assert.equal(duck('down').n('dodge'), 0, 'ducking does not help under a cut from above'); assert.equal(duck('right').n('dodge'), 0, 'nor under a cut at the ribs'); }
// swinging again and again: the cuts grow weak, a calm guard stops them, and the arm is slow to come back
{ const fast = rig(both((t, G) => (G.phase = 'fight', G.p[0].score = 0, Math.floor(t / 0.3) !== Math.floor((t - DT) / 0.3) && t > 0.2 && t < 1.6 ? { ev: [cut('down')] } : {}), still), { secs: 1.6 }), p = fast.G.p[0]; assert.ok(p.fat > RULE.tire * 2, `tired: ${p.fat}`); }
{ const G = new Game({ rand: seeded(1) }), run = (fat) => { const q = rig(both((t, G) => { if (at(t, 0.5)) { G.p[0].fat = fat; return { ev: [cut('down')] }; } return {}; }, still), { secs: 1.2 }); return q; };
  assert.equal(run(0.6).n('glance'), 1, 'a tired cut slides off somebody standing calmly'); assert.equal(run(1.4).n('spent'), 1, 'a spent arm does nothing'); assert.equal(run(0).n('hit'), 1); }
// two cuts at the same moment meet and nobody scores
{ const q = rig(both(one(0.5, 'down'), one(0.54, 'left')), { secs: 1.3 }); assert.equal(q.n('clash'), 1); assert.deepEqual(q.score(), [0, 0]); }
// drawing the blade back is no cut, raising a guard is no cut, and a thrust is the arm going out at the lens
assert.equal(kindOf(cut('left', { from: { x: 0.45, y: -0.5 } })), null, 'drawing back across the body'); assert.equal(kindOf(cut('right', { from: { x: 0.45, y: -0.5 } })), null); assert.equal(kindOf(cut('down', { from: { x: 0.45, y: -0.6 } })), null); assert.equal(kindOf(cut('up', { from: { x: 0.45, y: -0.55 } })), null, 'raising the arm'); assert.equal(kindOf(cut('up', { from: { x: 0.45, y: -0.4 } }), 'R', true), 'up', 'a small upward cut starts with the blade down');
assert.equal(kindOf(cut('right', { from: { x: 0.6, y: 0 } }), 'L'), null); assert.equal(kindOf(cut('left', { from: { x: -1.35, y: 0 } }), 'L'), null); assert.equal(kindOf(cut('right', { from: { x: -1.35, y: 0 } }), 'L'), 'right', 'a left-hander cuts from the left side');
{ const q = rig(both(still, (t) => (t < 0.3 ? {} : { ...GUARDS.down, ev: at(t, 0.35) ? [cut('up', { from: { x: 0.4, y: -0.75 }, speed: 9 })] : [] })), { secs: 1.2 }); assert.deepEqual(q.score(), [0, 0], 'raising the blade into a guard does not hit'); assert.equal(q.G.p[1].cuts, 0); }
{ const out = (t) => (t > 0.5 ? { x: 0.4, y: -0.3, ext: Math.min(1, (t - 0.5) * 8) } : { x: 0.5, y: -0.45 }), q = rig(both(out, still), { secs: 1.4 }); assert.equal(q.of('hit')?.kind, 'thrust'); assert.equal(q.n('cut'), 1, 'one thrust, not another when the arm comes home'); const parried = rig(both(out, () => ({ x: 0.55, y: -0.5, lx: -0.95, ly: 0.3 })), { secs: 1.4 }); assert.equal(parried.n('parry'), 1); }
// the teacher and the computer see only what anybody sees: the drawn-back blade
assert.equal(wound({ hand: 'R', x: 0.3, y: 0.85 }).kind, 'down'); assert.equal(wound({ hand: 'R', x: 1.35, y: 0 }).kind, 'left'); assert.equal(wound({ hand: 'R', x: -0.6, y: 0 }).kind, 'right'); assert.equal(wound({ hand: 'R', x: 0.35, y: -0.75 }), null);
// five hits, or more hits when the drum ends; a player who is away gives nobody stars
{ const q = rig((t, i) => (i === 0 && Math.floor(t / 2) !== Math.floor((t - DT) / 2) ? { ev: [cut('down')] } : {}), { secs: 40 }); assert.ok(q.G.over && q.G.p[0].score === RULE.need); assert.ok(q.G.t < 25); assert.equal(q.G.result().winner, 0); }
{ const q = rig(both(one(0.5, 'down'), still), { secs: 90 }); assert.ok(q.G.over); assert.equal(q.G.result().winner, 0); assert.equal(rig(both(still, still), { secs: 90 }).G.result().winner, null); }

// ---- keys: a tap cuts, a held arrow guards that side. Somebody calm at the keys beats random tapping: the same cuts, only fewer of them and with a guard in between
const HOLD = { down: 'u', left: 'l', right: 'r', up: 'd', thrust: 'd' };
const calm = (mod, seed = 3) => { const r = seeded(seed); let next = 1, press = 0, key = '', held = 0; return typist(mod, (G, i) => { const o = G.p[1 - i], a = o.att && !o.att.done ? o.att : wound(o); if (a) held = 0.25; if ((held -= DT) > 0) return a ? HOLD[a.kind] : key.length ? HOLD.down : ''; if ((press -= DT) > 0) return key; if ((next -= DT) > 0 || G.phase !== 'fight') return ''; next = 1.2 + r() * 1.2; press = 0.08; return (key = 'ulrd'[(r() * 4) | 0]); }); };
{ const wins = (who, n = 8) => Array.from({ length: n }, (_, k) => play(kiem, { seed: k + 1, who: who(k) })).filter((q) => q.r.winner === 0).length;
  const vsMash = wins((k) => [calm(kiem, k + 1), masher(kiem, k + 20)]), keysEasy = wins((k) => [calm(kiem, k + 1), bot(kiem, 0.15, k + 30)]); say('calm keys beat a flailer', vsMash, 'of 8, the easy computer', keysEasy); assert.ok(vsMash >= 7, `calm beats wild: ${vsMash}`); assert.ok(keysEasy >= 5, `the keys can beat the easy computer: ${keysEasy}`);
  // ---- the computers
  for (const [a, b, least] of [[1.2, 0.6, 7], [0.6, 0.15, 7], [0.95, 0.4, 6]]) { const w = wins((k) => [bot(kiem, a, k * 3 + 1), bot(kiem, b, k * 3 + 2)]); say(`skill ${a} beats ${b}: ${w}/8`); assert.ok(w >= least); }
  for (const s of [0.15, 0.4, 0.7]) { const w = wins((k) => [masher(kiem, k + 40), bot(kiem, s, k * 3 + 2)]); say(`flailing beats skill ${s}: ${w}/8`); assert.ok(w <= 2, `flailing beats ${s} ${w}/8`); }
  // a computer that means to duck gets low enough, and in time: every high level cut goes over its head
  { let high = 0, ducked = 0; for (let seed = 1; seed <= 8; seed++) { const b = new kiem.Bot({ skill: 1.2, rand: seeded(seed) }); b.choose = () => 'duck'; const q = play(kiem, { solo: true, seed, who: [(G, i, dt) => { b.next = G.t + 9; return b.input(G, i, dt); }, bot(kiem, 0.4, seed + 9)] }); for (const e of q.log) if (['hit', 'dodge'].includes(e.k) && e.who === 0 && e.high && (e.kind === 'left' || e.kind === 'right')) { high++; if (e.how === 'duck') ducked++; } } say(`ducked ${ducked} of ${high} high cuts`); assert.ok(high > 3 && ducked >= high * 0.8, `the computer ducks: ${ducked} of ${high}`); }
  // a feint only from 0.7 up, and no computer answers faster than a person can
  for (const s of [0.15, 0.4, 0.7, 1.2]) assert.ok(new kiem.Bot({ skill: s }).react >= 0.16 && new kiem.Bot({ skill: s }).tell >= 0.25 && new kiem.Bot({ skill: s }).tell <= 0.6); }

// ---- simulated people in front of a simulated camera: which swings count, and when
const CAM = { fine: true }, KINDS = ['down', 'left', 'right', 'up', 'thrust'], act = (k) => (k === 'thrust' ? A.thrust : A.cuts[k]);
function swings(fps, amp, kind, seed, hand = 'R') {
  const R = new A.Room({ fps, seed, fine: true }), G = new Game({ rand: () => 0.5 }), got = [], move = act(kind), want = hand === 'L' ? { left: 'right', right: 'left' }[kind] ?? kind : kind; G.phase = 'fight';
  R.run(18, (s) => move(s % 3, { amp, hand }), (s, inp) => { G.time = G.left = 999; G.update(1 / fps, [inp[0], idle()]); for (const e of G.take()) if (['hit', 'spent', 'glance', 'dodge', 'parry'].includes(e.k)) got.push({ kind: e.kind, t: s - (G.t - G.p[0].att.t), s }); G.phase = 'fight'; for (const p of G.p) { p.score = 0; p.fat = 0; } });
  const T = move.at({ amp }), ok = [], err = []; let wrong = 0; for (let n = 1; n < 6; n++) { const here = got.filter((q) => q.s > n * 3 && q.s <= (n + 1) * 3), q = here.find((q) => q.kind === want); if (q) { ok.push(q); err.push(q.t - (n * 3 + T)); } wrong += here.length - (q ? 1 : 0); }
  return { hit: ok.length, of: 5, wrong, err };
}
for (const [amp, least, hand] of [[1, 0.9, 'R'], [1, 0.85, 'L'], [0.35, 0.65, 'R']]) for (const fps of [60, 30, 15]) {
  let n = 0, hit = 0, wrong = 0; const err = [], per = [];
  for (const kind of KINDS) { let h = 0; for (const seed of [1, 2]) { const w = swings(fps, amp, kind, seed, hand); h += w.hit; n += w.of; wrong += w.wrong; if (kind !== 'thrust') err.push(...w.err); } hit += h; per.push(`${kind} ${h}/10`); }
  const m = avg(err), sd = Math.sqrt(avg(err.map((e) => (e - m) ** 2))); say(`${fps} fps, swing ${amp}, ${hand}: ${hit}/${n} count, ${wrong} extra, timed ${(m * 1000).toFixed(0)} ±${(sd * 1000).toFixed(0)} ms from the middle of the swing. ${per.join(', ')}`);
  { assert.ok(hit / n >= least, `${fps} fps amp ${amp}: ${hit}/${n}`); assert.ok(wrong <= n * 0.2, `${wrong} extra cuts`); assert.ok(Math.abs(m) < 0.12 && sd < 0.09, `timing ${m} ±${sd}`); }
}
// somebody guarding in front of the camera stops the cut; standing still or guarding the wrong side does not
for (const fps of [60, 30, 15]) {
  const res = { right: [], none: [], wrong: [] };
  for (const kind of KINDS) for (const seed of [1, 2]) for (const [name, g] of [['right', kind === 'thrust' ? 'up' : kind], ['none', null], ['wrong', { down: 'left', left: 'down', right: 'down', up: 'down', thrust: 'left' }[kind]]]) {
    const R = new A.Room({ fps, seed, players: 2, fine: true }), G = new Game({ rand: () => 0.5 }), move = act(kind), T = move.at({}), def = (s) => { const t = (s % 3) - (T - 0.28); return !g || t < 0 || s % 3 > T + 0.5 ? A.stance({ R: [0.45, -0.55, 0.2, 0, 1] }) : A.guard(t, g); };
    R.run(12, (s, i) => (i ? def(s) : move(s % 3, {})), (s, inp) => { G.phase = 'fight'; G.time = G.left = 999; G.update(1 / fps, inp); for (const e of G.take()) if (['hit', 'parry', 'dodge', 'glance', 'spent'].includes(e.k) && (e.by ?? e.who) === 0 && s > 3) res[name].push(e.k); for (const p of G.p) { p.fat = 0; p.score = 0; p.stun = -9; } });
  }
  say(res.none.join(' ')); const share = (l, k) => l.filter((x) => x === k).length / Math.max(1, l.length); say(`${fps} fps: guarded ${(share(res.right, 'parry') * 100).toFixed(0)}% of ${res.right.length}, unguarded hit ${(share(res.none, 'hit') * 100).toFixed(0)}%, wrong guard hit ${(share(res.wrong, 'hit') * 100).toFixed(0)}%`);
  assert.ok(share(res.right, 'parry') >= 0.65, 'a guard in time stops the cut'); assert.ok(share(res.none, 'hit') >= 0.9); assert.ok(share(res.wrong, 'hit') >= 0.8);
}
// whole rounds: a simulated person who cuts now and then and guards what they see coming, alone and in pairs, at three frame rates, small swings and a child and somebody sitting too
function person(seed, amp = 1) {
  const r = seeded(seed); let next = 1.5, doing = null, t0 = 0;
  return (G, i, t) => {
    const o = G.p[1 - i], w = o.att && !o.att.done ? o.att : wound(o);
    if (w && (!doing || doing.cut)) { doing = { guard: w.kind === 'thrust' ? 'thrust' : w.kind, until: t + 0.8 }; t0 = t + 0.2; }
    if (doing && doing.until !== undefined && t > doing.until) doing = null;
    if (doing?.cut && t - t0 > 1.3) doing = null;
    if (!doing && t > next && G.phase === 'fight') { doing = { cut: KINDS[(r() * 5) | 0] }; t0 = t; next = t + 1.6 + r() * 1.2; }
    if (doing?.cut) return act(doing.cut)(t - t0, { amp }); if (doing && t >= t0) return A.guard(t - t0, doing.guard === 'thrust' ? 'up' : doing.guard); return A.stance({ R: [0.45, -0.55, 0.2, 0, 1] });
  };
}
for (const [name, room, amp] of [['60 fps', { fps: 60 }, 1], ['30 fps', { fps: 30 }, 1], ['15 fps', { fps: 15 }, 1], ['small swings', { fps: 30 }, 0.45], ['child', { ...A.ROOMS.child, fps: 30 }, 1], ['seated', { ...A.ROOMS.seated, fps: 30 }, 1]]) {
  const solo = [1, 2, 3, 4].map((seed) => people(kiem, [person(seed, amp)], { room: { ...room, ...CAM }, solo: true, seed, botSkill: 0.15 })), duo = people(kiem, [person(5, amp), person(6, amp)], { room: { ...room, ...CAM }, seed: 9 });
  const mine = solo.reduce((a, q) => a + q.G.p[0].score, 0), theirs = solo.reduce((a, q) => a + q.G.p[1].score, 0); say(`${name}: solo against the easy one ${mine}:${theirs}, parried ${solo.reduce((a, q) => a + q.G.p[0].parried, 0)}; two people ${duo.r.big} in ${duo.t.toFixed(0)} s`);
  assert.ok(mine >= 6, `${name}: a person can score (${mine})`); assert.ok(duo.G.p[0].score + duo.G.p[1].score >= 3, `${name}: two people can score`);
}
console.log('kiem ok');
