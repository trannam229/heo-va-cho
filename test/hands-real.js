// Load at /cung.html?debug, then `await handsReal()`: photos of real hands go through the real hand model, the real worker and the real bow.
window.handsReal = async () => {
  const { camera: C, archer: A } = phap, W = 640, H = 480, c = new OffscreenCanvas(W, H), g = c.getContext('2d'), out = {}, cost = []; C.load(); while (!C.ready && !C.error) await new Promise((r) => setTimeout(r, 200)); if (C.error) return C.error;
  const pic = {}; for (const n of ['fist', 'victory', 'thumb_up', 'pointing_up', 'right_hands', 'left_hands']) try { pic[n] = await createImageBitmap(await (await fetch(`https://storage.googleapis.com/mediapipe-assets/${n}.jpg`)).blob()); } catch (e) { out[n] = 'no photo'; }
  let t = performance.now() / 1000 + 5; const keep = C.onPeople, { readHand } = await import('/js/hands.js');
  const see = async (list) => { g.fillStyle = '#7f858c'; g.fillRect(0, 0, W, H); for (const [img, x, y, h, crop, flip] of list) { const [sx, sy, sw, sh] = crop ?? [0, 0, 1, 1], w = (h * sw * img.width) / (sh * img.height); g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.drawImage(img, sx * img.width, sy * img.height, sw * img.width, sh * img.height, -w / 2, -h / 2, w, h); g.restore(); }
    const frame = await createImageBitmap(c, { resizeWidth: 512, resizeHeight: 384 }), s = performance.now(), r = await new Promise((ok) => { C.onPeople = (p, a, _, w) => ok([p, w]); C.worker.postMessage({ frame, t: (t += 1 / 24) * 1000 }, [frame]); }); cost.push(performance.now() - s); return r; };
  for (const [n, img] of Object.entries(pic)) { let r; for (let i = 0; i < 4; i++) r = await see([[img, W / 2, H / 2, 440]]); out[n] = r[0].map((lm, i) => { const h = readHand(lm, r[1][i], W / H); return `x${h.x.toFixed(2)} gap${h.gap.toFixed(2)} curl${h.curl.toFixed(2)} ${(1.15 / h.s).toFixed(2)}m`; }); }
  window.seeHands = see; window.pics = pic; window.handsDone = () => { C.onPeople = keep; }; window.tick24 = () => t; cost.sort((a, b) => a - b); out.ms = [cost[cost.length >> 1], cost.at(-1)].map(Math.round); out.delegate = C.delegate; return out;
};
// The whole path with photos: calibrate in the lobby, pull, open the hand, hit the practice target.
window.shootReal = async () => {
  const { archer: A } = phap, P = window.pics, log = [], S = 200, bow = [P.fist, 420, 250, S], str = (x, open) => (open ? [P.victory, x, 250, S] : [P.fist, x, 250, S, null, true]), keep = phap.camera.onPeople; phap.camera.on = false; phap.hands = true; A.reset(); A.home = null; phap.fresh(true); phap.setState('lobby');
  const run = async (n, f) => { for (let i = 0; i < n; i++) { const [p, w] = await window.seeHands([bow, f(i / Math.max(1, n - 1))]); window.handsDone(); A.feed(p, w, 640 / 480, window.tick24()); phap.go(1 / 24, 1); } log.push({ step: document.getElementById('lobbyMsg').textContent, draw: +A.draw.toFixed(2), held: A.held, shots: phap.range.shots, hits: phap.range.hits }); };
  await run(40, () => str(262)); for (let k = 0; k < 2; k++) { await run(20, (u) => str(262 - 190 * u)); await run(14, () => str(72)); if (!k) window.peek = 1; await run(5, () => str(72, true)); await run(20, () => str(262)); } log.push(phap.state); return log;
};
