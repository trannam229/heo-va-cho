// node test/xanh.test.mjs [-v]  -> Đèn xanh, đèn đỏ: rules, balance, keys, and one, two or three simulated people through the real tracker
import { play, people, bot, nobody, masher, typist, basics, assert } from './party.mjs';
import * as A from './acts.mjs';
import * as mod from '../js/party/xanh.js';
const { RULE, Game, pace } = mod, V = process.argv.includes('-v'), log = (...a) => V && console.log(...a), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, idle = { live: true, run: 0.6, energy: 0.38, drift: 0, stray: 0, ev: [] };
log('basics', basics('xanh', mod)); const near = [];

{ // speed follows how hard somebody swings, and standing still is standing still
  const v = [0.4, 1, 1.5, 2, 2.5, 3, 3.6].map((r) => pace(r)); assert.ok(v[0] === 0 && v[1] === 0 && v.at(-1) === 1, String(v)); for (let i = 2; i < v.length; i++) assert.ok(v[i] > v[i - 1], 'faster arms and legs, faster hero');
  const d = [1.6, 2.2, 3.4].map((run) => play(mod, { who: [(G) => (G.phase === 'green' ? { run } : idle), nobody] }).G.p[0]); assert.ok(d[1].d > d[0].d * 1.35, `${d[0].d} ${d[1].d}`); assert.ok(d[2].done && d[2].done < 48, `sprinting takes ${d[2].done}`);
}
const until = (G, phase, inp) => { for (let i = 0; G.phase !== phase && i < 9999; i++) { G.update(1 / 60, inp(G)); } assert.equal(G.phase, phase); }, fresh = (o = {}) => new Game({ rand: () => 0.5, ...o });
{ // the exact edge of what the owl sees: arms, and legs too
  for (const [move, seen] of [[{ drift: RULE.limit - 0.01 }, false], [{ drift: RULE.limit + 0.01 }, true], [{ stray: RULE.legs - 0.01 }, false], [{ stray: RULE.legs + 0.01 }, true]]) {
    const G = fresh(); until(G, 'watch', () => [idle, idle]); G.p[0].d = 50; G.p[0].caught = 1; for (let i = 0; i < 20; i++) G.update(1 / 60, [idle, idle]); G.update(1 / 60, [{ ...idle, ...move }, idle]); assert.equal(G.p[0].caught, seen ? 2 : 1, JSON.stringify(move));
    for (let i = 0; i < 100; i++) G.update(1 / 60, [idle, idle]); assert.ok(Math.abs(G.p[0].d - (seen ? 50 - RULE.blow : 50)) < 0.2, `now at ${G.p[0].d}`); assert.equal(G.p[1].caught, 0);
  }
  const G = fresh(); until(G, 'turn', () => [idle, idle]); for (let i = 0; i < 40; i++) G.update(1 / 60, [{ ...idle, run: 3, drift: 2 }, idle]); assert.equal(G.p[0].caught, 0, 'there is time to stop'); assert.ok(G.p[0].d > 1, 'and who dares gains ground');
  until(G, 'watch', () => [idle, idle]); G.update(1 / 60, [{ ...idle, drift: 2 }, idle]); assert.equal(G.p[0].caught, 0, 'a reading from before the red light does not count');
}
{ // somebody walks out of the picture on red: nobody is judged then. Who stays away does not protect the others from the next red light
  const G = fresh(), gone = { ...idle, live: false, run: 0 }; until(G, 'watch', () => [idle, idle]); for (let i = 0; i < 9; i++) G.update(1 / 60, [idle, idle]); G.update(1 / 60, [idle, gone]); for (let i = 0; i < 30; i++) G.update(1 / 60, [{ ...idle, drift: 1 }, { ...idle, drift: 1 }]); assert.deepEqual(G.p.map((p) => p.caught), [0, 0]);
  until(G, 'green', () => [idle, gone]); G.p[0].d = 50; until(G, 'watch', () => [idle, gone]); for (let i = 0; i < 9; i++) G.update(1 / 60, [idle, gone]); G.update(1 / 60, [{ ...idle, drift: 1 }, gone]); assert.deepEqual(G.p.map((p) => p.caught), [1, 0]);
}
{ // on red nobody gains ground: not by trembling below the limit, not by walking back into the picture and running
  const G = fresh(), gone = { ...idle, live: false, run: 0 }; until(G, 'watch', () => [G.phase === 'green' ? idle : gone, idle]); G.p.forEach((p) => (p.d = 30)); until(G, 'green', () => [G.pt < 0.2 ? gone : { ...idle, run: 3, drift: 3 }, { ...idle, run: 3, drift: 3 }]); assert.ok(G.p.every((p) => p.d < 30.1 && !p.caught), 'comes back and runs');
  until(G, 'watch', () => [idle, idle]); G.p.forEach((p) => (p.d = 30)); until(G, 'green', () => [{ ...idle, run: 1.3, drift: RULE.limit - 0.02 }, idle]); assert.ok(G.p[0].d < 30.1 && !G.p[0].caught, `trembling gains ${(G.p[0].d - 30).toFixed(1)} m`);
}
{ // the finish: who is home may dance on red. When time runs out in the air, the place of landing counts, and they do land. Two arriving together share the place
  const G = fresh(), run = { ...idle, run: 3 }; until(G, 'watch', () => [run, idle]); G.p[0].d = RULE.length - 0.1; for (let i = 0; i < 60; i++) G.update(1 / 60, [{ ...idle, drift: i > 9 ? 2 : 0 }, idle]); assert.ok(G.p[0].done && !G.p[0].caught && G.p[0].d > RULE.length, `${G.p[0].caught} ${G.p[0].d}`);
  const H = fresh(); until(H, 'watch', () => [idle, idle]); H.p[0].d = 50; H.p[1].d = 45; H.p[0].caught = 1; H.left = 0.3; let r; for (let i = 0; i < 130; i++) { H.update(1 / 60, [{ ...idle, drift: i > 9 ? 2 : 0 }, idle]); if (H.over) r ??= H.result(); } assert.ok(!H.p[0].out && Math.abs(H.p[0].d - (50 - RULE.blow)) < 0.01, `still in the air at ${H.p[0].d}`); assert.equal(r.winner, 1);
  const T = fresh({ seats: 3 }); [40, 40.05, 44].forEach((t, i) => Object.assign(T.p[i], { d: 111, done: t })); assert.equal(T.result().winner, null); assert.equal(T.result().big, '1 : 1 : 3');
}
{ // one hand waving a phone moves a lot and runs little: the cue says why
  const G = fresh(); until(G, 'yellow', () => [{ ...idle, run: 3 }, idle]); until(G, 'green', () => [idle, idle]); for (let i = 0; i < 120; i++) G.update(1 / 60, [{ ...idle, run: 1.3, energy: 1.9 }, idle]); assert.equal(G.cue(0)?.word, 'Vung cả hai tay!');
  const N = fresh(), low = { ...idle, run: 1, hand: { L: { seen: false }, R: { seen: false } } }; until(N, 'yellow', () => [{ ...idle, run: 3 }, idle]); until(N, 'green', () => [idle, idle]); for (let i = 0; i < 120; i++) N.update(1 / 60, [low, idle]); assert.equal(N.cue(0)?.word, 'Vung tay cao hơn!', 'close to the laptop, both hands under the picture');
  const quick = (sec) => { const H = fresh(); until(H, 'watch', () => [idle, idle]); for (let i = 0; i < 90 && H.phase === 'watch'; i++) H.update(1 / 60, [{ ...idle, run: i > 30 && i < 30 + sec * 60 ? 6 : 0.6 }, idle]); return H.p[0].caught; }; assert.equal(quick(0.12), 0, 'one bad picture of a hand is no running'); assert.equal(quick(0.9), 1, 'running on is');
  const O = fresh(); until(O, 'green', () => [idle, idle]); O.p[0].d = RULE.length - 0.1; for (let i = 0; i < 60 && O.p[0].done === null; i++) O.update(1 / 60, [{ ...idle, run: 3 }, idle]); assert.ok(O.p[0].done !== null); until(O, 'watch', () => [idle, idle]); for (let i = 0; i < 100 && O.phase === 'watch'; i++) O.update(1 / 60, [{ ...idle, live: i % 60 < 30 }, { ...idle, drift: i > 40 ? 1 : 0 }]); assert.equal(O.p[1].caught, 1, 'who is home and walks in and out of the picture does not blind the owl');
}
{ // who never stands still is blown back further every time, and does not get far
  const rude = () => { let n = 0; return () => ({ run: 3.2, energy: 2, drift: (n += 0.02), stray: 0, mark: () => { n = 0; } }); }, q = play(mod, { who: [rude(), bot(mod, 0.5)], seed: 2 }).G.p; assert.ok(q[0].caught >= 6 && q[0].d < q[1].d - 15, `${q[0].caught} times, ${q[0].d.toFixed(0)} m against ${q[1].d.toFixed(0)}`);
}
{ // the flock: many, at different speeds, some seen on every red, some home before the end; all of them ranked together with the players
  let gate = 0, post = 0, meet = 0; const q = [1, 2, 3, 4, 5, 6].map((seed) => play(mod, { solo: true, seed, who: [bot(mod, 0.6, seed), bot(mod, 0.6, seed + 9)], watch: (G) => { if (((G.t * 60) | 0) % 60) return; const r = G.all.map((x) => G.place(x)); assert.ok(Math.min(...r) === 1 && Math.max(...r) <= RULE.field); for (const x of G.all) assert.ok(x.d > -4 && x.d < RULE.length + 6 && Math.abs(x.x) < 7.6, `${x.d} ${x.x}`); for (const n of G.npc) { if (Math.abs(n.d - G.p[0].d) < 1 && G.t > 3) near.push(Math.abs(n.x - G.p[0].x)); if (RULE.gates.some((d) => Math.abs(n.d - d) < 0.4) && !n.out) { gate++; if (Math.abs(Math.abs(n.x) - RULE.post) < 0.6) post++; } for (const o of G.npc) if (o.id < n.id && !o.out && !n.out && n.v && Math.abs(o.d - n.d) < 0.45 && Math.abs(o.x - n.x) < 0.45) meet++; } } }));
  assert.equal(q[0].G.all.length, RULE.field); for (const g of q) { const d = g.G.npc.map((n) => n.d).sort((a, b) => a - b); assert.ok(d.at(-1) - d[0] > 35, 'quick and slow ones'); assert.ok(g.n('oops') >= 5, `${g.n('oops')} seen`); } log('nearest villager to a player', Math.min(...near).toFixed(2)); assert.ok(near.filter((x) => x < 0.9).length < near.length * 0.05, 'they do not run through the players'); log('at a gate', gate, 'in a post', post, 'in each other', meet); assert.ok(gate > 60 && post < gate * 0.05, `${post} of ${gate} run through a post`); assert.ok(meet < 160, `${meet} pairs in one place`);
  { let turns = 0; const m = new Map(); play(mod, { solo: true, seed: 3, who: [bot(mod, 0.6, 3), bot(mod, 0.6, 12)], watch: (G) => { for (const q of G.npc) { const l = m.get(q) ?? { x: q.x, s: 0, t: -9 }, v = (q.x - l.x) * 60; if (Math.abs(v) > 0.15) { if (v * l.s < 0) { turns += G.t - l.t < 0.25; l.t = G.t; } l.s = v; } l.x = q.x; m.set(q, l); } } }); log('quick turns to the side', turns); assert.ok(turns < 150, `the villagers tremble ${turns} times`); }
  let alone = 0, n = 0; for (const seed of [1, 2, 3, 4]) play(mod, { solo: true, seed, who: [bot(mod, 0.95, seed), bot(mod, 0.5, seed + 9)], watch: (G) => { const p = G.p[0]; if (p.done === null && G.t > 5) { n++; alone += G.npc.filter((q) => Math.abs(q.d - p.d) < 9).length < 3; } } }); log('a strong player alone', (alone / n).toFixed(2)); assert.ok(alone / n < 0.12, `nobody near a strong player ${(alone / n).toFixed(2)} of the time`);
}
{ // three players: names, ranks and one winner; the last ten seconds start when the first one is home
  const N = 40, won = [0, 0, 0]; for (let k = 1; k <= N; k++) { const q = play(mod, { seed: k, who: [0, 1, 2].map((i) => bot(mod, 0.6, k * 5 + i)) }); if (q.r.winner !== null) won[q.r.winner]++; const h = q.G.hud(); assert.ok(h.a && h.b && h.c); if (q.r.winner !== null) assert.equal(q.G.place(q.G.p[q.r.winner]), Math.min(...q.G.p.map((p) => q.G.place(p)))); const f = q.log.find((e) => e.k === 'finish'); if (f) assert.ok(q.t - f.at <= RULE.last + 0.1); } log('three equals', won); assert.ok(won.every((n) => n >= N * 0.15), String(won));
}
{ // the better one wins, equals share, and the handicap gives a child a real chance without handing it over
  const rate = (a, b, n, aid) => { let w = 0; for (let k = 1; k <= n; k++) w += play(mod, { seed: k, aid, who: [bot(mod, a, k * 3), bot(mod, b, k * 3 + 1)] }).r.winner === 0; return w / n; }, strong = rate(0.95, 0.5, 30), even = rate(0.6, 0.6, 120), child = rate(0.35, 0.8, 40, [1, 0, 0]); log('strong', strong, 'even', even, 'child with help', child); assert.ok(strong >= 0.75); assert.ok(even > 0.36 && even < 0.62, String(even)); assert.ok(child > 0.2 && child < 0.75, String(child));
  let top = 0; const nap = [1, 2, 3, 4].map((seed) => play(mod, { seed, aid: [1, 0, 0], who: [(G) => (G.t > 27 && G.phase === 'green' ? { run: 3 } : idle), bot(mod, 0.8, seed)], watch: (G) => (top = Math.max(top, G.p[0].v)) }).r.winner); log('sleeps 27 s with full help', nap, 'top speed', top.toFixed(1)); assert.ok(top < 12 && nap.filter((w) => w === 0).length < 2, `${nap} ${top}`);
}
{ // keys: hammering is quicker than holding, and both beat random keys
  const go = (G) => G.phase === 'green' || (G.phase === 'yellow' && G.pt < 0.4), solo = (who) => avg([1, 2, 3, 4, 5, 6].map((seed) => play(mod, { solo: true, seed, who: [who(seed), bot(mod, 0.6, seed)] }).r.value)), tap = (hz) => () => { let t = 0; return typist(mod, (G, i, dt) => { t += dt; return go(G) && (t * hz) % 1 < 0.5 ? 'lr'[Math.floor(t * hz) % 2] : ''; }); };
  const v = { mash: solo((k) => masher(mod, k)), hold: solo(() => typist(mod, (G) => (go(G) ? 'u' : ''))), four: solo(tap(4)), six: solo(tap(6)) }; log('keys', v); assert.ok(v.mash < v.hold * 0.9 && v.hold < v.four && v.four < v.six, JSON.stringify(v));
}
// People. They see the light 0.28 s late, stop on yellow, and stand there out of breath: shoulders 3.5 cm to each side on feet that stay where they are, hands and chest going up and down
const pant = (s, tall = 1) => { const lean = (0.035 / 1.34 / tall) * Math.sin(s * 2.2), y = -0.75 + 0.06 * Math.sin(s * 5); return A.hands(-0.35, y, 0.35, y, { lean, x: 0.84 * tall * lean, down: 0.01 * (1 + Math.sin(s * 5)) }); };
const runner = (rate, amp = 1, legs = 1, brave = 0.45, tall = 1) => { let ph = 0, last = 0, k = 0; return (G, i, s) => { const dt = s - last, on = (G.phase === 'green' && G.pt > 0.28) || (G.phase === 'yellow' && G.pt < brave); last = s; k += (on - k) * Math.min(1, dt * 9); if (on) ph += dt; return k > 0.03 ? A.running(ph + i * 0.13, rate, amp * k, legs) : pant(s, tall); }; };
const TRIO = { trio: { cam: { aspect: 16 / 9 }, body: { z: 3 }, apart: 0.45 }, close: { cam: { aspect: 16 / 9 }, body: { z: 2.4 }, apart: 0.36 }, tilted: { cam: { aspect: 16 / 9, height: 0.95, tilt: 0.12 }, body: { z: 2.8 }, apart: 0.42 } };
for (const [name, room] of [...Object.entries(A.ROOMS), ...Object.entries(TRIO)]) {
  const n = name in TRIO ? 3 : 2, run = (f, seed = 3) => people(mod, Array.from({ length: n }, f), { room, seed }).G.p, tall = room.body?.tall, slow = run(() => runner(1.9, 0.7, 1, 0.45, tall)), fast = run(() => runner(3.4, 1, 1, 0.45, tall)), still = run(() => () => A.wait()), wild = run(() => (G, i, s) => A.running(s + i * 0.13, 3.4)), m = (p) => p.map((x) => `${x.d.toFixed(0)}m/${x.caught}`).join(' ');
  log(name.padEnd(8), 'slow', m(slow), ' fast', m(fast), fast.map((p) => p.done?.toFixed(0)).join(' '), ' standing', m(still), ' never stops', m(wild)); for (const p of fast) assert.ok(p.done && !p.caught, `${name}: fast runners get home unseen (${m(fast)})`); for (const p of slow) assert.ok(p.d > 40 && p.d < RULE.length * 0.8 && !p.caught, `${name}: a slow swing is slow ${m(slow)}`);
  for (const p of still) assert.ok(p.d < 9 && !p.caught, `${name}: standing still ${m(still)}`); for (const p of wild) assert.ok(p.caught >= 6 && p.d < 60, `${name}: never stopping ${m(wild)}`);
}
{ // quick small fists that never rest are seen, although they cross their starting place all the time
  const p = people(mod, [0, 1].map(() => (G, i, s) => { const k = 0.3 * Math.sin(s * 20 + i); return A.hands(-0.45, -0.5 + k, 0.45, -0.5 - k); }), { room: A.ROOMS.seated, seed: 3 }).G.p, m = p.map((x) => `${x.d.toFixed(0)}m/${x.caught}`).join(' '); log('quick fists', m); assert.ok(p.every((x) => x.caught >= 6 && x.d < 60), m);
}
{ // three side by side, each at their own speed: nobody runs on somebody else's legs
  const p = people(mod, [runner(3.6), runner(1.9, 0.7), () => A.wait()], { room: TRIO.trio, seed: 5 }).G.p; log('three different', p.map((x) => x.d.toFixed(0))); assert.ok(p[0].done && p[1].d > 15 && p[1].d < 90 && p[2].d < 9, p.map((x) => x.d.toFixed(0)).join(' '));
}
console.log('xanh tests passed');
