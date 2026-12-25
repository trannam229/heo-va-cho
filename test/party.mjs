// Shared by the party-game tests: plays whole rounds without a screen, with computer players, with keys, or with simulated people in front of a simulated camera.
import assert from 'node:assert/strict';
import { idle } from '../js/moves.js';
import { PARTY } from '../js/party/list.js';
import { clean } from '../api/_board.mjs';
import { rand } from './human.mjs';
import { Room } from './acts.mjs';
export const seeded = (s) => rand(s).u, DT = 1 / 60;
// who: for each player a function (G, i, dt) => partial inputs. Returns the finished game and every event it sent.
export function play(mod, { solo = false, seed = 1, who, max = 240, watch, aid } = {}) { // three functions in `who`: a game for three
  const r = seeded(seed), G = new mod.Game({ solo, rand: r, aid, seats: who.length }), log = []; let t = 0;
  while (!G.over && t < max) { const inputs = who.map((f, i) => ({ ...idle(), ...f(G, i, DT) })); G.update(DT, inputs); for (const e of G.take()) log.push({ ...e, at: t }); sane(G); watch?.(G, t); t += DT; }
  assert.ok(G.over, 'the round ends'); return { G, log, t, r: G.result(), n: (k) => log.filter((e) => e.k === k).length };
}
export const bot = (mod, skill, seed = 7) => { const b = new mod.Bot({ skill, rand: seeded(seed) }); return (G, i, dt) => b.input(G, i, dt); };
export const nobody = () => ({});
export const typist = (mod, f) => { const K = { l: 0, r: 0, u: 0, d: 0, hits: [] }, mem = {}; return (G, i, dt) => { const want = f(G, i, dt) ?? ''; K.hits = [...want].filter((k) => !K[k]); for (const k of 'lrud') K[k] = want.includes(k) ? 1 : 0; return mod.keys(K, dt, mem, G); }; }; // f says which keys are held down right now, such as 'l' or 'ud'
export const masher = (mod, seed = 5) => { const r = seeded(seed); let held = '', t = 0; return typist(mod, (G, i, dt) => { if ((t -= dt) < 0) { t = 0.05 + r() * 0.12; held = 'lrud'[(r() * 4) | 0]; } return held; }); };
function sane(G) { const h = G.hud(); for (const v of Object.values(h)) assert.ok(!/NaN|undefined|null|Infinity/.test(String(v)), `hud ${JSON.stringify(h)}`); for (let i = 0; i < G.seats; i++) { const c = G.cue?.(i); if (c) assert.ok(c.icon && c.word, 'cue has an icon and a word'); } }
// People in front of a camera. act: for each player (G, i, s) => a pose from acts.mjs. The game sees them through the real tracker, late and noisy.
export function people(mod, act, { room = {}, solo = false, seed = 1, max = 240, watch, botSkill = 0.6, aid } = {}) {
  const R = new Room({ ...room, seed, players: solo ? 1 : act.length }), G = new mod.Game({ solo, rand: seeded(seed), aid, seats: solo ? 2 : act.length }), log = [], b = solo && bot(mod, botSkill, seed + 3); let t = 0;
  while (!G.over && t < max) R.run(1 / R.fps, (s, i) => act[i](G, i, t), (s, inp) => { const N = Math.max(1, Math.round(60 / R.fps)); for (let k = 0; k < N; k++) { const now = inp.map((q) => (k ? { ...q, ev: [] } : q)); if (solo) now[1] = { ...idle(), ...b(G, 1, 1 / R.fps / N) }; G.update(1 / R.fps / N, now); G.take().forEach((e) => log.push({ ...e, at: t })); } sane(G); watch?.(G, t, inp); t += 1 / R.fps; });
  assert.ok(G.over, 'the round ends'); return { G, log, t, r: G.result(), n: (k) => log.filter((e) => e.k === k).length };
}
// Every game must pass this, whatever it is about.
export function basics(id, mod) {
  const P = PARTY[id]; assert.ok(P, 'is on the menu'); for (const k of ['Game', 'Bot', 'keys']) assert.equal(typeof mod[k], 'function', `exports ${k}`);
  const shape = (r, solo) => { assert.ok(Number.isFinite(r.value) && r.value >= 0 && r.value <= 20000, `value ${r.value}`); assert.ok([1, 2, 3].includes(r.stars)); assert.ok(typeof r.big === 'string' && r.big.length <= 12, `big "${r.big}" fits`); assert.ok(r.rows.length >= 2 && r.rows.length <= 6 && r.rows.every((x) => x.length === 2)); assert.ok(r.stats.length >= 2 && r.stats.length <= 3 && r.stats.every(([a, b]) => String(a).length <= 7 && b.length <= 16), JSON.stringify(r.stats)); assert.ok(!/NaN|undefined/.test(JSON.stringify(r)), JSON.stringify(r)); assert.ok(P.kind === 'coop' ? r.winner === null : [0, 1, null].includes(r.winner)); if (solo && r.value) assert.ok(clean({ m: id, v: r.value, n: 'x', h: 0, id: '00000000-0000-4000-8000-000000000000', pid: '00000000-0000-4000-8000-000000000001' }), 'the board takes it'); };
  const good = [1, 2, 3].map((seed) => play(mod, { solo: true, seed, who: [bot(mod, 0.95, seed), bot(mod, 0.6, seed + 9)] })); good.forEach((q) => { shape(q.r, true); assert.ok(q.t >= 25 && q.t <= 110, `a round lasts ${q.t.toFixed(0)} s`); });
  const none = play(mod, { solo: true, who: [nobody, bot(mod, 0.6)] }); shape(none.r, true); const mash = play(mod, { solo: true, who: [masher(mod), bot(mod, 0.6)] }); shape(mash.r, true); const empty = play(mod, { who: [nobody, nobody] }); shape(empty.r); const away = play(mod, { who: [() => ({ live: false, arms: null }), bot(mod, 0.6)] }); shape(away.r);
  const avg = good.reduce((a, q) => a + q.r.value, 0) / good.length; assert.ok(avg > mash.r.value * 1.15, `a good player (${avg.toFixed(0)}) beats random keys (${mash.r.value})`); assert.ok(avg > none.r.value * 2, `doing nothing (${none.r.value}) must not pay (${avg.toFixed(0)})`); return { good: Math.round(avg), mash: mash.r.value, none: none.r.value, secs: Math.round(good[0].t) };
}
export { assert, idle };
