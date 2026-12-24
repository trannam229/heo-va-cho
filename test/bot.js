// Paste into the console at /?debug: a stick person plays a whole game through the real pose pipeline.
// bot('ski'|'dance', mode, skill 0..1). Rendering is stubbed, so a run takes seconds.
window.bot = (game = 'ski', mode = 'classic', skill = 1) => {
  const v = veo, A = 4 / 3, real = v.renderer.render, w = 0.2; v.pick(game, mode); v.quality = 0; v.renderer.render = () => {}; v.camera.on = true;
  const REST = { arms: { L: { a: -0.1, b: 0 }, R: { a: 0.1, b: 0 } }, c: 0 };
  const person = (dx, dy, pose) => { const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 })), at = (i, x, y) => (lm[i] = { x: 1 - (0.45 * A + dx * w + x) / A, y: 0.4 + dy * w + y, visibility: 1 });
    at(0, 0, -0.17); for (const [k, s, i] of [['L', -1, 11], ['R', 1, 12]]) { const { a, b } = pose.arms[k], x = (s * w) / 2, ex = x + Math.sin(a) * 0.15, ey = Math.cos(a) * 0.15; at(i, x, 0); at(i + 2, ex, ey); at(i + 4, ex + Math.sin(b) * 0.15, ey + Math.cos(b) * 0.15); } return lm; };
  let t = performance.now() / 1000, n = 0, hop = -9, last, dy = 0; const log = [], fails = new Map(); v.setState('lobby');
  const tick = () => { t += 1 / 30; n++; const S = v.S, D = v.D; let dx = 0, want = 0, pose = v.state === 'lobby' && n > 60 ? v.POSES.up : REST;
    if (v.state === 'run') { const p = S.p, near = (k, m) => S.items.find((o) => (k.includes(o.k) || (k === 'gate' && o.gate)) && !o.done && o.d - S.d > -1 && o.d - S.d < m); let u = 0;
      const r = near(['rock', 'buffalo'], 40), g = near('gate', 60), wall = near(['wall'], S.v * 1.2); if (r) { const x = r.now ?? r.u; u = x > 0 ? x - 3.6 : x + 3.6; } if (g) u = g.u; const next = near(['wall'], 90); if (next) u = next.hole; for (const b of S.balls) if (Math.abs(p.u - b.u) < 3.2) u = b.u > 0 ? b.u - 3.8 : b.u + 3.8;
      dx = u / 7 / 0.85; dx += Math.sign(dx) * 0.08; if (near(['log'], S.v * 0.45) && t - hop > 1.2) hop = t; const q = t - hop; if (q < 0.45) dx += 0, (dy = -0.9 * Math.sin((Math.PI * q) / 0.45)); else if (near(['arch'], S.v * 0.6)) want = 0.7;
      if (wall) { if (!fails.has(wall)) fails.set(wall, Math.random() < skill); if (fails.get(wall)) { pose = v.POSES[wall.pose]; want = pose.c; } } if (p.big && p.air) pose = v.POSES[['up', 'wide', 'upR'][p.done.length % 3]]; }
    if (v.state === 'dance' && D) for (const m of D.notes) for (const h of m.hits) if (!m.show && D.beat > h.at - 0.25 && D.beat < h.at + m.every - 0.25) { if (!fails.has(m)) fails.set(m, Math.random() < skill); if (fails.get(m)) { pose = h.pose; want = pose.c; } }
    if (t - hop >= 0.45) dy += (want - dy) * 0.35; v.tracker.update([person(dx, dy, pose)], A, t); if (v.state !== last) log.push(`${(n / 30) | 0}s ${(last = v.state)}`); v.go(1 / 30, 1 / 30); };
  let i = 0; while (v.state !== 'results' && i++ < 12000) tick();
  v.renderer.render = real; v.camera.on = false; const S = v.S, D = v.D;
  return JSON.stringify({ mode, log: log.join(' '), shown: document.getElementById('rScore').textContent, stars: document.getElementById('stars').dataset.n, rows: [...document.querySelectorAll('#rows dd')].map((e) => e.textContent).join(' | '), hits: S.hits, photos: S.photos.length, counts: D?.counts });
};
