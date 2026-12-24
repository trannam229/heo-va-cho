// Turns raw pose landmarks into game controls. No DOM, no camera: runs in Node for tests.
// Coordinates are mirrored (selfie view) and x is scaled by the aspect ratio, so 1 unit = image height.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const USED = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

class OneEuro {
  constructor(min = 1.6, beta = 10) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  next(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const a = (fc) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    this.dx = mix(this.dx, (v - this.x) / dt, a(1.5));
    return (this.x = mix(this.x, v, a(this.min + this.beta * Math.abs(this.dx))));
  }
}

// Calibration knobs, in shoulder widths. Real bodies and cameras differ: tune here.
export const TUNE = {
  steerShift: 0.85, steerRoll: 1.5, deadzone: 0.07,
  duckOn: 0.4, duckOff: 0.24, duckFull: 0.8,
  jumpRise: 0.26, jumpSpeed: 1.5, jumpGap: 0.6,
};

export class Body {
  constructor() { this.reset(); }

  reset() {
    this.present = false; this.lastSeen = -1e9; this.lm = null; this.f = null; this.base = null;
    this.steer = 0; this.crouch = 0; this.duck = false; this.pose = null; this.handsUp = false;
    this.jumpQueued = false; this.lastJump = -1e9; this.prevY = null; this.vy = 0; this.x = 0; this.motion = 0;
    this.arms = { L: { a: -0.4, b: 0 }, R: { a: 0.4, b: 0 } };
  }

  takeJump() { const j = this.jumpQueued; this.jumpQueued = false; return j; }

  // raw: 33 landmarks already mirrored and aspect-scaled. t in seconds.
  feed(raw, t, calibrating) {
    const fresh = !this.f || t - this.lastSeen > 1;
    if (fresh) { this.f = {}; this.prevY = null; this.vy = 0; }
    const dt = fresh ? 1 / 30 : clamp(t - this.lastSeen, 1 / 120, 0.2);
    this.lastSeen = t; this.present = true;
    const was = fresh ? null : this.lm, p = (this.lm = {});
    for (const i of USED) {
      const f = (this.f[i] ??= [new OneEuro(), new OneEuro()]);
      p[i] = { x: f[0].next(raw[i].x, dt), y: f[1].next(raw[i].y, dt), v: raw[i].visibility ?? 1 };
    }
    const [L, R] = [p[11], p[12]];
    const sx = (L.x + R.x) / 2, sy = (L.y + R.y) / 2;
    const w = Math.max(0.03, Math.hypot(R.x - L.x, R.y - L.y));
    const roll = Math.atan2(R.y - L.y, Math.max(0.01, R.x - L.x));
    this.x = sx;
    // how much the player is moving, in shoulder widths per second (for the freeze game)
    if (was) this.motion = mix(this.motion, [0, 11, 12, 13, 14, 15, 16].reduce((m, i) => m + Math.hypot(p[i].x - was[i].x, p[i].y - was[i].y), 0) / 7 / dt / w, 0.4);
    const B = (this.base ??= { x: sx, y: sy, w });

    // arms, as angles in the body plane: 0 = hanging down, +90deg = pointing to screen right
    for (const [k, s, e, h] of [['L', 11, 13, 15], ['R', 12, 14, 16]]) {
      const a = Math.atan2(p[e].x - p[s].x, p[e].y - p[s].y);
      const b = Math.atan2(p[h].x - p[e].x, p[h].y - p[e].y);
      this.arms[k] = { a, b };
    }
    const above = (h) => p[h].y < p[0].y - 0.15 * B.w && p[h].v > 0.25;
    const upL = above(15), upR = above(16);
    const side = (h, s) => Math.abs(p[h].y - sy) < 0.65 * B.w && (p[h].x - sx) * s > 1.15 * B.w && p[h].v > 0.25;
    const wasUp = this.handsUp;
    this.handsUp = upL && upR;

    // vertical: + = lower than standing
    const drop = (sy - B.y) / B.w;
    const vy = this.prevY === null ? 0 : (sy - this.prevY) / dt / B.w;
    this.prevY = sy; this.vy = mix(this.vy, vy, 0.6);
    this.duck = drop > (this.duck ? TUNE.duckOff : TUNE.duckOn);
    this.crouch = clamp((drop - 0.12) / (TUNE.duckFull - 0.12), 0, 1);

    const hop = drop < -TUNE.jumpRise && this.vy < -TUNE.jumpSpeed;
    const reach = this.handsUp && !wasUp;            // raising both hands also jumps: works while seated
    if (!calibrating && (hop || reach) && t - this.lastJump > TUNE.jumpGap) { this.jumpQueued = true; this.lastJump = t; }

    let s = TUNE.steerShift * (sx - B.x) / B.w + TUNE.steerRoll * roll;
    s = Math.sign(s) * Math.max(0, Math.abs(s) - TUNE.deadzone);
    this.steer = clamp(s, -1, 1);

    this.pose = this.handsUp ? 'up' : side(15, -1) && side(16, 1) ? 'wide' : upL !== upR ? 'one' : this.duck ? 'tuck' : null;

    // Baseline: fast while calibrating, then a slow drift that forgives people shuffling around.
    const calm = !this.handsUp && Math.abs(this.vy) < 0.8;
    const k = (r) => 1 - Math.exp(-r * dt);
    if (calibrating) { if (calm) { const q = k(3); B.x = mix(B.x, sx, q); B.y = mix(B.y, sy, q); B.w = mix(B.w, w, q); } }
    else if (calm) { B.x = mix(B.x, sx, k(0.03)); B.y = mix(B.y, sy, k(this.duck ? 0.04 : 0.25)); if (!this.duck) B.w = mix(B.w, w, k(0.1)); }
  }
}

export class PoseTracker {
  constructor() { this.body = new Body(); this.calibrating = true; }

  // Follows one person: the closest to the camera at first, then whoever stays nearest to where they were.
  update(people, aspect, t) {
    const list = people
      .filter((p) => (p[11].visibility ?? 1) > 0.5 && (p[12].visibility ?? 1) > 0.5)
      .map((p) => {
        const m = p.map((q) => ({ x: (1 - q.x) * aspect, y: q.y, visibility: q.visibility }));
        return { m, x: (m[11].x + m[12].x) / 2, w: Math.hypot(m[11].x - m[12].x, m[11].y - m[12].y) };
      });
    const b = this.body, big = Math.max(0, ...list.map((p) => p.w));
    const near = list.filter((p) => p.w > big * 0.6).sort((p, q) => (b.present ? Math.abs(p.x - b.x) - Math.abs(q.x - b.x) : q.w - p.w));
    if (near.length) b.feed(near[0].m, t, this.calibrating);
    else if (t - b.lastSeen > 0.4) { b.present = false; b.steer *= 0.9; b.pose = null; b.handsUp = false; }
  }
}
