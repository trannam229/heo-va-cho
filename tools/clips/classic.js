// The ski run. rig() runs in the page: a stick person in front of the simulated camera (as in test/bot.js) steers the hero over obstacles that are put where the picture needs them.
// me: where that person goes. x: metres beside the middle of the track, c: crouch 0..1, l and r: arms in degrees outward from hanging. hop() jumps. at(d): the skis are d metres past the start of the clip. The lens is a little longer than in the game, because the clips are shown small.
export function rig(mode, hero, from, items, run = 26) {
  const v = veo, A = 4 / 3, w = 0.2, RAD = Math.PI / 180, me = (window.me = { x: 0, c: 0, l: [6, 0], r: [6, 0], now: { x: 0, c: 0, l: [6, 0], r: [6, 0] }, jump: 9 }); let t = performance.now() / 1000;
  window.hop = () => { me.jump = 0; }; window.at = (d) => v.S.d > from + d; v.tracker.expire = () => {}; // the film runs slower than the clock
  const see = (dt) => { const n = me.now, k = 1 - Math.exp(-13 * dt); t += dt; me.jump += dt; for (const j of ['x', 'c']) n[j] += (me[j] - n[j]) * k; for (const j of ['l', 'r']) n[j] = n[j].map((a, i) => a + (me[j][i] - a) * k);
    const steer = n.x / 7, dx = steer / 0.85 + Math.sign(steer) * Math.min(0.08, Math.abs(steer)), dy = me.jump < 0.45 ? -0.9 * Math.sin((Math.PI * me.jump) / 0.45) : n.c * 0.7, lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 })), put = (i, x, y) => (lm[i] = { x: 1 - (0.5 * A + dx * w + x) / A, y: 0.42 + dy * w + y, visibility: 1 });
    put(0, 0, -0.17); for (const [s, i, [a, b]] of [[-1, 11, n.l], [1, 12, n.r]]) { const x = (s * w) / 2, ex = x + s * Math.sin(a * RAD) * 0.15, ey = Math.cos(a * RAD) * 0.15; put(i, x, 0); put(i + 2, ex, ey); put(i + 4, ex + s * Math.sin(b * RAD) * 0.15, ey + Math.cos(b * RAD) * 0.15); } v.tracker.update([lm], A, t); };
  v.choose(hero); v.cam.zoom = 1.3; v.pick('ski', mode); v.camera.on = true; v.begin(); while (v.state !== 'run') { see(1 / 20); v.go(1 / 20, 1 / 20); }
  v.S.items.forEach((o) => o.m && v.scene.remove(o.m)); v.S.wall = null; v.S.items = items.map((o) => ({ ...o, d: from + o.d })).sort((a, b) => a.d - b.d); v.S.from = 0; v.jump(from - run); v.S.v = 21; const go = v.go; v.go = (s, dt) => { see(s); go(s, dt); }; window.roll = (act) => { while (v.S.d < from) { act?.(); v.go(1 / 30, 1 / 60); } };
}
export const film = (setup) => ({ toString: () => `async setup() { ${rig} await (${setup})(); }` });
export const bells = (d, n, u, h = () => 0, gap = 3.2) => Array.from({ length: n }, (_, i) => ({ k: 'bell', d: d + i * gap, u: u(i / (n - 1)), h: h(i / (n - 1)) }));
const put = (items) => JSON.stringify(items);

export default {
  'classic-1': { secs: 2.4, speed: 0.72, poster: 2.05, setup: film(`() => { rig('classic', 0, 300, ${put([{ k: 'rock', d: 14, u: 0 }, ...bells(8, 4, () => 3.6), { k: 'buffalo', d: 37, u: 5.6, dir: -1 }, ...bells(29, 5, () => -3.2)])}); roll(); }`), each(t) { me.x = at(17) ? -3.4 : at(0) ? 3.6 : 0; } },
  'classic-2': { secs: 2.2, speed: 0.62, poster: 1.1, setup: film(`() => { rig('classic', 0, 330, ${put([{ k: 'log', d: 15 }, ...bells(8, 5, () => 0, (x) => 1.7 * Math.sin(Math.PI * x))])}); roll(); }`), each(t) { if (at(7) && !me.done) { me.done = true; hop(); } } },
  'classic-3': { secs: 2.2, speed: 0.62, poster: 1.1, setup: film(`() => { rig('classic', 0, 400, ${put([{ k: 'arch', d: 16 }])}); roll(); }`), each(t) { me.c = at(4) && !at(20) ? 1 : 0; } },
  'classic-4': { secs: 3, speed: 0.9, poster: 1.05, setup: film(`() => { rig('classic', 0, 330, ${put([{ k: 'ramp', d: 0 }, ...bells(14, 7, () => 0, (x) => 2.6 + 4.2 * Math.sin(Math.PI * Math.min(1, x * 1.1)), 4)])}); roll(); }`), each(t) { const n = veo.S.p.done.length; me.l = me.r = !at(10) ? [6, 0] : n < 1 ? [168, 176] : [90, 90]; } },
};
