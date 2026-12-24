// Paste into the console at /?debug: a stick person plays a whole run through the real pose pipeline.
window.bot = () => {
  const v = veo, A = 4 / 3, real = v.renderer.render; v.quality = 0; v.renderer.render = () => {}; v.camera.on = true;
  const person = (cx, dx, dy, arms) => { const w = 0.2, lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 })), at = (i, x, y) => (lm[i] = { x: 1 - (cx * A + dx * w + x) / A, y: 0.4 + dy * w + y, visibility: 1 });
    const h = { down: [0.03, 0.3], up: [0.02, -0.35], wide: [0.3, 0] }, l = h[arms === 'one' ? 'down' : arms], r = h[arms === 'one' ? 'up' : arms]; at(0, 0, -0.17); at(11, -w / 2, 0); at(12, w / 2, 0); at(13, -w / 2 - l[0] / 2, l[1] / 2); at(15, -w / 2 - l[0], l[1]); at(14, w / 2 + r[0] / 2, r[1] / 2); at(16, w / 2 + r[0], r[1]); return lm; };
  const spots = [0.4], hop = spots.map(() => -9); let t = performance.now() / 1000, n = 0; const seen = new Set(), log = [];
  v.setState('lobby');
  const tick = () => { t += 1 / 30; n++; const S = v.S, running = v.state === 'run';
    v.tracker.update(spots.map((cx, i) => { let dx = 0, dy = 0, arms = 'down'; if (v.state === 'lobby') arms = n > 60 ? 'up' : 'down';
      if (running) { const p = S.p, near = (k, m) => S.items.find((o) => k.includes(o.k) && o.d - S.d > -1 && o.d - S.d < m); let u = 0;
        const r = near(['rock', 'buffalo'], 40); if (r) { const x = r.now ?? r.u; u = x > 0 ? x - 3.6 : x + 3.6; } for (const b of S.balls) if (Math.abs(p.u - b.u) < 3.2) u = b.u > 0 ? b.u - 3.8 : b.u + 3.8;
        dx = u / 7 / 0.85; dx += Math.sign(dx) * 0.08; if (near(['log'], S.v * 0.45) && t - hop[i] > 1.2) hop[i] = t; const q = t - hop[i]; if (q < 0.45) dy = -0.9 * Math.sin(Math.PI * q / 0.45);
        if (near(['arch'], S.v * 0.6)) dy = 0.7; if (p.big && p.air) arms = ['up', 'wide', 'one'][p.done.length % 3]; }
      return person(cx, dx, dy, arms); }), A, t); if (v.state !== seen.last) log.push(`${n / 30 | 0}s ${(seen.last = v.state)}`); v.go(1 / 30, 1 / 30); };
  let i = 0; while (v.state !== 'results' && i++ < 9000) tick();
  v.renderer.render = real; v.camera.on = false; const S = v.S;
  return JSON.stringify({ log, d: S.d | 0, realTime: S.time | 0, score: S.score | 0, bells: S.bells, tricks: S.tricks, hits: S.hits, photos: S.photos.length, top: S.top * 3.6 | 0 });
};
