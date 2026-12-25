// PHẬP! on its own page. One hand holds the bow, the other pulls the string: three slides, one for each hand and one for letting go.
// left: seconds still on the clock (the later, the darker, with lanterns and kites). shots: { k: kind, x, y: where it is, turn: [from, to] when the bow swings onto it, pull: [from, to] when the string goes back, loose: when the arrow flies }, in seconds of film.
// The lens is longer than in the game (zoom), and closes in on the target after a shot, with the target a little to the right of the bow: on a slide the hit must be big.
const Async = (async () => {}).constructor, range = (left, shots, { zoom = [1.6, 2.3], start = [0, 0.1], speed = 0.8, ...more }) => ({ page: 'cung.html', speed, ...more,
  setup: new Async(`await import('/test/shoot.js'); phap.begin(); while (phap.state !== 'run') phap.go(1 / 30, 1); at(${left}); const { ptr, range: R, cam } = phap, shots = ${JSON.stringify(shots)}, ease = (t, [a, b]) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
    for (const s of shots) s.T = R.targets.filter((T) => T.k === s.k).sort((a, b) => Math.hypot(a.at(R.t)[0] - s.x, a.at(R.t)[1] - s.y) - Math.hypot(b.at(R.t)[0] - s.x, b.at(R.t)[1] - s.y))[0];
    const look = (T) => { const t = -T.at(R.t)[2] / 68, c = T.at(R.t + t), e = Math.atan2(c[1] - 2.4 + 4.9 * t * t, -c[2]) - 0.02; return [Math.atan2(c[0], -c[2]) / 0.62, (e - 0.06) / (e > 0.06 ? 0.46 : 0.2)]; };
    cam.zoom = ${zoom[0]}; dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); const zero = ptr.at; ptr.down = false; ptr.keys.clear(); let from = ${JSON.stringify(start)}, n = 0, shot = null; [ptr.x, ptr.y] = from; phap.view.yaw = ptr.x * 0.62; phap.view.pitch = 0.06 + ptr.y * 0.4; phap.go(1 / 30, 12); const late = 0.4;
    window.act = (t) => {
      const s = shots[n], free = shot && (!s || t < s.turn[0]); cam.zoom += ((free ? ${zoom[1]} : ${zoom[0]}) - cam.zoom) * 0.22;
      if (free) { ptr.x += (shot.x - 0.2 - ptr.x) * 0.2; ptr.y += (shot.y + 0.02 - ptr.y) * 0.2; from = [ptr.x, ptr.y]; return; } if (!s) return;
      const k = ease(t, s.turn), to = look(s.T), d = ease(t, s.pull); ptr.x = from[0] + (to[0] - from[0]) * k; ptr.y = from[1] + (to[1] - from[1]) * k; ptr.down = d > 0; ptr.at = zero + late + t * ${speed} - 0.65 * d;
      if (t >= s.loose) { ptr.down = false; ptr.fire = true; shot = { x: ptr.x, y: ptr.y }; n++; } };`),
  each(t) { act(t); } });
export default {
  'cung-1': range(34, [{ k: 'straw', x: -4, y: 2, turn: [0, 0.4], pull: [0.3, 0.95], loose: 1.15 }], { seed: 3, secs: 2.5, poster: 1.5, start: [-0.3, 0.05], zoom: [1.7, 2.8] }),
  'cung-2': range(44, [{ k: 'lantern', x: 3, y: 5, turn: [0.15, 0.9], pull: [-1, -0.5], loose: 1.2 }], { seed: 3, secs: 2.4, poster: 1.1, start: [-0.6, 0], zoom: [1.6, 2.7] }),
  'cung-3': range(47, [{ k: 'pot', x: -5, y: 4, turn: [-2, -1], pull: [-2, -1], loose: 0.35 }, { k: 'kite', x: 0, y: 10, turn: [0.9, 1.25], pull: [0.8, 1.25], loose: 1.35 }], { seed: 2, secs: 2.6, poster: 2, start: [-0.3, 0.1], zoom: [2.3, 2.9] }),
};
