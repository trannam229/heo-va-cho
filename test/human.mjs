// A simulated player for tracking tests: a 3D body in metres seen by a real camera (perspective, jitter, latency, limbs leaving the frame).
import { PoseTracker } from '../js/pose.js';
export const REST = { L: { a: -0.12, b: -0.05 }, R: { a: 0.12, b: 0.05 } };
export function rand(seed) { let x = seed * 7919 + 1; const u = () => { x = (x + 0x6d2b79f5) | 0; let z = Math.imul(x ^ (x >>> 15), 1 | x); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }; return { u, n: () => Math.sqrt(-2 * Math.log(u() + 1e-9)) * Math.cos(6.2832 * u()) }; }
const LEN = 0.27, FORE = 0.25;
// hide: landmarks the model only guesses at although they are in the picture (motion blur, folded arms)
// x: metres to the player's right, z: metres from the camera, down: crouch in metres, up: hop in metres, lean/yaw in radians, seat: seated height loss, step: how high each foot is lifted, 0..1 of a good knee lift
export function project({ x = 0, z = 2.2, down = 0, up = 0, lean = 0, yaw = 0, arms = REST, tall = 1, seat = 0, step = [0, 0], hide = [] }, cam, R, jitter = 0.0035) {
  const { aspect = 4 / 3, fov = 50, height = 1.05, tilt = 0 } = cam, f = 0.5 / Math.tan((fov * Math.PI) / 360), hipY = 0.93 * tall - seat - down * 0.9 + up, C = Math.cos(yaw), S = Math.sin(yaw), lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const put = (i, px, py, pz = 0, noise = 1, G = R) => { // body frame: px right, py up from the hips, pz towards the camera; lean pivots at the hips
    const lx = px * Math.cos(lean) + py * Math.sin(lean), ly = py * Math.cos(lean) - px * Math.sin(lean), wx = x + lx * C + pz * S, wz = z - (pz * C - lx * S), wy = hipY + ly - height;
    const cy = wy * Math.cos(tilt) - wz * Math.sin(tilt), cz = wz * Math.cos(tilt) + wy * Math.sin(tilt), mx = aspect / 2 + (f * wx) / cz, my = 0.5 - (f * cy) / cz, out = mx < 0 || mx > aspect || my < 0 || my > 1, s = jitter * noise * (out ? 6 : 1);
    lm[i] = { x: 1 - (mx + G.n() * s) / aspect, y: my + G.n() * s, visibility: out ? 0.1 + G.u() * 0.2 : 0.95 };
  };
  put(0, 0, 0.66 * tall, 0.1); const hipDrop = down * 0.1;
  for (const [k, s, i] of [['L', -1, 11], ['R', 1, 12]]) {
    const { a, b, z: near = 0.06, ez = 0.02, point } = arms[k], lift = 0.055 * Math.max(0, Math.min(1, (Math.abs(a) - 0.9) / 1.6)), sx = s * 0.175 * tall, sy = 0.5 * tall - hipDrop + lift, ex = sx + Math.sin(a) * LEN * tall, ey = sy - Math.cos(a) * LEN * tall;
    const [kx, ky] = arms[k].elbow?.map((v) => v * tall) ?? [ex, ey]; put(i, sx, sy); put(i + 2, kx, ky, ez, 1.4); const [hx, hy] = arms[k].hand?.map((v) => v * tall) ?? [ex + Math.sin(b) * FORE * tall, ey - Math.cos(b) * FORE * tall]; put(i + 4, hx, hy, near, 1.8); // hand, elbow: places the wrist or elbow directly; z, ez: metres each is towards the camera
    // the forefinger (points 19 and 20), 7 cm on from the wrist the way `point` says, else the way of the forearm. Its own dice, so that everything else shakes as before
    const [dx, dy] = point ?? [hx - kx, hy - ky], l = Math.hypot(dx, dy) || 1; put(i + 8, hx + (dx / l) * 0.07 * tall, hy + (dy / l) * 0.07 * tall, near, 1.8, (R.fingers ??= rand(4242)));
    put(i + 12, s * 0.11, 0); const up1 = step[s < 0 ? 0 : 1] * tall; put(i + 14, s * 0.12, -0.42 * tall + down * 0.45 + 0.2 * up1, 0.1 + 0.25 * up1); put(i + 16, s * 0.12, -0.84 * tall + down * 0.9 + 0.36 * up1);
  }
  for (const i of hide) lm[i] = { x: lm[i].x + (R.n() * jitter * 6) / aspect, y: lm[i].y + R.n() * jitter * 6, visibility: 0.1 };
  return lm;
}
export class Session { // runs a movement script through the tracker at camera rate, results arriving `lag` seconds late
  constructor({ cam = {}, seed = 1, fps = 24, lag = 0.07, jitter, body = {} } = {}) { Object.assign(this, { cam: { aspect: 4 / 3, ...cam }, R: rand(seed), fps, lag, jitter, body }); this.T = new PoseTracker(); this.b = this.T.body; this.t = 100; this.run(3, () => ({})); this.T.calibrating = false; this.b.takeJump(); }
  run(sec, move, watch) { const t0 = this.t; for (let i = 0; i < Math.round(sec * this.fps); i++) { this.t += 1 / this.fps; const s = this.t - t0, m = move(s); this.T.update(m ? [project({ ...this.body, ...m }, this.cam, this.R, this.jitter)] : [], this.cam.aspect, this.t); watch?.(s + this.lag, this.b); } return this; }
}
export const ease = (s, d) => { const k = Math.min(1, Math.max(0, s / d)); return k * k * k * (k * (k * 6 - 15) + 10); };
