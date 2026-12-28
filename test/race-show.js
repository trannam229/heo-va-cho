// Paste into the console at /?debug, or: await import('/test/race-show.js'); then raceShow('classic', 20) races 20 s with computer skiers and leaves the picture on screen.
// skill: how often each of them does the right thing, one number for each skier. until(racers): stop early
const { clamp } = await import('/js/pose.js');
export function steer(s, skill, press) { // one skier on keys, looking at what comes next
  const p = s.p, near = (f, max) => s.items.find((o) => !o.got && !o.done && o.d > s.d - 0.5 && o.d < s.d + max && f(o)), fine = (o) => (o.luck ??= Math.random()) < skill; let to = 0;
  const gate = near((o) => o.gate, 40), wall = near((o) => o.k === 'wall', 60), rock = near((o) => o.k === 'rock' || o.k === 'buffalo', 24), bell = near((o) => o.k === 'bell' && o.h < 1, 24), log = near((o) => o.k === 'log', s.v * 0.32), arch = near((o) => o.k === 'arch', 9), ball = s.balls.find((b) => b.d < s.d + 3 && Math.abs(b.u - p.u) < 2.6);
  if (bell) to = bell.u; if (rock && fine(rock)) { const x = rock.now ?? rock.u; if (Math.abs(to - x) < 2.6) to = x > 0 ? x - 3.4 : x + 3.4; } if (gate) to = fine(gate) ? gate.u : -gate.u; if (ball) to = ball.u + (ball.u > 0 ? -3.2 : 3.2);
  if (wall) { const h = wall.holes.reduce((a, b) => (Math.abs(b.u - p.u) < Math.abs(a.u - p.u) ? b : a)); to = h.u; if (wall.d - s.d < s.v * 0.4 && fine(wall) && !wall.hit) { wall.hit = true; press('u', true); } }
  p.drag = clamp((to - p.u) / 2, -1, 1); if (log && fine(log) && !p.air) press('u', true); press('d', !!arch && fine(arch));
  if (p.big && p.air && !p.trick && Math.random() < skill * 0.1) p.flick = ['up', 'wide', 'one', 'tuck'][(Math.random() * 4) | 0];
}
window.raceShow = async (mode, secs = 12, { n = 3, skill = [1, 0.8, 0.6], until } = {}) => {
  const v = veo, err = [], gaps = [], t0 = performance.now(); v.players = n; v.pick('ski', mode); v.begin(); v.go(3.7, 1 / 20); let left = secs;
  try { while (left > 0 && !['results', 'menu'].includes(v.state)) { if (v.state === 'run') v.racers.forEach((s, i) => { if (!s.done) steer(s, skill[i], (k, on) => (k === 'u' ? on && v.press('u', i) : (s.p.key[k] = +on))); }); v.go(1 / 30, 1 / 30); left -= 1 / 30; if (v.state === 'run') { const d = v.racers.map((s) => s.d); gaps.push(Math.max(...d) - Math.min(...d)); } if (until?.(v.racers)) break; if (performance.now() - t0 > 25000) { err.push('slow'); break; } } } catch (e) { err.push(String(e.stack).slice(0, 500)); }
  return { state: v.state, left: Math.round(left), ms: Math.round(performance.now() - t0), gap: [Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length), Math.round(Math.max(...gaps))], racers: v.racers.map((s) => ({ d: Math.round(s.d), v: Math.round(s.v), u: +s.p.u.toFixed(1), hits: s.hits, bells: s.bells, gates: s.gates, passed: s.passed, done: s.done, t: +s.time.toFixed(1) })), err };
};
// danceShow('cho', 20): the same for dancing. skill: how many of the moves each dancer hits
window.danceShow = async (mode, secs = 12, { n = 3, skill = [0.95, 0.7, 0.4] } = {}) => {
  const v = veo, err = [], t0 = performance.now(); v.players = n; v.pick('dance', mode); v.begin(); v.go(3.7, 1 / 20); let left = secs;
  try { while (left > 0 && v.state !== 'results') { if (v.state === 'dance') v.racers.forEach(({ dance: D }, i) => { for (const q of D.notes) for (const h of q.hits ?? []) if (!q.show && !h.tried && D.t > h.at * D.spb) { h.tried = true; if (Math.random() < skill[i]) v.press(h.pose.key, i); } }); v.go(1 / 30, 1 / 30); left -= 1 / 30; if (performance.now() - t0 > 25000) { err.push('slow'); break; } } } catch (e) { err.push(String(e.stack).slice(0, 500)); }
  return { state: v.state, left: Math.round(left), ms: Math.round(performance.now() - t0), dancers: v.racers.map((s) => ({ score: Math.round(s.score), combo: s.dance?.combo, counts: s.dance?.counts, level: s.dance?.level, lives: s.dance?.lives })), err };
};
// crowdLobby('ski', 'classic'): stick people walk in front of the simulated camera, raise their hands, and the one on the left raises both arms or leans while the others stand still.
window.crowdLobby = async (g, mode, { n = 3, secs = 6, stop = 'play' } = {}) => {
  const v = veo, A = 4 / 3, log = [], at = n === 3 ? [0.2, 0.5, 0.8] : n === 2 ? [0.3, 0.7] : [0.5]; let t = performance.now() / 1000; v.players = n; v.pick(g, mode); v.camera.on = true; v.tracker.calibrating = true; v.setState('lobby');
  const person = (x0, up, lean = 0) => { const lm = Array.from({ length: 33 }, () => ({ x: 1 - x0, y: 0.95, visibility: 1 })), put = (i, x, y) => (lm[i] = { x: 1 - (x0 * A + x) / A, y: 0.45 + y, visibility: 1 }); put(0, lean, -0.15); for (const [s, i] of [[-1, 11], [1, 12]]) { put(i, s * 0.075 + lean, 0); put(i + 2, s * 0.13 + lean, up ? -0.1 : 0.11); put(i + 4, s * 0.12 + lean, up ? -0.24 : 0.2); } return lm; };
  const see = (sec, f) => { for (let i = 0; i < sec * 24; i++) { t += 1 / 24; v.tracker.update(at.map(f), A, t); v.go(1 / 24, 1 / 24); const x = v.state + (v.state === 'lobby' ? ': ' + document.getElementById('lobbyMsg').textContent : '') + (document.getElementById('stepIn').hidden ? '' : ' [step in]'); if (log.at(-1) !== x) log.push(x); } };
  see(2, (x) => person(x, false)); if (stop === 'lobby') return log; see(1.6, (x) => person(x, true)); see(5, (x) => person(x, false)); see(secs, (x, i) => person(x, g === 'dance' && !i, g === 'ski' && !i ? -0.06 : 0));
  return { log, u: v.racers.map((s) => +s.p.u.toFixed(1)), body: v.S.body, up: v.tracker.bodies.slice(0, n).map((b) => b.handsUp) };
};
// danceCam([0, 1, 0]): dancing in front of the camera, where only the dancers marked 1 make the moves. Nobody may get points for what somebody else does.
window.danceCam = (who = [0, 1, 0], secs = 20, mode = 'cho') => {
  const v = veo; v.camera.on = true; v.players = who.length; v.pick('dance', mode); v.begin(); const down = { L: { a: 0, b: 0 }, R: { a: 0, b: 0 } };
  for (let i = 0; i < secs * 24; i++) { v.tracker.bodies.forEach((b, w) => { const D = v.racers[w].dance, h = who[w] && D?.notes.filter((n) => !n.show).flatMap((n) => n.hits ?? []).find((h) => D.t > h.at * D.spb - 0.05 && D.t < h.at * D.spb + 0.3); Object.assign(b, { present: true, lastSeen: Infinity, arms: h ? h.pose.arms : down, crouch: h ? h.pose.c ?? 0 : 0 }); }); v.go(1 / 24, 1 / 24); }
  const r = v.racers.map((s) => ({ score: Math.round(s.score), counts: s.dance?.counts, level: s.dance?.level, lives: s.dance?.lives })); for (const b of v.tracker.bodies) b.lastSeen = -1e9; v.camera.on = false; return r;
};
