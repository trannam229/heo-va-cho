// Load at /?debug, then `await real()`: moves photos of real people in front of the real pose model and reads the controls.
window.real = async () => {
  const v = veo, T = v.tracker, b = T.body, keep = v.camera.onPeople, W = 640, H = 480, out = {}, c = new OffscreenCanvas(W, H), g = c.getContext('2d'); let t = performance.now() / 1000 + 5; const cost = [];
  while (!v.camera.ready && !v.camera.error) await new Promise((r) => setTimeout(r, 200));
  const feed = async (img, { dx = 0, dy = 0, rot = 0, k = 1, grain = 10 } = {}) => { // dx, dy in shares of the frame height, as the camera sees it
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#8a8f98'; g.fillRect(0, 0, W, H); const s = (H / img.height) * k; g.translate(W / 2 + dx * H, H / 2 + dy * H); g.rotate(rot); g.scale(s, s); g.drawImage(img, -img.width / 2, -img.height / 2);
    g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${Math.random() * 255 | 0},${Math.random() * 255 | 0},${Math.random() * 255 | 0},${grain / 255})`; g.fillRect(Math.random() * W, Math.random() * H, 90, 90); }
    const frame = await createImageBitmap(c, { resizeWidth: 384, resizeHeight: 288 }), s0 = performance.now(), people = await new Promise((r) => { v.camera.onPeople = (p) => r(p); v.camera.worker.postMessage({ frame, t: t * 1000 }, [frame]); }); cost.push(performance.now() - s0);
    t += 1 / 24; T.update(people, W / H, t); return people[0]; };
  const hold = async (img, o, n) => { const q = []; for (let i = 0; i < n; i++) { await feed(img, typeof o === 'function' ? o(i / n) : o); q.push({ s: b.steer, d: b.duck, c: b.crouch, m: b.motion, p: b.pose, on: b.present, j: b.takeJump() }); } return q; };
  const f = (x) => +x.toFixed(2), end = (q) => f(q.slice(-6).reduce((a, x) => a + x.s, 0) / 6);
  for (const [name, k, dy] of [['pose.jpg', 1, 0], ['male_full_height_hands.jpg', 1, 0], ['portrait.jpg', 1, 0]]) {
    const img = await createImageBitmap(await (await fetch('https://storage.googleapis.com/mediapipe-assets/' + name)).blob()), r = (out[name] = {}); b.reset(); T.calibrating = true; await hold(img, { k, dy }, 40); T.calibrating = false; b.takeJump();
    let q = await hold(img, { k, dy }, 60); const deg = (x) => Math.round((x * 180) / Math.PI);
    r.idle = { seen: q.filter((x) => x.on).length / 60, steer: f(Math.max(...q.map((x) => Math.abs(x.s)))), motion95: f(q.map((x) => x.m).sort((x, y) => x - y)[56]), jumps: q.filter((x) => x.j).length, duck: q.filter((x) => x.d).length, pose: b.pose, arms: [b.arms.L.a, b.arms.L.b, b.arms.R.a, b.arms.R.b].map(deg).join('/'), vis: b.lm && [11, 13, 15, 16, 23].map((i) => f(b.lm[i].v)).join('/'), w: b.base && f(b.base.w) };
    const W0 = b.base?.w ?? 0.2, go = async (o, n = 24) => { const x = await hold(img, o, n); await hold(img, { k, dy }, 14); b.takeJump(); return x; };
    r.stepToTheirRight = end(await go((s) => ({ k, dy, dx: -0.8 * W0 * Math.min(1, s * 3) }))); r.stepToTheirLeft = end(await go((s) => ({ k, dy, dx: 0.8 * W0 * Math.min(1, s * 3) })));
    r.leanRight15 = end(await go((s) => ({ k, dy, rot: -0.26 * Math.min(1, s * 3) }))); r.leanLeft15 = end(await go((s) => ({ k, dy, rot: 0.26 * Math.min(1, s * 3) })));
    q = await go((s) => ({ k, dy: dy + 0.75 * W0 * Math.min(1, s * 3) })); r.down = { duck: q.slice(-6).every((x) => x.d), jumps: q.filter((x) => x.j).length };
    q = await go((s) => ({ k, dy: dy - 0.6 * W0 * Math.sin(Math.PI * Math.min(1, s * 2.4)) })); r.hop = q.filter((x) => x.j).length;
    q = await go((s) => ({ k: k * (1 + 0.2 * Math.min(1, s * 1.5)), dy }), 36); r.closer = { steer: end(q), duck: q.filter((x) => x.d).length, jumps: q.filter((x) => x.j).length };
  }
  v.camera.onPeople = keep; cost.sort((x, y) => x - y); out.modelMs = [f(cost[cost.length >> 1]), f(cost[Math.floor(cost.length * 0.95)])]; out.delegate = v.camera.delegate; return JSON.stringify(out, null, 1);
};
